import * as THREE from 'three';

/**
 * Generates a crisp 256x256 3D-shaded 6-armed rounded snowflake texture
 * matching docs/samples/snowflake.jpg (6 arms with symmetrical V-branches & soft icy blue-white volume).
 */
export function createSnowflakeTexture(): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const armLen = size * 0.41;
    const branchStart = armLen * 0.56;
    const branchLen = armLen * 0.34;
    const branchAngle = Math.PI * 0.25; // 45 deg symmetrical V-branches

    const drawSnowflakePaths = (lineWidth: number, strokeStyle: string | CanvasGradient) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = strokeStyle;

        for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3 - Math.PI / 2;
            const cosA = Math.cos(ang);
            const sinA = Math.sin(ang);

            // Main spoke arm
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(cosA * armLen, sinA * armLen);
            ctx.stroke();

            // Left & Right symmetrical V-branches near the arm tip
            const bx = cosA * branchStart;
            const by = sinA * branchStart;
            for (const dir of [-1, 1]) {
                const ba = ang + dir * branchAngle;
                ctx.beginPath();
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ba) * branchLen, by + Math.sin(ba) * branchLen);
                ctx.stroke();
            }
        }
        ctx.restore();
    };

    // Layer 1: Soft icy-blue outer rim volume (gives the rounded 3D capsule feel of snowflake.jpg)
    drawSnowflakePaths(24, '#84ccf8');

    // Layer 2: Mid-tone pastel ice blue body
    drawSnowflakePaths(18, '#b5e3ff');

    // Layer 3: Soft bright frosty core highlight (slightly offset top-left for 3D cylindrical light)
    ctx.save();
    ctx.translate(-1.5, -1.5);
    drawSnowflakePaths(10, '#e3f4ff');
    ctx.restore();

    // Layer 4: Subtle specular center hub & bright crisp center ridges
    ctx.save();
    ctx.translate(-2.2, -2.2);
    drawSnowflakePaths(4.5, '#f4fbff');
    ctx.restore();

    // Soft rounded center hub blend
    const hubGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 20);
    hubGrad.addColorStop(0, '#f0f9ff');
    hubGrad.addColorStop(0.65, '#bae6fd');
    hubGrad.addColorStop(1, 'rgba(132, 204, 248, 0)');
    ctx.fillStyle = hubGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
}
