import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function createRoundedBox(
    w: number,
    h: number,
    d: number,
    segments = 4,
    radius = 0.025
): RoundedBoxGeometry {
    const safeRadius = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
    return new RoundedBoxGeometry(w, h, d, segments, safeRadius);
}

/**
 * Plump pinched throw pillow geometry (organic soft cushion instead of a box)
 */
export function createPlumpPillowGeometry(width = 0.4, height = 0.38, thickness = 0.14): THREE.BufferGeometry {
    const geo = new THREE.SphereGeometry(0.5, 24, 18);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // Push spherical coordinates slightly toward a soft squircle cushion with pinched corners
        const nx = v.x * 2;
        const ny = v.y * 2;
        const nz = v.z * 2;

        const sqX = Math.sign(nx) * Math.pow(Math.abs(nx), 0.78);
        const sqY = Math.sign(ny) * Math.pow(Math.abs(ny), 0.78);
        const edgePinch = 1 - 0.25 * (sqX * sqX * sqY * sqY);

        pos.setXYZ(
            i,
            sqX * (width * 0.5),
            sqY * (height * 0.5),
            nz * (thickness * 0.5) * edgePinch
        );
    }
    geo.computeVertexNormals();
    return geo;
}

/**
 * Beveled 5-pointed 3D Christmas Star geometry
 */
export function createFivePointStarGeometry(outerR = 0.14, innerR = 0.056, depth = 0.03): THREE.ExtrudeGeometry {
    const shape = new THREE.Shape();
    const points = 5;
    for (let i = 0; i < points * 2; i++) {
        const angle = (i * Math.PI) / points + Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: depth * 0.45,
        bevelSize: outerR * 0.08,
        bevelSegments: 3
    });
    geo.center();
    return geo;
}

/**
 * Sculpted Christmas Stocking boot silhouette (beveled ExtrudeGeometry)
 */
export function createStockingGeometry(): THREE.ExtrudeGeometry {
    const s = new THREE.Shape();
    s.moveTo(-0.055, 0.12);
    s.lineTo(0.055, 0.12);
    s.lineTo(0.055, -0.04);
    s.quadraticCurveTo(0.06, -0.09, 0.11, -0.11);
    s.quadraticCurveTo(0.155, -0.135, 0.145, -0.175);
    s.quadraticCurveTo(0.13, -0.215, 0.065, -0.205);
    s.lineTo(-0.02, -0.185);
    s.quadraticCurveTo(-0.075, -0.165, -0.065, -0.08);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.016,
        bevelSize: 0.014,
        bevelSegments: 4
    });
    geo.center();
    return geo;
}

/**
 * Ornate Lathe-turned wooden coffee table leg
 */
export function createTurnedTableLegGeometry(height = 0.42): THREE.LatheGeometry {
    const pts = [
        new THREE.Vector2(0.018, 0),
        new THREE.Vector2(0.024, height * 0.06),
        new THREE.Vector2(0.019, height * 0.12),
        new THREE.Vector2(0.025, height * 0.42),
        new THREE.Vector2(0.036, height * 0.68),
        new THREE.Vector2(0.028, height * 0.78),
        new THREE.Vector2(0.038, height * 0.88),
        new THREE.Vector2(0.034, height)
    ];
    return new THREE.LatheGeometry(pts, 18);
}

/**
 * Classic turned mahogany snow globe pedestal (LatheGeometry)
 */
export function createSnowGlobePedestalGeometry(): THREE.LatheGeometry {
    const pts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.176, 0.0),
        new THREE.Vector2(0.178, 0.014),
        new THREE.Vector2(0.165, 0.026),
        new THREE.Vector2(0.156, 0.056),
        new THREE.Vector2(0.142, 0.078),
        new THREE.Vector2(0.148, 0.092),
        new THREE.Vector2(0.136, 0.102),
        new THREE.Vector2(0.0, 0.102)
    ];
    return new THREE.LatheGeometry(pts, 36);
}

/**
 * Arched stone fireplace front surround (ExtrudeGeometry with arched firebox opening)
 */
export function createFireplaceArchGeometry(): THREE.ExtrudeGeometry {
    const outer = new THREE.Shape();
    const hw = 0.96;
    const topY = 1.42;
    outer.moveTo(-hw, 0);
    outer.lineTo(hw, 0);
    outer.lineTo(hw, topY);
    outer.lineTo(-hw, topY);
    outer.closePath();

    // Arched firebox cutout
    const hole = new THREE.Path();
    const archW = 0.48;
    const springY = 0.62;
    hole.moveTo(-archW, 0);
    hole.lineTo(archW, 0);
    hole.lineTo(archW, springY);
    hole.absarc(0, springY, archW, 0, Math.PI, false);
    hole.lineTo(-archW, 0);
    outer.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(outer, {
        depth: 0.62,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.028,
        bevelSegments: 3
    });
    return geo;
}

/**
 * Realistic multi-plane arched pine bough geometry (3 intersecting curved frond cards
 * radiating along +Z from the origin so every angle shows lush fine needles, never flat cones).
 */
export function createRealisticPineSprigGeometry(): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const addCurvedCard = (rollAngle: number, width: number, length: number, droop: number, liftY: number) => {
        const segX = 2;
        const segZ = 4;
        const baseVertex = positions.length / 3;
        const cosR = Math.cos(rollAngle);
        const sinR = Math.sin(rollAngle);

        for (let iz = 0; iz <= segZ; iz++) {
            const v = iz / segZ; // 0 = base near trunk, 1 = outer tip
            const z = v * length;
            // Natural arch: gently rises then droops toward outer needle tip
            const archY = Math.sin(v * Math.PI) * 0.045 - v * v * droop + liftY;

            for (let ix = 0; ix <= segX; ix++) {
                const u = ix / segX;
                const localX = (u - 0.5) * width;
                // Subtle V-cup across each frond for 3D fullness
                const cupY = -Math.abs(u - 0.5) * 0.05;

                const rx = localX * cosR - cupY * sinR;
                const ry = localX * sinR + cupY * cosR + archY;

                positions.push(rx, ry, z);

                // Soft outward/upward spherical-blended normal so foliage shades softly like real needles
                const nx = rx * 0.85;
                const ny = 0.72 + (1 - v) * 0.25;
                const nz = 0.25 + v * 0.45;
                const nLen = Math.hypot(nx, ny, nz) || 1;
                normals.push(nx / nLen, ny / nLen, nz / nLen);

                // Canvas texture has base at v=0 (bottom) and tip at v=1 (top)
                uvs.push(u, v);
            }
        }

        const stride = segX + 1;
        for (let iz = 0; iz < segZ; iz++) {
            for (let ix = 0; ix < segX; ix++) {
                const a = baseVertex + iz * stride + ix;
                const b = a + 1;
                const c = a + stride;
                const d = c + 1;
                indices.push(a, c, b, b, c, d);
            }
        }
    };

    // 3 intersecting arched needle planes for lush 3D volume from every camera angle
    addCurvedCard(0, 0.42, 0.54, 0.11, 0);
    addCurvedCard(0.78, 0.36, 0.5, 0.09, 0.015);
    addCurvedCard(-0.78, 0.36, 0.5, 0.09, 0.015);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
}
