import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { XROrigin, useXR, useXRControllerLocomotion } from '@react-three/xr';
import * as THREE from 'three';
import { useScene } from '../../contexts/SceneContext';
import { xrStore } from '../../utils/xrStore';

// Starting VR floor origin seated right on the sofa facing the fireplace, table & Christmas tree
const SOFA_VR_ORIGIN: [number, number, number] = [0, 0, 2.48];

// Full cabin interior bounds (ROOM is 7.6m x 7.2m -> x: -3.8..+3.8, z: -3.6..+3.6)
// Keep a small ~0.35m personal margin from the 4 interior cabin walls so you can explore the entire room!
const CABIN_MIN_X = -3.35;
const CABIN_MAX_X = 3.22;
const CABIN_MIN_Z = -3.1;
const CABIN_MAX_Z = 3.18;

function clampCabinPosition(pos: THREE.Vector3): void {
    pos.x = THREE.MathUtils.clamp(pos.x, CABIN_MIN_X, CABIN_MAX_X);
    pos.z = THREE.MathUtils.clamp(pos.z, CABIN_MIN_Z, CABIN_MAX_Z);
    pos.y = 0;
}

export function VRRig() {
    const { setInVR, vrResetSignal, toggleVRMenu } = useScene();

    const originRef = useRef<THREE.Group>(null);
    const hasSession = useXR((s) => Boolean(s.session));
    const prevMenuPressed = useRef(false);

    // Sync active XR session state to SceneContext
    useEffect(() => {
        setInVR(hasSession);
    }, [hasSession, setInVR]);

    // Reset VR origin back to the cozy sofa seat
    useEffect(() => {
        if (!originRef.current) return;
        originRef.current.position.set(...SOFA_VR_ORIGIN);
        originRef.current.rotation.set(0, 0, 0);
    }, [vrResetSignal]);

    // Left thumbstick smooth locomotion (clamped inside cabin) + Right thumbstick 30° Snap Turn
    // (Teleport is disabled so users move naturally in VR room-scale or with smooth stick locomotion)
    useXRControllerLocomotion(
        (velocity, rotationVelocityY, deltaTime) => {
            const origin = originRef.current;
            if (!origin) return;
            origin.position.x += velocity.x * deltaTime;
            origin.position.z += velocity.z * deltaTime;
            clampCabinPosition(origin.position);
            if (rotationVelocityY !== 0) {
                origin.rotation.y += rotationVelocityY;
            }
        },
        { speed: 1.65 },
        { type: 'snap', degrees: 30, deadZone: 0.45 },
        'left'
    );

    // Poll controller B / Y / X buttons to toggle the Spatial 3D VR Control Panel
    useFrame(() => {
        if (!hasSession) return;
        const states = xrStore.getState().inputSourceStates;
        let pressedNow = false;
        for (const s of states) {
            if (s.type === 'controller' && s.gamepad) {
                const bBtn = s.gamepad['b-button'] ?? s.gamepad['y-button'] ?? s.gamepad['x-button'];
                if (bBtn && bBtn.state === 'pressed') {
                    pressedNow = true;
                }
            }
        }
        if (pressedNow && !prevMenuPressed.current) {
            toggleVRMenu();
        }
        prevMenuPressed.current = pressedNow;
    });

    return <XROrigin ref={originRef} position={SOFA_VR_ORIGIN} />;
}
