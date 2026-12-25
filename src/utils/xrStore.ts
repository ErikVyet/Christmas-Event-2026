import { createXRStore } from '@react-three/xr';

/**
 * Shared WebXR store supporting:
 * - Real VR headsets (Meta Quest 3 / Pico) with both Controllers & Hand Tracking
 * - Long 7.5m golden ray pointers for both Hands & Controllers so distant cabin objects are easily reachable
 * - Teleport disabled (free physical walking + optional controller stick locomotion)
 * - Automatic Meta Quest 3 IWER emulation on PC localhost when no physical headset is connected
 */
export const xrStore = createXRStore({
    offerSession: false,
    emulate: {
        type: 'metaQuest3',
        headset: {
            position: [0, 1.38, 0]
        }
    },
    handTracking: true,
    foveation: 1,
    controller: {
        rayPointer: {
            rayModel: {
                maxLength: 7.5,
                size: 0.0045,
                opacity: 0.72,
                color: '#fde68a'
            },
            cursorModel: {
                size: 0.032,
                color: '#fbbf24'
            }
        },
        grabPointer: true,
        teleportPointer: false
    },
    hand: {
        rayPointer: {
            rayModel: {
                maxLength: 7.5,
                size: 0.004,
                opacity: 0.72,
                color: '#fde68a'
            },
            cursorModel: {
                size: 0.032,
                color: '#fbbf24'
            }
        },
        grabPointer: true,
        touchPointer: true
    }
});

export async function checkNativeVRSupport(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
        return false;
    }
    try {
        return await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
        return false;
    }
}
