import * as THREE from 'three';

export interface TimeLightingState {
    sunPosition: [number, number, number];
    directionalColor: THREE.Color;
    directionalIntensity: number;
    ambientColor: THREE.Color;
    ambientIntensity: number;
    skyTopColor: THREE.Color;
    skyHorizonColor: THREE.Color;
    starOpacity: number;
    sunElevation: number;
    isNight: boolean;
}

const NIGHT_TOP = new THREE.Color('#050a18');
const NIGHT_HORIZON = new THREE.Color('#132242');
const DAWN_TOP = new THREE.Color('#1e2a5a');
const DAWN_HORIZON = new THREE.Color('#f59e6c');
const DAY_TOP = new THREE.Color('#3b82c4');
const DAY_HORIZON = new THREE.Color('#cfe4f7');
const SUNSET_TOP = new THREE.Color('#23204a');
const SUNSET_HORIZON = new THREE.Color('#f06d44');

const MOON_LIGHT = new THREE.Color('#8ab4f8');
const DAWN_LIGHT = new THREE.Color('#ffb884');
const DAY_LIGHT = new THREE.Color('#fff5e6');
const SUNSET_LIGHT = new THREE.Color('#ff8c52');

function smoothLerp(a: number, b: number, x: number): number {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

export function computeTimeLighting(hour: number): TimeLightingState {
    const h = ((hour % 24) + 24) % 24;

    // Sun angle: rises at 6:00, peaks at 12:00, sets at 18:00
    const sunAngle = ((h - 6) / 24) * Math.PI * 2;
    const sunElevation = Math.sin(sunAngle); // -1 at midnight, +1 at noon
    const isNight = sunElevation < -0.05;

    // Keep the directional light outside the left window (-X) so sunlight/moonlight streams into the cabin
    const activeElevation = isNight ? Math.max(0.28, -sunElevation * 0.85) : Math.max(0.18, sunElevation * 0.92);
    const zSweep = isNight
        ? Math.cos(((h + 12) / 24) * Math.PI * 2) * 6.5
        : Math.cos(sunAngle) * 7.5;

    const sunPosition: [number, number, number] = [
        -11.5,
        2.2 + activeElevation * 9.5,
        zSweep - 0.5
    ];

    const skyTopColor = new THREE.Color();
    const skyHorizonColor = new THREE.Color();
    const directionalColor = new THREE.Color();

    if (h < 5) {
        skyTopColor.copy(NIGHT_TOP);
        skyHorizonColor.copy(NIGHT_HORIZON);
        directionalColor.copy(MOON_LIGHT);
    } else if (h < 7.5) {
        const t = smoothLerp(5, 7.5, h);
        skyTopColor.copy(NIGHT_TOP).lerp(DAWN_TOP, t);
        skyHorizonColor.copy(NIGHT_HORIZON).lerp(DAWN_HORIZON, t);
        directionalColor.copy(MOON_LIGHT).lerp(DAWN_LIGHT, t);
    } else if (h < 10.5) {
        const t = smoothLerp(7.5, 10.5, h);
        skyTopColor.copy(DAWN_TOP).lerp(DAY_TOP, t);
        skyHorizonColor.copy(DAWN_HORIZON).lerp(DAY_HORIZON, t);
        directionalColor.copy(DAWN_LIGHT).lerp(DAY_LIGHT, t);
    } else if (h < 15.5) {
        skyTopColor.copy(DAY_TOP);
        skyHorizonColor.copy(DAY_HORIZON);
        directionalColor.copy(DAY_LIGHT);
    } else if (h < 18.2) {
        const t = smoothLerp(15.5, 18.2, h);
        skyTopColor.copy(DAY_TOP).lerp(SUNSET_TOP, t);
        skyHorizonColor.copy(DAY_HORIZON).lerp(SUNSET_HORIZON, t);
        directionalColor.copy(DAY_LIGHT).lerp(SUNSET_LIGHT, t);
    } else if (h < 20.2) {
        const t = smoothLerp(18.2, 20.2, h);
        skyTopColor.copy(SUNSET_TOP).lerp(NIGHT_TOP, t);
        skyHorizonColor.copy(SUNSET_HORIZON).lerp(NIGHT_HORIZON, t);
        directionalColor.copy(SUNSET_LIGHT).lerp(MOON_LIGHT, t);
    } else {
        skyTopColor.copy(NIGHT_TOP);
        skyHorizonColor.copy(NIGHT_HORIZON);
        directionalColor.copy(MOON_LIGHT);
    }

    const dayFactor = smoothLerp(-0.12, 0.28, sunElevation);
    const directionalIntensity = 0.65 + dayFactor * 2.55;
    const ambientIntensity = 0.18 + dayFactor * 0.42;
    const ambientColor = new THREE.Color('#273352').lerp(new THREE.Color('#dbe8f6'), dayFactor);
    const starOpacity = 1 - smoothLerp(-0.18, 0.08, sunElevation);

    return {
        sunPosition,
        directionalColor,
        directionalIntensity,
        ambientColor,
        ambientIntensity,
        skyTopColor,
        skyHorizonColor,
        starOpacity,
        sunElevation,
        isNight
    };
}

export function formatHour(hour: number): string {
    const wrapped = ((hour % 24) + 24) % 24;
    const hh = Math.floor(wrapped);
    const mm = Math.floor((wrapped - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
