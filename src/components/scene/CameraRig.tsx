import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_DEFAULTS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';

/**
 * First-person seated look-around camera on the sofa:
 * - Camera position stays fixed on the sofa (never orbits around a target).
 * - Dragging with mouse or touch smoothly rotates the viewing direction (yaw & pitch).
 * - Scroll wheel subtly adjusts FOV zoom without moving the camera position.
 */
export function CameraRig() {
    const { activeFocus, isInVR } = useScene();
    const { camera, gl } = useThree();

    const homePos = useRef(new THREE.Vector3(...CAMERA_DEFAULTS.position));

    // Compute initial yaw/pitch from default sofa position looking at default target
    const initialAngles = useRef<{ yaw: number; pitch: number } | null>(null);
    if (!initialAngles.current) {
        const dir = new THREE.Vector3(...CAMERA_DEFAULTS.target)
            .sub(new THREE.Vector3(...CAMERA_DEFAULTS.position))
            .normalize();
        initialAngles.current = {
            yaw: Math.atan2(-dir.x, -dir.z),
            pitch: Math.asin(THREE.MathUtils.clamp(dir.y, -0.95, 0.95))
        };
    }

    const targetYaw = useRef(initialAngles.current.yaw);
    const targetPitch = useRef(initialAngles.current.pitch);
    const currentYaw = useRef(initialAngles.current.yaw);
    const currentPitch = useRef(initialAngles.current.pitch);
    const targetFov = useRef(CAMERA_DEFAULTS.fov);

    const isDragging = useRef(false);
    const lastPointer = useRef({ x: 0, y: 0 });
    const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

    useEffect(() => {
        if (isInVR) return;
        const dom = gl.domElement;

        const onPointerDown = (e: PointerEvent) => {
            if (activeFocus) return;
            isDragging.current = true;
            lastPointer.current = { x: e.clientX, y: e.clientY };
        };

        const onPointerMove = (e: PointerEvent) => {
            if (!isDragging.current || activeFocus) return;
            const dx = e.clientX - lastPointer.current.x;
            const dy = e.clientY - lastPointer.current.y;
            lastPointer.current = { x: e.clientX, y: e.clientY };

            const sensitivity = 0.0032;
            // Natural look-around rotation: drag right looks right (or swipe turns head smoothly)
            targetYaw.current = THREE.MathUtils.clamp(
                targetYaw.current + dx * sensitivity,
                -Math.PI * 0.48,
                Math.PI * 0.48
            );
            targetPitch.current = THREE.MathUtils.clamp(
                targetPitch.current + dy * sensitivity,
                -Math.PI * 0.24,
                Math.PI * 0.28
            );
        };

        const onPointerUp = () => {
            isDragging.current = false;
        };

        const onWheel = (e: WheelEvent) => {
            if (activeFocus) return;
            targetFov.current = THREE.MathUtils.clamp(targetFov.current + e.deltaY * 0.02, 32, 62);
        };

        dom.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerUp);
        dom.addEventListener('wheel', onWheel, { passive: true });

        return () => {
            dom.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerUp);
            dom.removeEventListener('wheel', onWheel);
        };
    }, [gl.domElement, activeFocus, isInVR]);

    useFrame((_, delta) => {
        // Yield camera completely to WebXR stereo head-tracking while in VR
        if (isInVR) return;
        const dt = Math.min(delta, 0.05);

        // Keep camera position anchored on the sofa
        camera.position.copy(homePos.current);

        // When inspecting a gift, smoothly return to centered cozy view & default FOV
        const desiredYaw = activeFocus ? initialAngles.current!.yaw : targetYaw.current;
        const desiredPitch = activeFocus ? initialAngles.current!.pitch : targetPitch.current;
        const desiredFov = activeFocus ? CAMERA_DEFAULTS.fov : targetFov.current;

        currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, desiredYaw, dt * 8);
        currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, desiredPitch, dt * 8);

        euler.current.set(currentPitch.current, currentYaw.current, 0, 'YXZ');
        camera.quaternion.setFromEuler(euler.current);

        if (camera instanceof THREE.PerspectiveCamera) {
            const nextFov = THREE.MathUtils.lerp(camera.fov, desiredFov, dt * 7);
            if (Math.abs(nextFov - camera.fov) > 0.01) {
                camera.fov = nextFov;
                camera.updateProjectionMatrix();
            }
        }
    });

    return null;
}
