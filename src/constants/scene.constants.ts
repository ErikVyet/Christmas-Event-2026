import type { GiftDefinition, QualityConfig, QualityLevel, TimePreset } from '../interfaces/scene.interface';

export const DEFAULT_TIME_OF_DAY = 12;
export const DEFAULT_SNOWFLAKE_COUNT = 220;
export const MIN_SNOWFLAKE_COUNT = 60;
export const MAX_SNOWFLAKE_COUNT = 600;
export const DEFAULT_OUTDOOR_SNOW_INTENSITY = 65;

export const DEFAULT_GREETING_TEXT =
    'Merry Christmas 2026!\n\nMay your cabin be warm, your heart be light, and every snowflake bring joy, peace, and wonder to your new year.\n\nFrom Vyet & Gemini Neon (10% token used)';

export const TIME_PRESETS: TimePreset[] = [
    { id: 'dawn', label: 'Dawn', hour: 6 },
    { id: 'noon', label: 'Noon', hour: 12 },
    { id: 'sunset', label: 'Sunset', hour: 17.5 },
    { id: 'night', label: 'Night', hour: 21 }
];

export const QUALITY_CONFIGS: Record<QualityLevel, QualityConfig> = {
    low: {
        dpr: [1, 1.25],
        shadowMapSize: 512,
        treeNeedlesCount: 420,
        outdoorSnowCount: 340,
        enableBloom: false,
        maxSnowflakes: 260
    },
    medium: {
        dpr: [1, 1.5],
        shadowMapSize: 1024,
        treeNeedlesCount: 720,
        outdoorSnowCount: 580,
        enableBloom: true,
        maxSnowflakes: 450
    },
    high: {
        dpr: [1, 2],
        shadowMapSize: 2048,
        treeNeedlesCount: 1100,
        outdoorSnowCount: 860,
        enableBloom: true,
        maxSnowflakes: 600
    }
};

// Cabin layout coordinates (meters, Y up)
// Sofa sits around z = +2.85 facing -Z towards Fireplace at z = -2.85
// Elliptical coffee table sits at (0, 0, 0.7)
// Christmas tree sits to the right of the fireplace at (2.15, 0, -2.05)
// Window sits on the left wall at x = -3.8
export const ROOM = {
    width: 7.6,
    height: 3.8,
    depth: 7.2,
    fireplacePos: [0, 0, -3.15] as [number, number, number],
    treePos: [2.1, 0, -2.15] as [number, number, number],
    tablePos: [0, 0, 0.72] as [number, number, number],
    tableHeight: 0.48,
    sofaPos: [0, 0, 2.75] as [number, number, number],
    windowX: -3.78
};

export const CAMERA_DEFAULTS = {
    position: [0.0, 1.38, 2.52] as [number, number, number],
    target: [0.35, 0.88, -1.65] as [number, number, number],
    fov: 48
};

export const GIFT_DEFINITIONS: GiftDefinition[] = [
    {
        id: 'card',
        label: 'Christmas Greeting Card',
        boxColor: '#b91c1c', // festive red
        ribbonColor: '#eab308', // gold bow (contrasting)
        size: [0.4, 0.28, 0.34],
        treePosition: [1.14, 0.14, -1.16],
        treeRotationY: 0.42,
        tablePosition: [-0.46, ROOM.tableHeight, 0.78]
    },
    {
        id: 'snowglobe',
        label: 'Crystal Snow Globe',
        boxColor: '#15803d', // festive green
        ribbonColor: '#dc2626', // red bow (contrasting)
        size: [0.34, 0.34, 0.34],
        treePosition: [1.88, 0.17, -0.86],
        treeRotationY: -0.18,
        tablePosition: [0.06, ROOM.tableHeight, 0.66]
    },
    {
        id: 'musicbox',
        label: 'Christmas Music Box',
        boxColor: '#f8fafc', // winter white
        ribbonColor: '#166534', // evergreen bow (contrasting)
        size: [0.32, 0.27, 0.32],
        treePosition: [2.66, 0.135, -0.96],
        treeRotationY: -0.52,
        tablePosition: [0.5, ROOM.tableHeight, 0.76]
    }
];
