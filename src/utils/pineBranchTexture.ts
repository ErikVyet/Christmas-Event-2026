import * as THREE from 'three';

function seededRand(seed: number): () => number {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

/**
 * Generates a high-resolution procedural Norway Spruce / Christmas pine branch sprig texture
 * (transparent background, woody central stem + sub-twigs + hundreds of fine layered needles).
 */
export function createPineBranchTexture(options?: { snowDusted?: boolean }): THREE.CanvasTexture {
    const snowDusted = options?.snowDusted ?? false;
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rand = seededRand(snowDusted ? 992412 : 24122026);

    ctx.clearRect(0, 0, size, size);
    ctx.lineCap = 'round';

    const drawNeedleTwig = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        needleCount: number,
        maxNeedleLen: number,
        stemWidth: number
    ) => {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const baseAngle = Math.atan2(dy, dx);

        // First pass: dark underside needles for rich depth
        for (let i = 0; i < needleCount; i++) {
            const t = i / Math.max(1, needleCount - 1);
            const sx = x0 + dx * t;
            const sy = y0 + dy * t;
            const taper = 1 - t * 0.58;

            for (const side of [-1, 1]) {
                const spread = side * (0.48 + rand() * 0.58);
                const angle = baseAngle + spread;
                const len = maxNeedleLen * taper * (0.68 + rand() * 0.45);
                const ex = sx + Math.cos(angle) * len;
                const ey = sy + Math.sin(angle) * len;

                const hue = 128 + (rand() - 0.5) * 18;
                const sat = 42 + rand() * 18;
                const light = 11 + rand() * 9;

                ctx.strokeStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
                ctx.lineWidth = 3.2 + rand() * 1.4;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(ex, ey);
                ctx.stroke();
            }
        }

        // Woody brown-green central twig stem
        ctx.strokeStyle = '#3b2616';
        ctx.lineWidth = stemWidth;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Second pass: brighter top-facing fine spruce needles with soft tip highlights
        for (let i = 0; i < needleCount; i++) {
            const t = i / Math.max(1, needleCount - 1);
            const sx = x0 + dx * t;
            const sy = y0 + dy * t;
            const taper = 1 - t * 0.52;

            for (const side of [-1, 1]) {
                const spread = side * (0.34 + rand() * 0.62);
                const angle = baseAngle + spread;
                const len = maxNeedleLen * taper * (0.62 + rand() * 0.48);
                const ex = sx + Math.cos(angle) * len;
                const ey = sy + Math.sin(angle) * len;

                const grad = ctx.createLinearGradient(sx, sy, ex, ey);
                const hue = 124 + (rand() - 0.5) * 16;
                const sat = 46 + rand() * 16;
                const baseL = 15 + rand() * 8;
                const tipL = baseL + 11 + rand() * 9;
                grad.addColorStop(0, `hsl(${hue}, ${sat}%, ${baseL}%)`);
                grad.addColorStop(1, `hsl(${hue - 4}, ${sat + 4}%, ${tipL}%)`);

                ctx.strokeStyle = grad;
                ctx.lineWidth = 2.0 + rand() * 1.3;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(ex, ey);
                ctx.stroke();
            }
        }

        // Dense rosette of needles at the twig tip
        for (let k = 0; k < 14; k++) {
            const a = baseAngle + ((k / 13) - 0.5) * 1.5;
            const len = maxNeedleLen * 0.45 * (0.7 + rand() * 0.45);
            ctx.strokeStyle = snowDusted && k % 2 === 0
                ? 'rgba(232, 244, 255, 0.92)'
                : `hsl(${122 + rand() * 12}, 50%, ${24 + rand() * 10}%)`;
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + Math.cos(a) * len, y1 + Math.sin(a) * len);
            ctx.stroke();
        }

        // Optional soft winter snow dusting frosted along outer pine needles
        if (snowDusted) {
            for (let i = 0; i < needleCount; i += 2) {
                const t = i / Math.max(1, needleCount - 1);
                if (rand() < 0.35) continue;
                const sx = x0 + dx * t;
                const sy = y0 + dy * t;
                const r = (4.5 + rand() * 7.5) * (1 - t * 0.42);
                const grad = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, r);
                grad.addColorStop(0, 'rgba(241, 248, 255, 0.92)');
                grad.addColorStop(0.6, 'rgba(220, 236, 252, 0.55)');
                grad.addColorStop(1, 'rgba(220, 236, 252, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(sx + (rand() - 0.5) * 18, sy + (rand() - 0.5) * 14, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    };

    const cx = size * 0.5;
    const bottomY = size * 0.96;
    const topY = size * 0.08;

    // Lateral sub-branches fanning outward from the main stem (like a real fir bough)
    const sideBranches = [
        { t: 0.16, angle: -0.78, len: 185, needles: 36, nLen: 46 },
        { t: 0.19, angle: 0.76, len: 180, needles: 36, nLen: 46 },
        { t: 0.36, angle: -0.68, len: 165, needles: 34, nLen: 44 },
        { t: 0.39, angle: 0.66, len: 162, needles: 34, nLen: 44 },
        { t: 0.56, angle: -0.58, len: 132, needles: 28, nLen: 38 },
        { t: 0.59, angle: 0.56, len: 128, needles: 28, nLen: 38 },
        { t: 0.74, angle: -0.46, len: 94, needles: 22, nLen: 32 },
        { t: 0.77, angle: 0.44, len: 90, needles: 22, nLen: 32 }
    ];

    for (const b of sideBranches) {
        const sy = bottomY + (topY - bottomY) * b.t;
        const a = -Math.PI / 2 + b.angle;
        const ex = cx + Math.cos(a) * b.len;
        const ey = sy + Math.sin(a) * b.len;
        drawNeedleTwig(cx, sy, ex, ey, b.needles, b.nLen, 4.5);
    }

    // Main central spruce leader twig
    drawNeedleTwig(cx, bottomY, cx, topY, 64, 52, 7);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
}
