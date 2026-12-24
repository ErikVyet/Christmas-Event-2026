import { useCallback, useEffect, useRef, useState } from 'react';

interface ShakeOptions {
    enabled: boolean;
    onShake: (strength: number) => void;
}

interface DeviceMotionEventWithPermission {
    requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function useShakeDetection({ enabled, onShake }: ShakeOptions) {
    const [needsMotionPermission, setNeedsMotionPermission] = useState(false);
    const [motionGranted, setMotionGranted] = useState(false);
    const lastTriggerRef = useRef(0);
    const touchStartYRef = useRef<number | null>(null);
    const lastTouchYRef = useRef<number | null>(null);
    const swipeAccumRef = useRef(0);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const dme = window.DeviceMotionEvent as unknown as DeviceMotionEventWithPermission | undefined;
        if (dme && typeof dme.requestPermission === 'function') {
            setNeedsMotionPermission(true);
        } else {
            setMotionGranted(true);
        }
    }, []);

    const requestMotionPermission = useCallback(async () => {
        const dme = window.DeviceMotionEvent as unknown as DeviceMotionEventWithPermission | undefined;
        if (dme && typeof dme.requestPermission === 'function') {
            try {
                const res = await dme.requestPermission();
                if (res === 'granted') {
                    setMotionGranted(true);
                    setNeedsMotionPermission(false);
                }
            } catch {
                // Ignore denied permission
            }
        }
    }, []);

    // DeviceMotion shake listener
    useEffect(() => {
        if (!enabled || !motionGranted || typeof window === 'undefined') return;

        const handleMotion = (event: DeviceMotionEvent) => {
            const acc = event.accelerationIncludingGravity ?? event.acceleration;
            if (!acc) return;
            const x = acc.x ?? 0;
            const y = acc.y ?? 0;
            const z = acc.z ?? 0;
            const magnitude = Math.sqrt(x * x + y * y + z * z);
            // Subtract ~9.8 gravity baseline
            const delta = Math.abs(magnitude - 9.81);
            const now = performance.now();
            if (delta > 6.5 && now - lastTriggerRef.current > 240) {
                lastTriggerRef.current = now;
                const strength = Math.min(1.8, Math.max(0.5, delta / 12));
                onShake(strength);
            }
        };

        window.addEventListener('devicemotion', handleMotion);
        return () => window.removeEventListener('devicemotion', handleMotion);
    }, [enabled, motionGranted, onShake]);

    // Vertical swipe (pointer/touch up-down) listener for both mobile and desktop
    useEffect(() => {
        if (!enabled || typeof window === 'undefined') return;

        const handlePointerDown = (e: PointerEvent) => {
            touchStartYRef.current = e.clientY;
            lastTouchYRef.current = e.clientY;
            swipeAccumRef.current = 0;
        };

        const handlePointerMove = (e: PointerEvent) => {
            if (lastTouchYRef.current === null) return;
            const dy = Math.abs(e.clientY - lastTouchYRef.current);
            lastTouchYRef.current = e.clientY;
            swipeAccumRef.current += dy;

            const now = performance.now();
            if (swipeAccumRef.current > 48 && now - lastTriggerRef.current > 180) {
                lastTriggerRef.current = now;
                const strength = Math.min(1.6, Math.max(0.45, swipeAccumRef.current / 95));
                swipeAccumRef.current = 0;
                onShake(strength);
            }
        };

        const handlePointerUp = () => {
            touchStartYRef.current = null;
            lastTouchYRef.current = null;
            swipeAccumRef.current = 0;
        };

        window.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointercancel', handlePointerUp);
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointercancel', handlePointerUp);
        };
    }, [enabled, onShake]);

    return {
        needsMotionPermission: needsMotionPermission && !motionGranted,
        requestMotionPermission
    };
}
