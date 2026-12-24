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
        return () => {
            audioEngine.setMusicBoxPlaying(false);
        };
    }, []);

    const openGift = useCallback((id: GiftId) => {
        setGifts((prev) => {
            if (prev[id] !== 'closed') return prev;
            return { ...prev, [id]: 'opening' };
        });
        audioEngine.playGiftChime();

        window.setTimeout(() => {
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
            shakeStrength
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
            shakeStrength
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
