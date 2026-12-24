import * as THREE from 'three';
import {
    MeshBasicNodeMaterial,
    MeshPhysicalNodeMaterial,
    MeshStandardNodeMaterial
} from 'three/webgpu';
import {
    abs,
    clamp,
    color,
    cos,
    dot,
    exp,
    float,
    floor,
    fract,
    frontFacing,
    length,
    max,
    mix,
    mx_fractal_noise_float,
    mx_noise_float,
    normalWorld,
    positionLocal,
    positionWorld,
    pow,
    select,
    sin,
    smoothstep,
    texture,
    time,
    uniform,
    uv,
    vec2,
    vec3
} from 'three/tsl';

/**
 * Procedural Cabin Wood (walls, floor, beams, coffee table) using TSL
 * Supports horizontal floorboard orientation and optional PBR textures with zero metallic glare.
 */
export function createCabinWoodMaterial(options?: {
    baseHex?: string;
    darkHex?: string;
    plankScale?: number;
    roughnessBase?: number;
    map?: THREE.Texture;
    bumpMap?: THREE.Texture;
    roughnessMap?: THREE.Texture;
    bumpScale?: number;
}): MeshStandardNodeMaterial {
    const baseHex = options?.baseHex ?? '#6b4226';
    const darkHex = options?.darkHex ?? '#3b2110';
    const plankScale = options?.plankScale ?? 6.0;
    const roughnessBase = options?.roughnessBase ?? 0.76;

    const mat = new MeshStandardNodeMaterial();
    mat.metalness = 0.0;

    if (options?.map) {
        mat.map = options.map;
        if (options.bumpMap) {
            mat.bumpMap = options.bumpMap;
            mat.bumpScale = options.bumpScale ?? 0.022;
        }
        if (options.roughnessMap) {
            mat.roughnessMap = options.roughnessMap;
            mat.roughness = 1.0;
        } else {
            mat.roughness = roughnessBase;
        }
        // Subtle world-space warm patina & corner variation via TSL
        const patina = mx_noise_float(positionWorld.mul(0.85)).mul(0.1).add(0.96);
        mat.color = new THREE.Color('#ffffff');
        mat.aoMapIntensity = 1.0;
        mat.emissiveNode = color('#140903').mul(patina.mul(0.12));
        return mat;
    }

    const p = positionWorld;
    // Stretched wood grain along X/Z with organic fractal perturbation
    const grainCoord = vec3(p.x.mul(1.8), p.y.mul(plankScale), p.z.mul(1.8));
    const n1 = mx_fractal_noise_float(grainCoord.mul(1.6));
    const ring = sin(p.y.mul(22.0).add(n1.mul(6.5)).add(p.x.mul(3.0))).mul(0.5).add(0.5);

    const plankEdge = smoothstep(0.0, 0.055, fract(p.y.mul(plankScale * 0.45)))
        .mul(smoothstep(0.0, 0.055, float(1.0).sub(fract(p.y.mul(plankScale * 0.45)))));

    const knotNoise = mx_noise_float(p.mul(2.4));
    const knot = smoothstep(0.55, 0.85, knotNoise);

    const woodColor = mix(color(darkHex), color(baseHex), ring.mul(0.75).add(0.25))
        .mul(mix(float(0.58), float(1.0), plankEdge))
        .mul(mix(float(1.0), float(0.68), knot));

    mat.colorNode = woodColor;
    mat.roughnessNode = clamp(float(roughnessBase).add(ring.mul(0.16)).sub(plankEdge.mul(0.06)), 0.45, 0.94);
    return mat;
}

/**
 * Procedural Fireplace Stone / Masonry using TSL + optional PBR stone relief textures
 */
export function createFireplaceStoneMaterial(options?: {
    map?: THREE.Texture;
    bumpMap?: THREE.Texture;
    roughnessMap?: THREE.Texture;
}): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    mat.metalness = 0.0;

    if (options?.map) {
        mat.map = options.map;
        if (options.bumpMap) {
            mat.bumpMap = options.bumpMap;
            mat.bumpScale = 0.032;
        }
        if (options.roughnessMap) {
            mat.roughnessMap = options.roughnessMap;
            mat.roughness = 1.0;
        } else {
            mat.roughness = 0.88;
        }
        return mat;
    }

    const p = positionWorld;
    const row = floor(p.y.mul(4.5));
    const offsetX = fract(row.mul(0.5)).mul(0.5);
    const brickU = fract(p.x.mul(2.2).add(offsetX).add(p.z.mul(2.2)));
    const brickV = fract(p.y.mul(4.5));

    const mortarX = smoothstep(0.0, 0.06, brickU).mul(smoothstep(0.0, 0.06, float(1.0).sub(brickU)));
    const mortarY = smoothstep(0.0, 0.08, brickV).mul(smoothstep(0.0, 0.08, float(1.0).sub(brickV)));
    const mortarMask = mortarX.mul(mortarY);

    const stoneNoise = mx_fractal_noise_float(p.mul(5.5)).mul(0.5).add(0.5);
    const stoneCol = mix(color('#4b4643'), color('#7b726a'), stoneNoise);
    const mortarCol = color('#2a2623');

    mat.colorNode = mix(mortarCol, stoneCol, mortarMask);
    mat.roughnessNode = mix(float(0.95), float(0.8).add(stoneNoise.mul(0.14)), mortarMask);
    return mat;
}

/**
 * Procedural Cozy Woven Christmas Rug using TSL
 */
export function createWovenRugMaterial(): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    const u = uv();

    // Festive woven plaid + warm cream border
    const borderX = smoothstep(0.05, 0.07, u.x).mul(smoothstep(0.05, 0.07, float(1.0).sub(u.x)));
    const borderY = smoothstep(0.05, 0.07, u.y).mul(smoothstep(0.05, 0.07, float(1.0).sub(u.y)));
    const inner = borderX.mul(borderY);

    const stripeX = smoothstep(0.42, 0.5, abs(fract(u.x.mul(7.0)).sub(0.5)));
    const stripeY = smoothstep(0.42, 0.5, abs(fract(u.y.mul(5.0)).sub(0.5)));
    const plaid = clamp(stripeX.add(stripeY), 0.0, 1.0);

    const weave = sin(u.x.mul(180.0)).mul(sin(u.y.mul(140.0))).mul(0.05).add(0.95);
    const innerCol = mix(color('#7c1d24'), color('#1f4d36'), plaid.mul(0.65));
    const goldLine = smoothstep(0.47, 0.5, abs(fract(u.x.mul(14.0)).sub(0.5)))
        .add(smoothstep(0.47, 0.5, abs(fract(u.y.mul(10.0)).sub(0.5))));
    const decoratedInner = mix(innerCol, color('#c99a45'), clamp(goldLine, 0.0, 1.0).mul(0.35));

    mat.colorNode = mix(color('#d8cbb8'), decoratedInner, inner).mul(weave);
    mat.roughnessNode = float(0.92);
    mat.metalness = 0.0;
    return mat;
}

/**
 * Cozy Velvet Sofa Fabric using TSL (subtle weave + grazing sheen)
 */
export function createVelvetFabricMaterial(baseHex = '#3a2d28'): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    const p = positionWorld;
    const micro = mx_noise_float(p.mul(36.0)).mul(0.08).add(0.96);
    const sheen = pow(float(1.0).sub(abs(dot(normalWorld, vec3(0, 0, 1)))), 2.5).mul(0.18);

    mat.colorNode = color(baseHex).mul(micro).add(color('#a08572').mul(sheen));
    mat.roughnessNode = float(0.86);
    mat.metalness = 0.0;
    return mat;
}

/**
 * Animated TSL Fireplace Flame Material (volumetric-feel multi-noise shader)
 */
export function createFireplaceFlameMaterial(): MeshBasicNodeMaterial {
    const mat = new MeshBasicNodeMaterial();
    const u = uv();
    const t = time.mul(2.4);

    // Tapered teardrop flame shape
    const centeredX = u.x.sub(0.5).mul(2.0);
    const y = u.y;
    const wobble = mx_noise_float(vec3(u.x.mul(3.5), y.mul(4.5).sub(t), t.mul(0.35))).mul(0.42);
    const widthProfile = float(1.0).sub(pow(y, 0.85)).mul(0.85);
    const dist = abs(centeredX.add(wobble.mul(y.add(0.18)))).div(max(widthProfile, 0.08));

    const detail = mx_fractal_noise_float(vec3(u.x.mul(5.0), y.mul(5.5).sub(t.mul(1.35)), t.mul(0.2)));
    const shape = smoothstep(1.0, 0.12, dist.add(detail.mul(0.35)));
    const baseFade = smoothstep(0.0, 0.14, y).mul(smoothstep(1.0, 0.55, y));
    const intensity = clamp(shape.mul(baseFade), 0.0, 1.0);

    // Blackbody-inspired color ramp: deep red -> bright orange -> hot yellow-white core
    const outerCol = mix(color('#cc2200'), color('#ff7b14'), smoothstep(0.1, 0.65, intensity));
    const finalCol = mix(outerCol, color('#fff4c2'), smoothstep(0.58, 0.96, intensity));

    mat.colorNode = finalCol.mul(2.1);
    mat.opacityNode = intensity.mul(0.92);
    mat.transparent = true;
    mat.depthWrite = false;
    mat.blending = THREE.AdditiveBlending;
    mat.side = THREE.DoubleSide;
    return mat;
}

/**
 * Animated TSL Fireplace Smoke Material
 */
export function createFireplaceSmokeMaterial(): MeshBasicNodeMaterial {
    const mat = new MeshBasicNodeMaterial();
    const u = uv();
    const t = time.mul(0.55);

    const drift = mx_fractal_noise_float(vec3(u.x.mul(3.0), u.y.mul(3.2).sub(t), t.mul(0.25))).mul(0.5).add(0.5);
    const radial = smoothstep(0.5, 0.1, abs(u.x.sub(0.5)));
    const vertical = smoothstep(0.0, 0.25, u.y).mul(smoothstep(1.0, 0.35, u.y));
    const alpha = clamp(drift.mul(radial).mul(vertical).mul(0.36), 0.0, 0.42);

    mat.colorNode = mix(color('#6b635e'), color('#b8b0a8'), u.y);
    mat.opacityNode = alpha;
    mat.transparent = true;
    mat.depthWrite = false;
    mat.side = THREE.DoubleSide;
    return mat;
}

/**
 * Glowing Ember Log Material using TSL
 */
export function createEmberLogMaterial(): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    const p = positionWorld;
    const t = time.mul(2.6);

    const cracks = mx_fractal_noise_float(p.mul(14.0));
    const pulse = sin(t.add(p.x.mul(6.0))).mul(0.25).add(0.75);
    const glowMask = smoothstep(0.25, 0.72, cracks).mul(pulse);

    mat.colorNode = color('#231712');
    mat.emissiveNode = mix(color('#a82000'), color('#ff9824'), glowMask).mul(glowMask).mul(2.2);
    mat.roughness = 0.94;
    mat.metalness = 0.0;
    return mat;
}

/**
 * Procedural 0h-24h Sky Dome with Sun/Moon glow & Twinkling Stars using TSL
 */
export interface SkyUniforms {
    topColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
    starOpacity: { value: number };
    sunDir: { value: THREE.Vector3 };
}

export function createSkyDomeMaterial(): { material: MeshBasicNodeMaterial; uniforms: SkyUniforms } {
    const topColor = uniform(new THREE.Color('#050a18'));
    const horizonColor = uniform(new THREE.Color('#132242'));
    const starOpacity = uniform(1.0);
    const sunDir = uniform(new THREE.Vector3(-0.8, 0.4, 0.1).normalize());

    const mat = new MeshBasicNodeMaterial();
    const dir = positionLocal.normalize();
    const h = clamp(dir.y.mul(0.85).add(0.18), 0.0, 1.0);

    const skyGrad = mix(horizonColor, topColor, pow(h, 0.65));

    // Sun / moon glow halo
    const sunDot = max(dot(dir, sunDir.normalize()), 0.0);
    const halo = pow(sunDot, 18.0).mul(0.45).add(pow(sunDot, 220.0).mul(1.2));
    const celestialCol = mix(color('#fff1d6'), color('#c7dcff'), starOpacity);

    // Procedural twinkling stars in upper hemisphere
    const starCell = floor(dir.mul(95.0));
    const starHash = fract(sin(dot(starCell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
    const twinkle = sin(time.mul(2.2).add(starHash.mul(40.0))).mul(0.35).add(0.65);
    const starMask = smoothstep(0.992, 0.999, starHash).mul(smoothstep(0.05, 0.35, dir.y)).mul(starOpacity).mul(twinkle);

    mat.colorNode = skyGrad.add(celestialCol.mul(halo)).add(color('#ffffff').mul(starMask.mul(1.8)));
    mat.side = THREE.BackSide;
    mat.depthWrite = false;

    return {
        material: mat,
        uniforms: { topColor, horizonColor, starOpacity, sunDir }
    };
}

/**
 * TSL Note Paper Material with realistic GPU vertex-shader paper physics
 * (smooth unfurling curl + pointer/tilt corner flex + subtle paper flutter)
 */
export interface PaperPhysicsUniforms {
    unfurl: { value: number };
    tilt: { value: THREE.Vector2 };
    flutterAmp: { value: number };
}

export function createNotePaperMaterial(map: THREE.Texture): {
    material: MeshStandardNodeMaterial;
    uniforms: PaperPhysicsUniforms;
} {
    const unfurl = uniform(0.0); // 0 = curled/tucked, 1 = flat & open
    const tilt = uniform(new THREE.Vector2(0, 0));
    const flutterAmp = uniform(1.0); // 1 when held in air, 0 when resting still on table

    const mat = new MeshStandardNodeMaterial();
    mat.side = THREE.DoubleSide;
    mat.roughness = 0.84;
    mat.metalness = 0.0;

    const u = uv();
    const pos = positionLocal;

    // Front shows the lined peppermint greeting note; back face is clean blank warm paper!
    const frontSample = texture(map, u);
    const backFiber = mx_noise_float(vec3(u.x.mul(45.0), u.y.mul(58.0), float(1.0))).mul(0.035).add(0.985);
    const backPaper = color('#f9f5ec').mul(backFiber);
    mat.colorNode = select(frontFacing, frontSample.rgb, backPaper);

    // Corner distance from center for natural paper flex
    const cx = u.x.sub(0.5);
    const cy = u.y.sub(0.5);
    const cornerWeight = cx.mul(cx).add(cy.mul(cy)).mul(4.0);

    // Subtle organic hand-held flutter (disabled when resting on the table)
    const flutter = sin(time.mul(2.1).add(u.x.mul(5.0)).add(u.y.mul(3.5)))
        .mul(0.0045)
        .mul(cornerWeight)
        .mul(flutterAmp);

    // Unfurl bend when sliding out of the greeting card
    const curlAmount = float(1.0).sub(unfurl);
    const unfurlBend = sin(u.y.mul(Math.PI)).mul(0.065).mul(curlAmount)
        .add(pow(abs(cx), 2.0).mul(0.08).mul(curlAmount));

    // Reactive bend from pointer/device tilt
    const tiltBend = cx.mul(tilt.x).add(cy.mul(tilt.y)).mul(cornerWeight).mul(0.032).mul(flutterAmp);

    mat.positionNode = vec3(
        pos.x,
        pos.y,
        pos.z.add(flutter).add(unfurlBend).add(tiltBend)
    );

    return {
        material: mat,
        uniforms: { unfurl, tilt, flutterAmp }
    };
}

/**
 * TSL Crystal Snow Globe Glass Dome (physical transmission + frosty fresnel rim)
 */
export function createCrystalGlobeMaterial(): MeshPhysicalNodeMaterial {
    const mat = new MeshPhysicalNodeMaterial();
    mat.color = new THREE.Color('#eef7ff');
    mat.roughness = 0.04;
    mat.metalness = 0.0;
    mat.transmission = 0.92;
    mat.ior = 1.48;
    mat.thickness = 0.18;
    mat.transparent = true;
    mat.opacity = 0.34;
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.05;
    mat.depthWrite = false;

    // Subtle icy rim shimmer using TSL
    const fresnel = pow(float(1.0).sub(abs(dot(normalWorld, vec3(0, 0, 1)))), 3.0);
    const sparkle = exp(float(-8.0).mul(length(vec2(sin(positionLocal.x.mul(18.0).add(time)), cos(positionLocal.y.mul(18.0)))))).mul(0.18);
    mat.emissiveNode = color('#bfe4ff').mul(fresnel.mul(0.32).add(sparkle));

    return mat;
}

/**
 * Metallic Gold Foil Material using TSL (for greeting card trim & ribbons)
 */
export function createGoldFoilMaterial(): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    const shimmer = mx_noise_float(positionLocal.mul(24.0)).mul(0.12).add(0.92);
    mat.colorNode = color('#e8c15a').mul(shimmer);
    mat.metalness = 0.88;
    mat.roughnessNode = float(0.2).add(shimmer.mul(0.06));
    return mat;
}

/**
 * Satin Christmas Wrapping Paper Material using TSL (subtle diagonal festive sheen & micro-grain)
 */
export function createWrappingPaperMaterial(baseHex: string): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    const p = positionLocal;
    const diag = sin(p.x.add(p.y).add(p.z).mul(55.0)).mul(0.5).add(0.5);
    const sparkle = mx_noise_float(p.mul(42.0)).mul(0.08).add(0.96);

    mat.colorNode = color(baseHex).mul(sparkle).mul(mix(float(0.94), float(1.06), diag));
    mat.roughnessNode = mix(float(0.32), float(0.54), diag);
    mat.metalness = 0.14;
    return mat;
}

/**
 * Draped Cozy Curtain Fabric Material using TSL with GPU cloth physics
 * (pinned at top rod, inertia lag & spring sway while sliding open/closed, dynamic pleat depth)
 */
export interface CurtainPhysicsUniforms {
    dragVel: { value: number };
    swing: { value: number };
    pleatDepth: { value: number };
}

export function createCurtainFabricMaterial(baseHex = '#6e1d24'): {
    material: MeshStandardNodeMaterial;
    uniforms: CurtainPhysicsUniforms;
} {
    const dragVel = uniform(0.0); // horizontal pull inertia when opening/closing
    const swing = uniform(0.0); // spring pendulum sway perpendicular to window
    const pleatDepth = uniform(1.0); // deeper pleats when gathered, softer when stretched closed

    const mat = new MeshStandardNodeMaterial();
    const u = uv();
    const pos = positionLocal;

    // Top edge (u.y = 1) is pinned to the brass curtain rod; bottom (u.y = 0) hangs freely
    const hang = pow(float(1.0).sub(u.y), 1.45);

    // Dynamic velvet accordion pleats + subtle warm cabin draft ripples
    const pleatWave = sin(u.x.mul(28.0));
    const draftRipple = sin(time.mul(1.35).add(u.x.mul(7.0)).add(u.y.mul(4.5)))
        .mul(0.008)
        .mul(hang);

    // Cloth inertia lag along curtain slide axis (local X) and outward billow (local Z)
    const inertiaLagX = dragVel.mul(hang).mul(0.24);
    const billowZ = pleatWave.mul(0.042).mul(pleatDepth).mul(float(0.55).add(hang.mul(0.45)))
        .add(swing.mul(hang).mul(0.095))
        .add(abs(dragVel).mul(hang).mul(0.06))
        .add(draftRipple);

    mat.positionNode = vec3(
        pos.x.sub(inertiaLagX),
        pos.y,
        pos.z.add(billowZ)
    );

    const pleatShade = pleatWave.mul(0.14).add(0.92);
    const micro = mx_noise_float(positionWorld.mul(32.0)).mul(0.06).add(0.97);
    mat.colorNode = color(baseHex).mul(pleatShade).mul(micro);
    mat.roughnessNode = float(0.88);
    mat.metalness = 0.0;
    mat.side = THREE.DoubleSide;

    return {
        material: mat,
        uniforms: { dragVel, swing, pleatDepth }
    };
}

/**
 * Realistic Spruce Pine Needle Foliage Material using TSL + procedural needle alpha texture
 * (rich organic depth, waxy pine needle specular sheen, soft subtle breathing sway)
 */
export function createPineNeedleMaterial(branchTexture: THREE.Texture): MeshStandardNodeMaterial {
    const mat = new MeshStandardNodeMaterial();
    mat.map = branchTexture;
    mat.alphaTest = 0.34;
    mat.side = THREE.DoubleSide;
    mat.metalness = 0.04;

    // Subtle per-world-position organic foliage variation (darker inside canopy, slightly richer outer tips)
    const worldVar = mx_noise_float(positionWorld.mul(3.4)).mul(0.14).add(0.96);
    mat.roughnessNode = clamp(float(0.62).sub(worldVar.mul(0.1)), 0.42, 0.82);

    return mat;
}

