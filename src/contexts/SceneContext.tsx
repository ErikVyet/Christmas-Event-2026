import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
    DEFAULT_GREETING_TEXT,
    DEFAULT_OUTDOOR_SNOW_INTENSITY,
    DEFAULT_SNOWFLAKE_COUNT,
    DEFAULT_TIME_OF_DAY
} from '../constants/scene.constants';
import { detectInitialQuality } from '../hooks/useDeviceQuality';
import type {
    GiftId,
    GiftStatus,
    QualityLevel,
    SceneContextValue,
    SceneStats
} from '../interfaces/scene.interface';
import { audioEngine } from '../utils/audioEngine';
import { xrStore } from '../utils/xrStore';

const SceneContext = createContext<SceneContextValue | null>(null);

export function SceneProvider({ children }: { children: ReactNode }) {
    const [timeOfDay, setTimeOfDay] = useState<number>(DEFAULT_TIME_OF_DAY);
    const [quality, setQuality] = useState<QualityLevel>(() => detectInitialQuality());
    const [greetingText, setGreetingText] = useState<string>(DEFAULT_GREETING_TEXT);
    const [snowflakeCount, setSnowflakeCount] = useState<number>(DEFAULT_SNOWFLAKE_COUNT);
    const [outdoorSnowIntensity, setOutdoorSnowIntensity] = useState<number>(DEFAULT_OUTDOOR_SNOW_INTENSITY);
    const [lampOn, setLampOn] = useState<boolean>(true);
    const [curtainsClosed, setCurtainsClosed] = useState<boolean>(false);
    const [isMuted, setIsMuted] = useState<boolean>(true);
    const [gifts, setGifts] = useState<Record<GiftId, GiftStatus>>({
        card: 'closed',
        snowglobe: 'closed',
        musicbox: 'closed'
    });
    const [activeFocus, setActiveFocus] = useState<GiftId | null>(null);
    const [cardOpened, setCardOpened] = useState<boolean>(false);
    const [musicBoxPlaying, setMusicBoxPlaying] = useState<boolean>(false);
    const [isSceneReady, setSceneReady] = useState<boolean>(false);
    const [shakeSignal, setShakeSignal] = useState<number>(0);
    const [shakeStrength, setShakeStrength] = useState<number>(1);
    const [isInVR, setInVR] = useState<boolean>(false);
    const [vrError, setVRError] = useState<string | null>(null);
    const [vrMenuOpen, setVRMenuOpen] = useState<boolean>(false);
    const [vrResetSignal, setVRResetSignal] = useState<number>(0);
    const [stats, setStats] = useState<SceneStats>({
        fps: 60,
        triangles: 0,
        drawCalls: 0,
        rendererBackend: 'Initializing'
    });

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const next = !prev;
            audioEngine.setMuted(next);
            return next;
        });
    }, []);

    const toggleLamp = useCallback(() => {
        setLampOn((prev) => !prev);
        audioEngine.playLampSwitch();
    }, []);

    const toggleCurtains = useCallback(() => {
        setCurtainsClosed((prev) => !prev);
        audioEngine.playCurtainSwish();
    }, []);

    const toggleMusicBox = useCallback(() => {
        setMusicBoxPlaying((prev) => {
            const next = !prev;
            audioEngine.setMusicBoxPlaying(next);
            return next;
        });
    }, []);

    useEffect(() => {
        const unsubEnd = xrStore.onSessionEnd(() => {
            setInVR(false);
            setVRMenuOpen(false);
        });
        return () => {
            unsubEnd();
            audioEngine.setMusicBoxPlaying(false);
        };
    }, []);

    const toggleVRMenu = useCallback(() => {
        setVRMenuOpen((prev) => !prev);
    }, []);

    const resetVRToSofa = useCallback(() => {
        setVRResetSignal((n) => n + 1);
    }, []);

    const clearVRError = useCallback(() => {
        setVRError(null);
    }, []);

    // MUST invoke xrStore.enterVR() synchronously inside the user's click event so Meta Quest Browser
    // accepts navigator.xr.requestSession('immersive-vr') with valid user activation!
    const requestEnterVR = useCallback(() => {
        setVRError(null);
        setActiveFocus(null);

        if (typeof window !== 'undefined' && !window.isSecureContext) {
            setVRError('WebXR requires HTTPS (or localhost via adb reverse) on Meta Quest.');
            return;
        }

        void xrStore
            .enterVR()
            .then((session) => {
                if (!session) {
                    setVRError('VR session could not start. Make sure you are on HTTPS or a WebXR-enabled browser.');
                }
            })
            .catch((err: unknown) => {
                const msg = err instanceof Error ? err.message : 'Unable to start WebXR session.';
                setVRError(msg);
            });
    }, []);

    const exitVR = useCallback(async () => {
        const session = xrStore.getState().session;
        if (session) {
            try {
                await session.end();
            } catch {
                // Ignore if already ended
            }
        }
        setInVR(false);
        setVRMenuOpen(false);
    }, []);

    const openGift = useCallback((id: GiftId) => {
        setGifts((prev) => {
            if (prev[id] !== 'closed') return prev;
            return { ...prev, [id]: 'opening' };
        });
        audioEngine.playGiftChime();

        window.setTimeout(() => {
            // In VR, opened gifts float straight onto the elliptical table ready to be physically grabbed!
            if (xrStore.getState().session) {
                setGifts((prev) => ({ ...prev, [id]: 'onTable' }));
                if (id === 'musicbox') {
                    setMusicBoxPlaying(true);
                    audioEngine.setMusicBoxPlaying(true);
                }
                return;
            }
            setGifts((prev) => ({ ...prev, [id]: 'inspecting' }));
            setActiveFocus(id);
            if (id === 'card') {
                setCardOpened(false);
            }
            if (id === 'musicbox') {
                setMusicBoxPlaying(true);
                audioEngine.setMusicBoxPlaying(true);
            }
        }, 720);
    }, []);

    const inspectTableGift = useCallback((id: GiftId) => {
        setGifts((prev) => {
            if (prev[id] !== 'onTable') return prev;
            return { ...prev, [id]: 'inspecting' };
        });
        setActiveFocus(id);
        if (id === 'card') {
            setCardOpened(false);
        }
    }, []);

    const finishInspection = useCallback(() => {
        if (!activeFocus) return;
        const target = activeFocus;
        setGifts((prev) => ({ ...prev, [target]: 'onTable' }));
        setActiveFocus(null);
        if (target === 'card') {
            setCardOpened(false);
        }
    }, [activeFocus]);

    const triggerShake = useCallback((strength = 1) => {
        setShakeStrength(strength);
        setShakeSignal((n) => n + 1);
        audioEngine.playSnowGlobeSwirl();
    }, []);

    const value = useMemo<SceneContextValue>(
        () => ({
            timeOfDay,
            setTimeOfDay,
            quality,
            setQuality,
            greetingText,
            setGreetingText,
            snowflakeCount,
            setSnowflakeCount,
            outdoorSnowIntensity,
            setOutdoorSnowIntensity,
            lampOn,
            toggleLamp,
            curtainsClosed,
            toggleCurtains,
            isMuted,
            toggleMute,
            gifts,
            activeFocus,
            cardOpened,
            setCardOpened,
            musicBoxPlaying,
            toggleMusicBox,
            openGift,
            inspectTableGift,
            finishInspection,
            stats,
            setStats,
            isSceneReady,
            setSceneReady,
            shakeSignal,
            triggerShake,
            shakeStrength,
            isInVR,
            setInVR,
            vrMenuOpen,
            setVRMenuOpen,
            toggleVRMenu,
            vrResetSignal,
            resetVRToSofa,
            requestEnterVR,
            exitVR,
            vrError,
            clearVRError
        }),
        [
            timeOfDay,
            quality,
            greetingText,
            snowflakeCount,
            outdoorSnowIntensity,
            lampOn,
            toggleLamp,
            curtainsClosed,
            toggleCurtains,
            isMuted,
            toggleMute,
            gifts,
            activeFocus,
            cardOpened,
            musicBoxPlaying,
            toggleMusicBox,
            openGift,
            inspectTableGift,
            finishInspection,
            stats,
            isSceneReady,
            shakeSignal,
            triggerShake,
            shakeStrength,
            isInVR,
            vrMenuOpen,
            toggleVRMenu,
            vrResetSignal,
            resetVRToSofa,
            requestEnterVR,
            exitVR,
            vrError,
            clearVRError
        ]
    );

    return <SceneContext.Provider value={value}>{children}</SceneContext.Provider>;
}

export function useScene(): SceneContextValue {
    const ctx = useContext(SceneContext);
    if (!ctx) {
        throw new Error('useScene must be used inside SceneProvider');
    }
    return ctx;
}
