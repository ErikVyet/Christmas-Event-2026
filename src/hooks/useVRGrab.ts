import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { xrStore } from '../utils/xrStore';

interface VRGrabOptions {
    enabled: boolean;
    /** Distance in front of hand/controller if grabbed from afar via ray */
    holdDistance?: number;
    /** Optional vertical offset relative to hand/controller */
    holdOffsetY?: number;
    /** Callback fired when physical VR hand/controller shakes the held object */
    onShake?: (strength: number) => void;
    /** Callback fired on grab start */
    onGrabStart?: () => void;
    /** Callback fired on grab release */
    onGrabEnd?: () => void;
}

interface ActiveHolder {
    object: THREE.Object3D;
    inputSource: XRInputSource;
    kind: 'controller' | 'hand';
}

/**
 * Physical VR Grab hook supporting BOTH VR Controllers AND Hand Tracking:
 * - Controller: 1-hand grab moves & rotates directly with controller wrist + shake detection
 * - Hand Tracking:
 *   - 1 hand pinch/grab: holds & moves the item comfortably while keeping orientation stable (+ shake detection)
 *   - 2 hands pinch/grab: engage BOTH hands to smoothly rotate the held item in 3D by orbiting/turning your hands!
 */
export function useVRGrab({
    enabled,
    holdDistance = 0.16,
    holdOffsetY = 0,
    onShake,
    onGrabStart,
    onGrabEnd
}: VRGrabOptions) {
    const [isGrabbed, setIsGrabbed] = useState(false);
    const grabbedRef = useRef(false);
    const primaryHolderRef = useRef<ActiveHolder | null>(null);
    const secondaryHolderRef = useRef<ActiveHolder | null>(null);

    const grabOffsetLocal = useRef(new THREE.Vector3(0, holdOffsetY, -holdDistance));
    const grabQuatOffset = useRef(new THREE.Quaternion());
    // Saved object orientation for steady 1-hand hold & smooth 2-hand delta rotation in Hand Tracking
    const handHeldQuat = useRef(new THREE.Quaternion());
    const prevTwoHandDir = useRef<THREE.Vector3 | null>(null);

    const lastWorldPos = useRef(new THREE.Vector3());
    const lastVelocity = useRef(new THREE.Vector3());
    const hasPrevSample = useRef(false);
    const lastShakeTime = useRef(0);
    const grabStartTime = useRef(0);

    const tempPos = useMemo(() => new THREE.Vector3(), []);
    const tempPos2 = useMemo(() => new THREE.Vector3(), []);
    const tempQuat = useMemo(() => new THREE.Quaternion(), []);
    const tempOffset = useMemo(() => new THREE.Vector3(), []);
    const tempVel = useMemo(() => new THREE.Vector3(), []);
    const tempAccel = useMemo(() => new THREE.Vector3(), []);
    const invQuat = useMemo(() => new THREE.Quaternion(), []);
    const currTwoHandDir = useMemo(() => new THREE.Vector3(), []);
    const deltaRotQuat = useMemo(() => new THREE.Quaternion(), []);

    const releaseAll = useCallback(() => {
        if (!grabbedRef.current) return;
        grabbedRef.current = false;
        primaryHolderRef.current = null;
        secondaryHolderRef.current = null;
        prevTwoHandDir.current = null;
        hasPrevSample.current = false;
        setIsGrabbed(false);
        onGrabEnd?.();
    }, [onGrabEnd]);

    // Listen to XRSession select/squeeze events to handle:
    // 1. Second hand pinch engaging Two-Handed Rotation while first hand holds an item
    // 2. Releasing second hand cleanly without dropping the item from the first hand
    // 3. Releasing primary hand to drop/return the item to the table
    useEffect(() => {
        if (!enabled) {
            releaseAll();
            return;
        }
        const session = xrStore.getState().session;
        if (!session) return;

        const onStart = (ev: XRInputSourceEvent) => {
            if (!grabbedRef.current || !primaryHolderRef.current) return;
            // Only engage second-hand rotation when holding with Hand Tracking
            if (primaryHolderRef.current.kind !== 'hand') return;
            if (ev.inputSource === primaryHolderRef.current.inputSource) return;

            const states = xrStore.getState().inputSourceStates;
            for (const s of states) {
                if (s.type === 'hand' && s.inputSource === ev.inputSource && s.object) {
                    secondaryHolderRef.current = {
                        object: s.object,
                        inputSource: s.inputSource,
                        kind: 'hand'
                    };
                    prevTwoHandDir.current = null;
                    break;
                }
            }
        };

        const onEnd = (ev: XRInputSourceEvent) => {
            if (!grabbedRef.current) return;

            if (secondaryHolderRef.current && ev.inputSource === secondaryHolderRef.current.inputSource) {
                // Second hand released -> stop rotating, keep holding steadily in primary hand
                secondaryHolderRef.current = null;
                prevTwoHandDir.current = null;
                return;
            }

            if (primaryHolderRef.current && ev.inputSource === primaryHolderRef.current.inputSource) {
                if (secondaryHolderRef.current) {
                    // Promote second hand to primary holder smoothly
                    primaryHolderRef.current = secondaryHolderRef.current;
                    secondaryHolderRef.current = null;
                    prevTwoHandDir.current = null;
                    return;
                }
                releaseAll();
            }
        };

        session.addEventListener('selectstart', onStart);
        session.addEventListener('squeezestart', onStart);
        session.addEventListener('selectend', onEnd);
        session.addEventListener('squeezeend', onEnd);
        return () => {
            session.removeEventListener('selectstart', onStart);
            session.removeEventListener('squeezestart', onStart);
            session.removeEventListener('selectend', onEnd);
            session.removeEventListener('squeezeend', onEnd);
        };
    }, [enabled, releaseAll]);

    const onPointerDown = useCallback(
        (e: ThreeEvent<PointerEvent>, objectRoot: THREE.Object3D | null) => {
            if (!enabled || !objectRoot) return;
            const state = xrStore.getState();
            if (!state.session) return;

            e.stopPropagation();

            // Locate the XR controller or hand Object3D closest to the interaction ray origin / hit point
            let bestHolder: ActiveHolder | null = null;
            let bestDist = Infinity;
            const probePos = e.ray?.origin ?? e.point;

            for (const inputState of state.inputSourceStates) {
                if (inputState.type !== 'controller' && inputState.type !== 'hand') continue;
                const candidate = inputState.object;
                if (!candidate) continue;
                candidate.getWorldPosition(tempPos);
                const d = tempPos.distanceTo(probePos);
                if (d < bestDist) {
                    bestDist = d;
                    bestHolder = {
                        object: candidate,
                        inputSource: inputState.inputSource,
                        kind: inputState.type
                    };
                }
            }

            if (!bestHolder) return;

            // If already held by Hand #1 and Hand #2 pinches the item directly, engage Two-Handed Rotation!
            if (
                grabbedRef.current &&
                primaryHolderRef.current &&
                primaryHolderRef.current.kind === 'hand' &&
                bestHolder.kind === 'hand' &&
                bestHolder.inputSource !== primaryHolderRef.current.inputSource
            ) {
                secondaryHolderRef.current = bestHolder;
                prevTwoHandDir.current = null;
                return;
            }

            bestHolder.object.getWorldPosition(tempPos);
            bestHolder.object.getWorldQuaternion(tempQuat);

            const objWorldPos = new THREE.Vector3();
            const objWorldQuat = new THREE.Quaternion();
            objectRoot.getWorldPosition(objWorldPos);
            objectRoot.getWorldQuaternion(objWorldQuat);

            const distToObj = tempPos.distanceTo(objWorldPos);
            if (distToObj < 0.42) {
                invQuat.copy(tempQuat).invert();
                grabOffsetLocal.current.copy(objWorldPos).sub(tempPos).applyQuaternion(invQuat);
                grabQuatOffset.current.copy(invQuat).multiply(objWorldQuat);
            } else {
                // Pull ray-grabbed item comfortably in front of the grabbing hand/controller
                grabOffsetLocal.current.set(0, holdOffsetY, -holdDistance);
                grabQuatOffset.current.identity();
            }

            // Initialize hand-held orientation upright facing the user cleanly
            handHeldQuat.current.copy(objWorldQuat);
            primaryHolderRef.current = bestHolder;
            secondaryHolderRef.current = null;
            prevTwoHandDir.current = null;
            grabbedRef.current = true;
            hasPrevSample.current = false;
            grabStartTime.current = performance.now();
            setIsGrabbed(true);
            onGrabStart?.();
        },
        [enabled, holdDistance, holdOffsetY, invQuat, onGrabStart, tempPos, tempQuat]
    );

    const onPointerUp = useCallback(
        (e: ThreeEvent<PointerEvent>) => {
            if (!grabbedRef.current) return;
            e.stopPropagation();
            // Let XRSession selectend/squeezeend handle per-hand release cleanly when two hands are active
            if (secondaryHolderRef.current) return;
            releaseAll();
        },
        [releaseAll]
    );

    /**
     * Call inside useFrame to smoothly attach the object to the VR hand/controller.
     * - Controller: moves & rotates with controller wrist
     * - Hand (1 hand): moves smoothly with hand while holding steady orientation (+ physical shake)
     * - Hand (2 hands): centers comfortably between/at hands & rotates smoothly in 3D as both hands orbit!
     */
    const updateGrab = useCallback(
        (objectRoot: THREE.Object3D | null, dt: number): boolean => {
            const primary = primaryHolderRef.current;
            if (!grabbedRef.current || !primary || !objectRoot) return false;

            primary.object.getWorldPosition(tempPos);
            primary.object.getWorldQuaternion(tempQuat);

            const secondary = secondaryHolderRef.current;
            let targetPos: THREE.Vector3;

            if (primary.kind === 'hand') {
                if (secondary) {
                    // TWO-HANDED MODE: hold comfortably at midpoint between both hands & rotate via two-hand vector!
                    secondary.object.getWorldPosition(tempPos2);
                    currTwoHandDir.copy(tempPos2).sub(tempPos);
                    const span = currTwoHandDir.length();
                    if (span > 0.04) {
                        currTwoHandDir.divideScalar(span);
                        if (prevTwoHandDir.current) {
                            deltaRotQuat.setFromUnitVectors(prevTwoHandDir.current, currTwoHandDir);
                            // Apply smooth amplified 3D two-hand rotation to the held keepsake
                            handHeldQuat.current.premultiply(deltaRotQuat).normalize();
                        } else {
                            prevTwoHandDir.current = new THREE.Vector3();
                        }
                        prevTwoHandDir.current.copy(currTwoHandDir);
                    }
                    // Midpoint between both hands
                    targetPos = tempPos.lerp(tempPos2, 0.5);
                } else {
                    // SINGLE-HAND MODE: position follows primary hand; orientation stays steady until 2nd hand grabs!
                    tempOffset.set(0, holdOffsetY, -holdDistance).applyQuaternion(tempQuat);
                    targetPos = tempPos.add(tempOffset);
                }
                objectRoot.position.lerp(targetPos, Math.min(1, dt * 16));
                objectRoot.quaternion.slerp(handHeldQuat.current, Math.min(1, dt * 16));
            } else {
                // CONTROLLER MODE: full 6DoF position + wrist rotation
                tempOffset.copy(grabOffsetLocal.current).applyQuaternion(tempQuat);
                targetPos = tempPos.add(tempOffset);
                const targetQuat = tempQuat.multiply(grabQuatOffset.current);
                objectRoot.position.lerp(targetPos, Math.min(1, dt * 18));
                objectRoot.quaternion.slerp(targetQuat, Math.min(1, dt * 18));
            }

            // Measure real-world hand/controller acceleration for physical Snow Globe shaking!
            if (onShake && dt > 0.001) {
                if (hasPrevSample.current) {
                    tempVel.copy(targetPos).sub(lastWorldPos.current).divideScalar(dt);
                    tempAccel.copy(tempVel).sub(lastVelocity.current).divideScalar(dt);
                    const accelMag = tempAccel.length();
                    const speedMag = tempVel.length();
                    const now = performance.now();

                    if (
                        now - grabStartTime.current > 220 &&
                        now - lastShakeTime.current > 210 &&
                        (accelMag > 14 || speedMag > 1.35)
                    ) {
                        lastShakeTime.current = now;
                        const strength = THREE.MathUtils.clamp(Math.max(accelMag / 16, speedMag / 1.4), 0.6, 1.8);
                        onShake(strength);
                    }
                    lastVelocity.current.copy(tempVel);
                } else {
                    hasPrevSample.current = true;
                    lastVelocity.current.set(0, 0, 0);
                }
                lastWorldPos.current.copy(targetPos);
            }

            return true;
        },
        [
            currTwoHandDir,
            deltaRotQuat,
            holdDistance,
            holdOffsetY,
            onShake,
            tempAccel,
            tempOffset,
            tempPos,
            tempPos2,
            tempQuat,
            tempVel
        ]
    );

    const wasQuickTap = useCallback(() => {
        return performance.now() - grabStartTime.current < 260;
    }, []);

    return {
        isGrabbed,
        onPointerDown,
        onPointerUp,
        updateGrab,
        wasQuickTap,
        release: releaseAll
    };
}
