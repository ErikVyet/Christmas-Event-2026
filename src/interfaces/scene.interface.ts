export type GiftId = 'card' | 'snowglobe' | 'musicbox';

export type GiftStatus = 'closed' | 'opening' | 'inspecting' | 'onTable';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface SceneStats {
    fps: number;
    triangles: number;
    drawCalls: number;
    rendererBackend: string;
}

export interface TimePreset {
    id: string;
    label: string;
    hour: number;
}

export interface GiftDefinition {
    id: GiftId;
    label: string;
    boxColor: string;
    ribbonColor: string;
    size: [number, number, number];
    treePosition: [number, number, number];
    treeRotationY: number;
    tablePosition: [number, number, number];
}

export interface QualityConfig {
    dpr: [number, number];
    shadowMapSize: number;
    treeNeedlesCount: number;
    outdoorSnowCount: number;
    enableBloom: boolean;
    maxSnowflakes: number;
}

export interface SceneContextValue {
    timeOfDay: number;
    setTimeOfDay: (hour: number) => void;
    quality: QualityLevel;
    setQuality: (level: QualityLevel) => void;
    greetingText: string;
    setGreetingText: (text: string) => void;
    snowflakeCount: number;
    setSnowflakeCount: (count: number) => void;
    outdoorSnowIntensity: number;
    setOutdoorSnowIntensity: (intensity: number) => void;
    lampOn: boolean;
    toggleLamp: () => void;
    curtainsClosed: boolean;
    toggleCurtains: () => void;
    isMuted: boolean;
    toggleMute: () => void;
    gifts: Record<GiftId, GiftStatus>;
    activeFocus: GiftId | null;
    cardOpened: boolean;
    setCardOpened: (opened: boolean) => void;
    musicBoxPlaying: boolean;
    toggleMusicBox: () => void;
    openGift: (id: GiftId) => void;
    inspectTableGift: (id: GiftId) => void;
    finishInspection: () => void;
    stats: SceneStats;
    setStats: (stats: SceneStats) => void;
    isSceneReady: boolean;
    setSceneReady: (ready: boolean) => void;
    shakeSignal: number;
    triggerShake: (strength?: number) => void;
    shakeStrength: number;
    isInVR: boolean;
    setInVR: (active: boolean) => void;
    vrMenuOpen: boolean;
    setVRMenuOpen: (open: boolean) => void;
    toggleVRMenu: () => void;
    vrResetSignal: number;
    resetVRToSofa: () => void;
    requestEnterVR: () => void;
    exitVR: () => Promise<void>;
    vrError: string | null;
    clearVRError: () => void;
}
