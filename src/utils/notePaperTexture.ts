import * as THREE from 'three';

function drawPeppermint(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    isGreen: boolean
): void {
    ctx.save();
    ctx.translate(cx, cy);

    // Base candy circle
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    // Swirl stripes
    const stripes = 6;
    ctx.fillStyle = isGreen ? '#5e8c58' : '#d63b47';
    for (let i = 0; i < stripes; i++) {
        const startAngle = (i / stripes) * Math.PI * 2;
        const endAngle = startAngle + Math.PI / stripes;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
            Math.cos(startAngle + 0.35) * radius * 0.6,
            Math.sin(startAngle + 0.35) * radius * 0.6,
            Math.cos(startAngle) * radius,
            Math.sin(startAngle) * radius
        );
        ctx.arc(0, 0, radius, startAngle, endAngle);
        ctx.quadraticCurveTo(
            Math.cos(endAngle + 0.35) * radius * 0.6,
            Math.sin(endAngle + 0.35) * radius * 0.6,
            0,
            0
        );
        ctx.closePath();
        ctx.fill();
    }

    // Gloss highlight
    ctx.beginPath();
    ctx.arc(-radius * 0.28, -radius * 0.28, radius * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fill();

    // Hand-drawn ink outline
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1f2937';
    ctx.stroke();

    ctx.restore();
}

function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
): string[] {
    const paragraphs = text.split('\n');
    const lines: string[] = [];

    for (const para of paragraphs) {
        if (para.trim() === '') {
            lines.push('');
            continue;
        }
        const words = para.split(/\s+/);
        let current = '';
        for (const word of words) {
            const test = current ? `${current} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && current) {
                lines.push(current);
                current = word;
            } else {
                current = test;
            }
        }
        if (current) lines.push(current);
    }
    return lines;
}

export function createNotePaperTexture(greetingText: string): THREE.CanvasTexture {
    const width = 1024;
    const height = 1320;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    // Warm paper background
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, width, height);

    // Subtle paper fiber texture
    ctx.fillStyle = 'rgba(180, 165, 145, 0.04)';
    for (let i = 0; i < 600; i++) {
        const x = (i * 197) % width;
        const y = (i * 313) % height;
        ctx.fillRect(x, y, 2, 2);
    }

    // Red scalloped border matching docs/samples/christmas-note-paper.jpg
    const margin = 52;
    const borderThickness = 36;
    ctx.save();
    ctx.fillStyle = '#e04856';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;

    const drawScallopStrip = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        count: number,
        outwardX: number,
        outwardY: number
    ) => {
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
            const t = (i + 0.5) / count;
            const cx = x1 + (x2 - x1) * t + outwardX * 8;
            const cy = y1 + (y2 - y1) * t + outwardY * 8;
            ctx.moveTo(cx + 22, cy);
            ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
    };

    // Outer scalloped frame
    drawScallopStrip(margin, margin, width - margin, margin, 22, 0, -1);
    drawScallopStrip(margin, height - margin, width - margin, height - margin, 22, 0, 1);
    drawScallopStrip(margin, margin, margin, height - margin, 28, -1, 0);
    drawScallopStrip(width - margin, margin, width - margin, height - margin, 28, 1, 0);

    // Solid red border band
    ctx.fillStyle = '#e04856';
    ctx.fillRect(margin, margin, width - margin * 2, borderThickness);
    ctx.fillRect(margin, height - margin - borderThickness, width - margin * 2, borderThickness);
    ctx.fillRect(margin, margin, borderThickness, height - margin * 2);
    ctx.fillRect(width - margin - borderThickness, margin, borderThickness, height - margin * 2);

    // Clean inner white rectangle
    const innerX = margin + borderThickness;
    const innerY = margin + borderThickness;
    const innerW = width - (margin + borderThickness) * 2;
    const innerH = height - (margin + borderThickness) * 2;
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(innerX, innerY, innerW, innerH);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(innerX, innerY, innerW, innerH);
    ctx.restore();

    // Alternating red & green peppermint swirl candies around the border
    const candyRadius = 34;
    const topPositions = 6;
    for (let i = 0; i < topPositions; i++) {
        const x = margin + 22 + (i / (topPositions - 1)) * (width - (margin + 22) * 2);
        drawPeppermint(ctx, x, margin + 16, candyRadius, i % 2 === 0);
        drawPeppermint(ctx, x, height - margin - 16, candyRadius, i % 2 === 0);
    }
    const sidePositions = 6;
    for (let i = 1; i < sidePositions; i++) {
        const y = margin + 18 + (i / sidePositions) * (height - (margin + 18) * 2);
        drawPeppermint(ctx, margin + 16, y, candyRadius, i % 2 === 1);
        drawPeppermint(ctx, width - margin - 16, y, candyRadius, i % 2 === 0);
    }

    // Horizontal note lines matching sample paper
    const lineStartY = innerY + 108;
    const lineGap = 62;
    const lineCount = 15;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < lineCount; i++) {
        const y = lineStartY + i * lineGap;
        ctx.beginPath();
        ctx.moveTo(innerX + 44, y);
        ctx.lineTo(innerX + innerW - 44, y);
        ctx.stroke();
    }

    // Customizable greeting text rendered in Playfair Display
    ctx.fillStyle = '#2b1b17';
    ctx.font = 'italic 44px "Playfair Display", Georgia, serif';
    ctx.textBaseline = 'bottom';

    const maxTextWidth = innerW - 104;
    const lines = wrapText(ctx, greetingText, maxTextWidth);
    const maxLines = Math.min(lines.length, lineCount);
    for (let i = 0; i < maxLines; i++) {
        const y = lineStartY + i * lineGap - 8;
        ctx.fillText(lines[i], innerX + 52, y);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
}
