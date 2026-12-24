import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface InspectRotationOptions {
    enabled: boolean;
    /** Limit pitch rotation (radians) */
    maxPitch?: number;
    /** Limit yaw rotation (radians); omit for full 360° spin */
    maxYaw?: number;
    /** If true, vertical drag is reserved for shake gesture and only gentle pitch is applied */
    horizontalPrimary?: boolean;
}

export function useInspectRotation({
    enabled,
    maxPitch = Math.PI * 0.38,
    maxYaw,
    horizontalPrimary = false
}: InspectRotationOptions) {
    const targetRot = useRef({ x: 0, y: 0 });
    const currentRot = useRef({ x: 0, y: 0 });
    const isDragging = useRef(false);
    const lastPos = useRef({ x: 0, y: 0 });
    const dragDistance = useRef(0);

    useEffect(() => {
        if (!enabled) {
            targetRot.current = { x: 0, y: 0 };
            isDragging.current = false;
            dragDistance.current = 0;
            return;
        }

        const onPointerDown = (e: PointerEvent) => {
            // Ignore clicks on UI buttons/inputs above the canvas
            const target = e.target as HTMLElement | null;
            if (target && target.tagName !== 'CANVAS') return;
            isDragging.current = true;
            lastPos.current = { x: e.clientX, y: e.clientY };
            dragDistance.current = 0;
        };

        const onPointerMove = (e: PointerEvent) => {
            if (!isDragging.current) return;
            const dx = e.clientX - lastPos.current.x;
            const dy = e.clientY - lastPos.current.y;
            lastPos.current = { x: e.clientX, y: e.clientY };
            dragDistance.current += Math.abs(dx) + Math.abs(dy);

            const yawSens = 0.0095;
            const pitchSens = horizontalPrimary ? 0.0028 : 0.008;

            let nextY = targetRot.current.y + dx * yawSens;
            if (maxYaw !== undefined) {
                nextY = THREE.MathUtils.clamp(nextY, -maxYaw, maxYaw);
            }
            const nextX = THREE.MathUtils.clamp(
                targetRot.current.x + dy * pitchSens,
                -maxPitch,
                maxPitch
            );
            targetRot.current = { x: nextX, y: nextY };
        };

        const onPointerUp = () => {
            isDragging.current = false;
        };

        window.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerUp);

        return () => {
            window.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerUp);
        };
    }, [enabled, maxPitch, maxYaw, horizontalPrimary]);

    const step = (dt: number) => {
        currentRot.current.x = THREE.MathUtils.lerp(currentRot.current.x, targetRot.current.x, dt * 10);
        currentRot.current.y = THREE.MathUtils.lerp(currentRot.current.y, targetRot.current.y, dt * 10);
        return currentRot.current;
    };

    const wasDragged = () => dragDistance.current > 8;

    return { step, wasDragged };
}
