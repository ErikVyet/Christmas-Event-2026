import * as THREE from 'three';

function seededRand(seed: number): () => number {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

export interface PbrTextureSet {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
    dispose: () => void;
}

function finalizeTexture(
    canvas: HTMLCanvasElement,
    repeatX: number,
    repeatY: number,
    isColor: boolean
): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isColor) {
        tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
}

/**
 * Realistic Staggered Oak/Walnut Hardwood Plank Floor (Albedo + Bump + Roughness)
 */
export function createHardwoodFloorTextures(repeatX = 3.2, repeatY = 3.2): PbrTextureSet {
    const size = 1024;
    const colorCanvas = document.createElement('canvas');
    const bumpCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
    colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

    const cCtx = colorCanvas.getContext('2d')!;
    const bCtx = bumpCanvas.getContext('2d')!;
    const rCtx = roughCanvas.getContext('2d')!;
    const rand = seededRand(881224);

    // Dark recessed seam background
    cCtx.fillStyle = '#1e1008';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#141414';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#f2f2f2'; // matte seams
    rCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const plankH = size / rows;
    const gap = 4;

    for (let row = 0; row < rows; row++) {
        const y = row * plankH;
        const splits = 2 + (row % 2);
        const offset = ((row * 317) % size);

        for (let col = -1; col <= splits; col++) {
            const segW = size / splits;
            const x = col * segW + offset - size;
            const px = x + gap * 0.5;
            const py = y + gap * 0.5;
            const pw = segW - gap;
            const ph = plankH - gap;

            if (px + pw < 0 || px > size) continue;

            // Warm natural oak/walnut variation per plank
            const hue = 24 + (rand() - 0.5) * 6;
            const sat = 42 + (rand() - 0.5) * 12;
            const light = 22 + (rand() - 0.5) * 7;

            cCtx.save();
            bCtx.save();
            rCtx.save();

            cCtx.beginPath();
            cCtx.rect(px, py, pw, ph);
            cCtx.clip();
            bCtx.beginPath();
            bCtx.rect(px, py, pw, ph);
            bCtx.clip();
            rCtx.beginPath();
            rCtx.rect(px, py, pw, ph);
            rCtx.clip();

            cCtx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
            cCtx.fillRect(px, py, pw, ph);

            // Wood surface height & natural satin-matte roughness (0.68 - 0.84)
            bCtx.fillStyle = '#b4b4b4';
            bCtx.fillRect(px, py, pw, ph);
            const roughVal = Math.round(172 + rand() * 32);
            rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
            rCtx.fillRect(px, py, pw, ph);

            // Fine longitudinal wood grain fibers
            const fiberCount = 65;
            const wavePhase = rand() * Math.PI * 2;
            const waveAmp = 2 + rand() * 5;
            for (let f = 0; f < fiberCount; f++) {
                const fy = py + (f / fiberCount) * ph + (rand() - 0.5) * 3;
                const dark = rand() > 0.45;
                const alpha = 0.08 + rand() * 0.16;

                cCtx.strokeStyle = dark
                    ? `rgba(26, 12, 5, ${alpha})`
                    : `rgba(170, 118, 72, ${alpha * 0.65})`;
                cCtx.lineWidth = 0.9 + rand() * 2.1;
                cCtx.beginPath();
                for (let sx = 0; sx <= pw; sx += 24) {
                    const wy = fy + Math.sin(sx * 0.015 + wavePhase + f * 0.12) * waveAmp;
                    if (sx === 0) cCtx.moveTo(px + sx, wy);
                    else cCtx.lineTo(px + sx, wy);
                }
                cCtx.stroke();

                // Matching subtle grain bump & roughness variation
                bCtx.strokeStyle = dark ? 'rgba(65,65,65,0.28)' : 'rgba(215,215,215,0.22)';
                bCtx.lineWidth = 1.2;
                bCtx.beginPath();
                bCtx.moveTo(px, fy);
                bCtx.lineTo(px + pw, fy + (rand() - 0.5) * 4);
                bCtx.stroke();

                rCtx.strokeStyle = dark ? 'rgba(220,220,220,0.22)' : 'rgba(145,145,145,0.18)';
                rCtx.lineWidth = 1.4;
                rCtx.beginPath();
                rCtx.moveTo(px, fy);
                rCtx.lineTo(px + pw, fy);
                rCtx.stroke();
            }

            // Occasional organic wood knot
            if (rand() > 0.58) {
                const kx = px + pw * (0.2 + rand() * 0.6);
                const ky = py + ph * (0.25 + rand() * 0.5);
                const kr = 8 + rand() * 11;
                const grad = cCtx.createRadialGradient(kx, ky, 1, kx, ky, kr);
                grad.addColorStop(0, 'rgba(24, 10, 4, 0.85)');
                grad.addColorStop(0.6, 'rgba(54, 26, 12, 0.45)');
                grad.addColorStop(1, 'rgba(54, 26, 12, 0)');
                cCtx.fillStyle = grad;
                cCtx.beginPath();
                cCtx.ellipse(kx, ky, kr * 1.6, kr * 0.75, 0, 0, Math.PI * 2);
                cCtx.fill();
            }

            // Subtle beveled edge shading around each plank
            cCtx.strokeStyle = 'rgba(15, 7, 3, 0.45)';
            cCtx.lineWidth = 3;
            cCtx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);

            cCtx.restore();
            bCtx.restore();
            rCtx.restore();
        }
    }

    const map = finalizeTexture(colorCanvas, repeatX, repeatY, true);
    const bumpMap = finalizeTexture(bumpCanvas, repeatX, repeatY, false);
    const roughnessMap = finalizeTexture(roughCanvas, repeatX, repeatY, false);

    return {
        map,
        bumpMap,
        roughnessMap,
        dispose: () => {
            map.dispose();
            bumpMap.dispose();
            roughnessMap.dispose();
        }
    };
}

/**
 * Rustic Cedar Cabin Log Timber Textures (Albedo + Bump + Roughness)
 */
export function createCabinLogTextures(repeatX = 2.5, repeatY = 2.5): PbrTextureSet {
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    const bumpCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
    colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

    const cCtx = colorCanvas.getContext('2d')!;
    const bCtx = bumpCanvas.getContext('2d')!;
    const rCtx = roughCanvas.getContext('2d')!;
    const rand = seededRand(441224);

    cCtx.fillStyle = '#5c3720';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#9a9a9a';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#c8c8c8'; // ~0.78 natural matte timber
    rCtx.fillRect(0, 0, size, size);

    // Rich organic timber grain streaks & fine splits
    for (let i = 0; i < 240; i++) {
        const y = rand() * size;
        const dark = rand() > 0.42;
        const alpha = 0.08 + rand() * 0.22;
        cCtx.strokeStyle = dark
            ? `rgba(28, 13, 5, ${alpha})`
            : `rgba(155, 102, 58, ${alpha * 0.7})`;
        cCtx.lineWidth = 0.8 + rand() * 3.2;
        cCtx.beginPath();
        const phase = rand() * Math.PI * 2;
        const amp = 1.5 + rand() * 6;
        for (let x = 0; x <= size; x += 16) {
            const wy = y + Math.sin((x / size) * Math.PI * 2 + phase) * amp;
            if (x === 0) cCtx.moveTo(x, wy);
            else cCtx.lineTo(x, wy);
        }
        cCtx.stroke();

        bCtx.strokeStyle = dark ? 'rgba(42,42,42,0.34)' : 'rgba(220,220,220,0.24)';
        bCtx.lineWidth = 1.4;
        bCtx.beginPath();
        bCtx.moveTo(0, y);
        bCtx.lineTo(size, y);
        bCtx.stroke();

        rCtx.strokeStyle = dark ? 'rgba(235,235,235,0.28)' : 'rgba(165,165,165,0.2)';
        rCtx.lineWidth = 1.6;
        rCtx.beginPath();
        rCtx.moveTo(0, y);
        rCtx.lineTo(size, y);
        rCtx.stroke();
    }

    // Subtle rustic timber knots
    for (let k = 0; k < 7; k++) {
        const kx = rand() * size;
        const ky = rand() * size;
        const kr = 10 + rand() * 14;
        const g = cCtx.createRadialGradient(kx, ky, 2, kx, ky, kr);
        g.addColorStop(0, 'rgba(26, 11, 4, 0.75)');
        g.addColorStop(0.55, 'rgba(60, 30, 14, 0.35)');
        g.addColorStop(1, 'rgba(60, 30, 14, 0)');
        cCtx.fillStyle = g;
        cCtx.beginPath();
        cCtx.ellipse(kx, ky, kr * 1.5, kr * 0.65, 0, 0, Math.PI * 2);
        cCtx.fill();
    }

    const map = finalizeTexture(colorCanvas, repeatX, repeatY, true);
    const bumpMap = finalizeTexture(bumpCanvas, repeatX, repeatY, false);
    const roughnessMap = finalizeTexture(roughCanvas, repeatX, repeatY, false);

    return {
        map,
        bumpMap,
        roughnessMap,
        dispose: () => {
            map.dispose();
            bumpMap.dispose();
            roughnessMap.dispose();
        }
    };
}

/**
 * Natural Cabin Hearth Masonry Stone Textures (Albedo + Bump + Roughness)
 */
export function createStoneWallTextures(repeatX = 2.2, repeatY = 2.2): PbrTextureSet {
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    const bumpCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
    colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

    const cCtx = colorCanvas.getContext('2d')!;
    const bCtx = bumpCanvas.getContext('2d')!;
    const rCtx = roughCanvas.getContext('2d')!;
    const rand = seededRand(772412);

    // Recessed rough mortar base
    cCtx.fillStyle = '#36322e';
    cCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#f0f0f0';
    rCtx.fillRect(0, 0, size, size);

    const rows = 6;
    const rowH = size / rows;
    const mortar = 7;

    for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const cols = 3 + (r % 2);
        const colW = size / cols;
        const offset = (r % 2) * (colW * 0.5);

        for (let c = -1; c <= cols; c++) {
            const x = c * colW + offset;
            const sx = x + mortar * 0.5;
            const sy = y + mortar * 0.5;
            const sw = colW - mortar;
            const sh = rowH - mortar;

            // Varied warm-grey / sandstone hearth stone tones
            const tone = 72 + Math.round(rand() * 44);
            const warm = Math.round(rand() * 14);
            const cool = Math.round(rand() * 8);

            const drawRoundedStone = (ctx: CanvasRenderingContext2D, rad: number) => {
                ctx.beginPath();
                ctx.roundRect(sx, sy, sw, sh, rad);
                ctx.closePath();
            };

            drawRoundedStone(cCtx, 10);
            cCtx.fillStyle = `rgb(${tone + warm}, ${tone + Math.round(warm * 0.6)}, ${tone - cool})`;
            cCtx.fill();

            drawRoundedStone(bCtx, 10);
            const bh = 165 + Math.round(rand() * 55);
            bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
            bCtx.fill();

            drawRoundedStone(rCtx, 10);
            const rv = 195 + Math.round(rand() * 35);
            rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
            rCtx.fill();

            // Mineral speckle grain on each stone face
            cCtx.save();
            drawRoundedStone(cCtx, 10);
            cCtx.clip();
            for (let p = 0; p < 85; p++) {
                const px = sx + rand() * sw;
                const py = sy + rand() * sh;
                const pr = 1.5 + rand() * 5;
                cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,248,238,0.08)' : 'rgba(20,18,16,0.12)';
                cCtx.beginPath();
                cCtx.arc(px, py, pr, 0, Math.PI * 2);
                cCtx.fill();
            }
            cCtx.restore();
        }
    }

    const map = finalizeTexture(colorCanvas, repeatX, repeatY, true);
    const bumpMap = finalizeTexture(bumpCanvas, repeatX, repeatY, false);
    const roughnessMap = finalizeTexture(roughCanvas, repeatX, repeatY, false);

    return {
        map,
        bumpMap,
        roughnessMap,
        dispose: () => {
            map.dispose();
            bumpMap.dispose();
            roughnessMap.dispose();
        }
    };
}
