import type { QualityLevel } from '../interfaces/scene.interface';

export function detectInitialQuality(): QualityLevel {
    if (typeof window === 'undefined') return 'medium';
    const width = window.innerWidth;
    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const cores = navigator.hardwareConcurrency ?? 4;

    if ((width < 640 && isCoarsePointer) || cores <= 4) {
        return 'low';
    }
    if (width < 1100 || isCoarsePointer) {
        return 'medium';
    }
    return 'high';
}

export function isMobileViewport(): boolean {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
}
