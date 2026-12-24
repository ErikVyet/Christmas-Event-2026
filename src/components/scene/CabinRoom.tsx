import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { QUALITY_CONFIGS, ROOM } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { createCabinLogTextures, createHardwoodFloorTextures } from '../../utils/cabinTextures';
import { createPineBranchTexture } from '../../utils/pineBranchTexture';
import { createSnowflakeTexture } from '../../utils/snowflakeTexture';
import {
    createPlumpPillowGeometry,
    createRealisticPineSprigGeometry,
    createRoundedBox,
    createTurnedTableLegGeometry
} from '../../utils/proceduralGeometries';
import { computeTimeLighting } from '../../utils/timeLighting';
import {
    createCabinWoodMaterial,
    createCurtainFabricMaterial,
    createGoldFoilMaterial,
    createPineNeedleMaterial,
    createSkyDomeMaterial,
    createVelvetFabricMaterial,
    createWovenRugMaterial
} from '../../utils/tslShaders';

const MAX_OUTDOOR_SNOW = 860;

function OutdoorSnow({ maxCount, intensity }: { maxCount: number; intensity: number }) {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);
    const flakeTex = useMemo(() => createSnowflakeTexture(), []);

    useEffect(() => () => flakeTex.dispose(), [flakeTex]);

    const seeds = useMemo(() => {
        const arr = new Float32Array(MAX_OUTDOOR_SNOW * 4);
        let s = 12242026;
        const rand = () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
        };
        for (let i = 0; i < MAX_OUTDOOR_SNOW; i++) {
            const nearBias = Math.pow(rand(), 1.35);
            arr[i * 4 + 0] = -4.15 - nearBias * 6.4;
            arr[i * 4 + 1] = rand() * 4.8;
            arr[i * 4 + 2] = -3.9 + rand() * 7.6;
            arr[i * 4 + 3] = 0.22 + rand() * 0.34;
        }
        return arr;
    }, []);

    const cappedMax = Math.min(MAX_OUTDOOR_SNOW, maxCount);
    const activeCount = Math.round((Math.max(0, Math.min(100, intensity)) / 100) * cappedMax);

    useFrame(({ clock }) => {
        const mesh = meshRef.current;
        if (!mesh) return;
        mesh.count = activeCount;
        if (activeCount <= 0) return;

        const t = clock.getElapsedTime();
        const windBoost = 0.5 + (intensity / 100) * 0.75;

        for (let i = 0; i < activeCount; i++) {
            const bx = seeds[i * 4 + 0];
            const by = seeds[i * 4 + 1];
            const bz = seeds[i * 4 + 2];
            const speed = seeds[i * 4 + 3] * (0.65 + (intensity / 100) * 0.45);

            const y = ((by - t * speed) % 4.8 + 4.8) % 4.8 - 0.2;
            const x = bx + Math.sin(t * 0.65 + i) * 0.12 * windBoost;
            const z = bz + Math.cos(t * 0.52 + i * 1.3) * 0.22 * windBoost;

            dummy.position.set(x, y, z);
            const spinDir = i % 2 === 0 ? 1 : -1;
            dummy.rotation.set(
                Math.sin(t * 0.9 + i) * 0.35,
                Math.PI / 2 + Math.cos(t * 0.7 + i * 0.7) * 0.4,
                t * (0.45 + (i % 5) * 0.12) * spinDir + i
            );
            dummy.scale.setScalar(0.085 + (i % 4) * 0.028);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    });

    return (
        <instancedMesh
            ref={meshRef}
            args={[undefined, undefined, MAX_OUTDOOR_SNOW]}
            visible={activeCount > 0}
            frustumCulled={false}
            dispose={null}
        >
            <planeGeometry args={[1, 1]} />
            {/* Matte icy snowflake crystal kept below bloom threshold (no glare) */}
            <meshStandardMaterial
                map={flakeTex}
                alphaTest={0.25}
                transparent
                opacity={0.94}
                roughness={0.85}
                metalness={0.0}
                side={THREE.DoubleSide}
                depthWrite={false}
            />
        </instancedMesh>
    );
}

/**
 * Realistic Outdoor Snow-Dusted Pine Forest (dense lush tiered boughs + tapered trunks)
 */
function OutdoorPineForest() {
    const boughsRef = useRef<THREE.InstancedMesh>(null);
    const sprigGeo = useMemo(() => createRealisticPineSprigGeometry(), []);
    const snowPineTex = useMemo(() => createPineBranchTexture({ snowDusted: true }), []);
    const pineMat = useMemo(() => createPineNeedleMaterial(snowPineTex), [snowPineTex]);

    const trees = useMemo(
        () => [
            { pos: [-7.0, -0.15, -2.5] as [number, number, number], scale: 1.25 },
            { pos: [-8.5, -0.15, -0.35] as [number, number, number], scale: 1.45 },
            { pos: [-6.8, -0.15, 1.75] as [number, number, number], scale: 1.15 },
            { pos: [-10.2, -0.15, -1.9] as [number, number, number], scale: 1.7 },
            { pos: [-9.6, -0.15, 1.2] as [number, number, number], scale: 1.38 },
            { pos: [-7.9, -0.15, -4.0] as [number, number, number], scale: 1.28 }
        ],
        []
    );

    const tiers = 20;
    const boughsPerTree = 240;
    const totalBoughs = trees.length * boughsPerTree;

    useEffect(() => {
        const mesh = boughsRef.current;
        if (!mesh) return;
        let s = 332412;
        const rand = () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
        };
        const dummy = new THREE.Object3D();
        const col = new THREE.Color();

        trees.forEach((tree, treeIdx) => {
            const startIdx = treeIdx * boughsPerTree;
            const endIdx = startIdx + boughsPerTree;
            let idx = startIdx;

            const [tx, ty, tz] = tree.pos;
            const sc = tree.scale;
            const treeH = 3.55 * sc;
            const maxR = 1.18 * sc;

            // 20 closely-overlapping radial whorls rooted right at the slender trunk (no center gaps!)
            const crownReserve = 24;
            const tierLimit = endIdx - crownReserve;
            const tierWeights: number[] = [];
            let weightSum = 0;
            for (let tier = 0; tier < tiers; tier++) {
                const t = tier / (tiers - 1);
                // Keep upper tiers lush as well so the top half is completely full
                const w = 1 - t * 0.38;
                tierWeights.push(w);
                weightSum += w;
            }

            const whorlBudget = tierLimit - startIdx;
            for (let tier = 0; tier < tiers && idx < tierLimit; tier++) {
                const t = tier / (tiers - 1);
                const y = ty + (0.42 + t * (treeH - 0.62));
                const tierR = (1 - Math.pow(t, 0.92)) * maxR + 0.22 * sc;
                const inTier = Math.max(8, Math.round((tierWeights[tier] / weightSum) * whorlBudget));

                for (let j = 0; j < inTier && idx < tierLimit; j++) {
                    const ang = (j / inTier) * Math.PI * 2 + tier * 0.61 + (rand() - 0.5) * 0.26;
                    // Root boughs directly at the trunk (zero hollow gap around the stem!)
                    dummy.position.set(
                        tx + Math.sin(ang) * 0.02 * sc,
                        y + (rand() - 0.5) * 0.07 * sc,
                        tz + Math.cos(ang) * 0.02 * sc
                    );
                    dummy.rotation.set(
                        THREE.MathUtils.lerp(0.22, -0.36, t) + (rand() - 0.5) * 0.16,
                        ang,
                        (rand() - 0.5) * 0.32,
                        'YXZ'
                    );

                    const reach = Math.max(0.48 * sc, (tierR / 0.5) * (0.94 + rand() * 0.16));
                    dummy.scale.set(reach * 1.32, reach * 1.12, reach);
                    dummy.updateMatrix();
                    mesh.setMatrixAt(idx, dummy.matrix);

                    const frost = 0.84 + rand() * 0.24;
                    col.setRGB(frost * 0.94, frost, frost * 1.04);
                    mesh.setColorAt(idx, col);
                    idx++;
                }
            }

            // Dense pointed evergreen crown covering the top tip of the trunk completely
            while (idx < endIdx) {
                const k = idx - tierLimit;
                const f = k / crownReserve;
                const ang = k * 2.39996;
                const up = f * 0.42 * sc;
                dummy.position.set(
                    tx + Math.sin(ang) * 0.015 * sc,
                    ty + treeH - 0.54 * sc + up,
                    tz + Math.cos(ang) * 0.015 * sc
                );
                dummy.rotation.set(
                    THREE.MathUtils.lerp(-0.52, -Math.PI * 0.44, f) + (rand() - 0.5) * 0.12,
                    ang,
                    0,
                    'YXZ'
                );
                const crownS = THREE.MathUtils.lerp(0.75, 0.34, f) * sc;
                dummy.scale.set(crownS * 1.25, crownS, crownS * 1.1);
                dummy.updateMatrix();
                mesh.setMatrixAt(idx, dummy.matrix);
                col.setRGB(0.95, 1.0, 1.05);
                mesh.setColorAt(idx, col);
                idx++;
            }
        });

        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }, [trees, totalBoughs]);

    useEffect(() => {
        return () => {
            sprigGeo.dispose();
            snowPineTex.dispose();
            pineMat.dispose();
        };
    }, [sprigGeo, snowPineTex, pineMat]);

    return (
        <group>
            {trees.map((tree, idx) => (
                <mesh key={idx} position={[tree.pos[0], tree.pos[1] + 1.3 * tree.scale, tree.pos[2]]}>
                    {/* Natural slender cylindrical tree trunk (no cone geometry!) */}
                    <cylinderGeometry args={[0.016 * tree.scale, 0.085 * tree.scale, 2.6 * tree.scale, 12]} />
                    <meshStandardMaterial color="#3b2517" roughness={0.95} />
                </mesh>
            ))}
            <instancedMesh
                ref={boughsRef}
                args={[sprigGeo, pineMat, totalBoughs]}
                frustumCulled={false}
                dispose={null}
            />
        </group>
    );
}

/**
 * Interactive Draped Pleated Curtain Panel with TSL cloth physics & damped spring dynamics.
 * Mounted cleanly in front of the window sill (x = 0.31) so zero clipping ever occurs.
 */
function DrapedCurtain({
    side,
    closed,
    onToggle
}: {
    side: 'left' | 'right';
    closed: boolean;
    onToggle: () => void;
}) {
    const meshRef = useRef<THREE.Mesh>(null);
    const { material, uniforms } = useMemo(() => createCurtainFabricMaterial('#6d1a22'), []);

    // Subdivided cloth mesh for smooth TSL physics bending, pleats & trailing inertia
    const geom = useMemo(() => new THREE.PlaneGeometry(0.68, 2.38, 28, 24), []);

    // Spring-damper physics state for realistic sliding momentum & trailing cloth swing
    const openZ = side === 'left' ? -1.55 : 1.35;
    const closedZ = side === 'left' ? -0.84 : 0.64;
    const posZ = useRef(openZ);
    const velZ = useRef(0);
    const scaleX = useRef(0.72);
    const swingAngle = useRef(0);
    const swingVel = useRef(0);

    useEffect(() => {
        return () => {
            geom.dispose();
            material.dispose();
        };
    }, [geom, material]);

    useFrame((_, delta) => {
        const dt = Math.min(delta, 0.05);
        if (!meshRef.current) return;

        const targetZ = closed ? closedZ : openZ;
        const targetScaleX = closed ? 2.26 : 0.72;
        const targetPleat = closed ? 0.62 : 1.28;

        // Damped spring motion along the brass rod
        const springK = 28;
        const damping = 7.4;
        const accel = (targetZ - posZ.current) * springK - velZ.current * damping;
        velZ.current += accel * dt;
        posZ.current += velZ.current * dt;
        scaleX.current = THREE.MathUtils.lerp(scaleX.current, targetScaleX, dt * 6.5);

        // Coupled pendulum swing excited by sliding acceleration
        const swingAccel = -swingAngle.current * 18 - swingVel.current * 3.4 - accel * 0.085;
        swingVel.current += swingAccel * dt;
        swingAngle.current += swingVel.current * dt;

        meshRef.current.position.z = posZ.current;
        meshRef.current.scale.x = scaleX.current;

        // Feed live physics state into TSL vertex shader (rotated +90° around Y, local +X maps to -Z)
        uniforms.dragVel.value = THREE.MathUtils.clamp(-velZ.current * 0.55, -1.2, 1.2);
        uniforms.swing.value = THREE.MathUtils.clamp(swingAngle.current, -1.0, 1.0);
        uniforms.pleatDepth.value = THREE.MathUtils.lerp(uniforms.pleatDepth.value, targetPleat, dt * 6);
    });

    return (
        <mesh
            ref={meshRef}
            position={[0.31, 1.82, openZ]}
            scale={[0.72, 1, 1]}
            rotation={[0, Math.PI / 2, 0]}
            geometry={geom}
            material={material}
            castShadow
            receiveShadow
            onClick={(e) => {
                e.stopPropagation();
                onToggle();
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
                document.body.style.cursor = 'auto';
            }}
        />
    );
}

export function CabinRoom() {
    const { timeOfDay, quality, outdoorSnowIntensity, curtainsClosed, toggleCurtains, activeFocus } = useScene();
    const qConfig = QUALITY_CONFIGS[quality];

    const floorTextures = useMemo(() => createHardwoodFloorTextures(3.4, 3.4), []);
    const logTextures = useMemo(() => createCabinLogTextures(2.6, 2.2), []);
    const tableTextures = useMemo(() => createCabinLogTextures(1.8, 1.8), []);

    const wallWoodMat = useMemo(
        () =>
            createCabinWoodMaterial({
                map: logTextures.map,
                bumpMap: logTextures.bumpMap,
                roughnessMap: logTextures.roughnessMap,
                bumpScale: 0.028
            }),
        [logTextures]
    );
    const floorWoodMat = useMemo(
        () =>
            createCabinWoodMaterial({
                map: floorTextures.map,
                bumpMap: floorTextures.bumpMap,
                roughnessMap: floorTextures.roughnessMap,
                bumpScale: 0.024
            }),
        [floorTextures]
    );
    const tableWoodMat = useMemo(
        () =>
            createCabinWoodMaterial({
                map: tableTextures.map,
                bumpMap: tableTextures.bumpMap,
                roughnessBase: 0.42,
                bumpScale: 0.012
            }),
        [tableTextures]
    );
    const rugMat = useMemo(() => createWovenRugMaterial(), []);
    const sofaMat = useMemo(() => createVelvetFabricMaterial('#3f2e27'), []);
    const pillowRedMat = useMemo(() => createVelvetFabricMaterial('#8f1d24'), []);
    const pillowCreamMat = useMemo(() => createVelvetFabricMaterial('#cbbba3'), []);
    const brassMat = useMemo(() => createGoldFoilMaterial(), []);
    const { material: skyMat, uniforms: skyUniforms } = useMemo(() => createSkyDomeMaterial(), []);

    // Sculpted non-blocky geometries
    const sofaBaseGeo = useMemo(() => createRoundedBox(2.54, 0.28, 0.96, 4, 0.06), []);
    const sofaCushionGeo = useMemo(() => createRoundedBox(0.73, 0.17, 0.78, 5, 0.065), []);
    const sofaBackGeo = useMemo(() => createRoundedBox(0.74, 0.56, 0.22, 5, 0.08), []);
    const sofaArmGeo = useMemo(() => createRoundedBox(0.24, 0.56, 0.96, 5, 0.085), []);
    const pillowGeo = useMemo(() => createPlumpPillowGeometry(0.42, 0.38, 0.16), []);
    const tableLegGeo = useMemo(() => createTurnedTableLegGeometry(ROOM.tableHeight - 0.06), []);
    const rugGeo = useMemo(() => createRoundedBox(3.4, 0.022, 2.3, 3, 0.01), []);

    useEffect(() => {
        const lighting = computeTimeLighting(timeOfDay);
        skyUniforms.topColor.value.copy(lighting.skyTopColor);
        skyUniforms.horizonColor.value.copy(lighting.skyHorizonColor);
        skyUniforms.starOpacity.value = lighting.starOpacity;
        skyUniforms.sunDir.value.set(...lighting.sunPosition).normalize();
    }, [timeOfDay, skyUniforms]);

    useEffect(() => {
        return () => {
            floorTextures.dispose();
            logTextures.dispose();
            tableTextures.dispose();
            wallWoodMat.dispose();
            floorWoodMat.dispose();
            tableWoodMat.dispose();
            rugMat.dispose();
            sofaMat.dispose();
            pillowRedMat.dispose();
            pillowCreamMat.dispose();
            brassMat.dispose();
            skyMat.dispose();
            sofaBaseGeo.dispose();
            sofaCushionGeo.dispose();
            sofaBackGeo.dispose();
            sofaArmGeo.dispose();
            pillowGeo.dispose();
            tableLegGeo.dispose();
            rugGeo.dispose();
        };
    }, [
        floorTextures, logTextures, tableTextures,
        wallWoodMat, floorWoodMat, tableWoodMat, rugMat, sofaMat, pillowRedMat,
        pillowCreamMat, brassMat, skyMat, sofaBaseGeo, sofaCushionGeo,
        sofaBackGeo, sofaArmGeo, pillowGeo, tableLegGeo, rugGeo
    ]);

    // Horizontal log-cabin wall ribs for authentic cabin depth
    const logRows = useMemo(() => {
        const rows: number[] = [];
        for (let y = 0.28; y < ROOM.height - 0.2; y += 0.34) {
            rows.push(y);
        }
        return rows;
    }, []);

    const w = ROOM.width;
    const h = ROOM.height;
    const d = ROOM.depth;
    const halfW = w / 2;
    const halfD = d / 2;

    return (
        <group>
            {/* Procedural TSL 0h-24h Sky Dome */}
            <mesh material={skyMat} scale={[45, 45, 45]}>
                <sphereGeometry args={[1, 24, 16]} />
            </mesh>

            {/* Outdoor Snow Ground, Realistic Snow-Dusted Pine Forest & Adjustable Snowfall */}
            <group>
                <mesh position={[-11, -0.15, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                    <planeGeometry args={[18, 22]} />
                    <meshStandardMaterial color="#dce8f5" roughness={0.92} />
                </mesh>

                <OutdoorPineForest />
                <OutdoorSnow maxCount={qConfig.outdoorSnowCount} intensity={outdoorSnowIntensity} />
            </group>

            {/* Cabin Floor */}
            <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floorWoodMat} receiveShadow>
                <planeGeometry args={[w, d]} />
            </mesh>

            {/* Cabin Ceiling & Smooth Rounded Timber Beams */}
            <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} material={wallWoodMat}>
                <planeGeometry args={[w, d]} />
            </mesh>
            {[-2.2, 0, 2.2].map((z, idx) => (
                <mesh key={idx} position={[0, h - 0.14, z]} rotation={[0, 0, Math.PI / 2]} material={tableWoodMat} castShadow receiveShadow>
                    <cylinderGeometry args={[0.13, 0.13, w, 24]} />
                </mesh>
            ))}

            {/* Back Wall + Smooth High-Detail Cabin Logs + Baseboard */}
            <mesh position={[0, h / 2, -halfD]} material={wallWoodMat} receiveShadow castShadow>
                <boxGeometry args={[w, h, 0.22]} />
            </mesh>
            {logRows.map((y, idx) => (
                <mesh key={`back-log-${idx}`} position={[0, y, -halfD + 0.11]} rotation={[0, 0, Math.PI / 2]} material={wallWoodMat} receiveShadow>
                    <cylinderGeometry args={[0.165, 0.165, w, 24, 1, false, 0, Math.PI]} />
                </mesh>
            ))}
            <mesh position={[0, 0.08, -halfD + 0.16]} material={tableWoodMat} receiveShadow>
                <boxGeometry args={[w, 0.16, 0.08]} />
            </mesh>

            {/* Front Wall (behind Sofa) */}
            <mesh position={[0, h / 2, halfD]} material={wallWoodMat} receiveShadow>
                <boxGeometry args={[w, h, 0.22]} />
            </mesh>

            {/* Right Wall + Smooth High-Detail Cabin Logs + Baseboard */}
            <mesh position={[halfW, h / 2, 0]} material={wallWoodMat} receiveShadow castShadow>
                <boxGeometry args={[0.22, h, d]} />
            </mesh>
            {logRows.map((y, idx) => (
                <mesh key={`right-log-${idx}`} position={[halfW - 0.11, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={wallWoodMat} receiveShadow>
                    <cylinderGeometry args={[0.165, 0.165, d, 24]} />
                </mesh>
            ))}
            <mesh position={[halfW - 0.16, 0.08, 0]} material={tableWoodMat} receiveShadow>
                <boxGeometry args={[0.08, 0.16, d]} />
            </mesh>

            {/* Left Wall with Real Window Cutout + Curtains */}
            <group position={[-halfW, 0, 0]}>
                <mesh position={[0, 0.475, 0]} material={wallWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.24, 0.95, d]} />
                </mesh>
                <mesh position={[0, 2.85 + (h - 2.85) / 2, 0]} material={wallWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.24, h - 2.85, d]} />
                </mesh>
                <mesh position={[0, 1.9, -2.55]} material={wallWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.24, 1.9, 2.1]} />
                </mesh>
                <mesh position={[0, 1.9, 2.45]} material={wallWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.24, 1.9, 2.3]} />
                </mesh>

                {/* Recessed Window Sill & Trim (stays cleanly behind curtains at x <= 0.20, zero clipping!) */}
                <mesh position={[0.04, 0.97, -0.1]} material={tableWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.32, 0.08, 3.04]} />
                </mesh>
                <mesh position={[0.04, 2.82, -0.1]} material={tableWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.28, 0.09, 3.0]} />
                </mesh>
                <mesh position={[0.04, 1.9, -1.52]} material={tableWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.28, 1.9, 0.1]} />
                </mesh>
                <mesh position={[0.04, 1.9, 1.32]} material={tableWoodMat} castShadow receiveShadow>
                    <boxGeometry args={[0.28, 1.9, 0.1]} />
                </mesh>
                {/* Mullions casting crisp window shadows */}
                <mesh position={[0, 1.9, -0.1]} material={tableWoodMat} castShadow>
                    <boxGeometry args={[0.09, 1.85, 0.07]} />
                </mesh>
                <mesh position={[0, 1.9, -0.82]} material={tableWoodMat} castShadow>
                    <boxGeometry args={[0.07, 1.85, 0.05]} />
                </mesh>
                <mesh position={[0, 1.9, 0.62]} material={tableWoodMat} castShadow>
                    <boxGeometry args={[0.07, 1.85, 0.05]} />
                </mesh>
                <mesh position={[0, 1.9, -0.1]} material={tableWoodMat} castShadow>
                    <boxGeometry args={[0.07, 0.06, 2.84]} />
                </mesh>

                {/* Brass Curtain Rod + Wall Brackets + Finials projected cleanly past the window sill (x = 0.31) */}
                <mesh position={[0.31, 3.02, -0.1]} rotation={[Math.PI / 2, 0, 0]} material={brassMat} castShadow>
                    <cylinderGeometry args={[0.018, 0.018, 3.54, 14]} />
                </mesh>
                {[-1.65, 1.45].map((bz, idx) => (
                    <mesh key={idx} position={[0.21, 3.02, bz]} rotation={[0, 0, Math.PI / 2]} material={brassMat}>
                        <cylinderGeometry args={[0.012, 0.016, 0.22, 10]} />
                    </mesh>
                ))}
                <mesh position={[0.31, 3.02, -1.9]} material={brassMat}>
                    <sphereGeometry args={[0.042, 14, 14]} />
                </mesh>
                <mesh position={[0.31, 3.02, 1.7]} material={brassMat}>
                    <sphereGeometry args={[0.042, 14, 14]} />
                </mesh>

                {/* Interactive Draped Velvet Curtains with TSL Cloth Physics */}
                <DrapedCurtain
                    side="left"
                    closed={curtainsClosed}
                    onToggle={() => {
                        if (!activeFocus) toggleCurtains();
                    }}
                />
                <DrapedCurtain
                    side="right"
                    closed={curtainsClosed}
                    onToggle={() => {
                        if (!activeFocus) toggleCurtains();
                    }}
                />

                {/* Clickable Frosted Window Glass */}
                <mesh
                    position={[0, 1.9, -0.1]}
                    rotation={[0, Math.PI / 2, 0]}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!activeFocus) toggleCurtains();
                    }}
                    onPointerOver={(e) => {
                        e.stopPropagation();
                        if (!activeFocus) document.body.style.cursor = 'pointer';
                    }}
                    onPointerOut={() => {
                        document.body.style.cursor = 'auto';
                    }}
                >
                    <planeGeometry args={[2.8, 1.82]} />
                    <meshPhysicalMaterial
                        color="#d7ecff"
                        transparent
                        opacity={0.11}
                        roughness={0.06}
                        metalness={0.05}
                        depthWrite={false}
                    />
                </mesh>
            </group>

            {/* Softly Rounded Woven Christmas Rug under Elliptical Table */}
            <mesh position={[ROOM.tablePos[0], 0.011, ROOM.tablePos[2]]} geometry={rugGeo} material={rugMat} receiveShadow />

            {/* Sculpted Elliptical Coffee Table with Turned Legs & Hot Cocoa Mug */}
            <group position={ROOM.tablePos}>
                {/* Smooth Oval Tabletop */}
                <mesh
                    position={[0, ROOM.tableHeight - 0.03, 0]}
                    scale={[1.0, 1.0, 0.62]}
                    material={tableWoodMat}
                    castShadow
                    receiveShadow
                >
                    <cylinderGeometry args={[0.92, 0.9, 0.055, 56]} />
                </mesh>
                {/* Rounded Bullnose Edge Lip */}
                <mesh
                    position={[0, ROOM.tableHeight - 0.03, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    scale={[1.0, 0.62, 1.0]}
                    material={tableWoodMat}
                    castShadow
                >
                    <torusGeometry args={[0.91, 0.028, 14, 56]} />
                </mesh>
                {/* Under-apron */}
                <mesh
                    position={[0, ROOM.tableHeight - 0.072, 0]}
                    scale={[1.0, 1.0, 0.62]}
                    material={wallWoodMat}
                    castShadow
                >
                    <cylinderGeometry args={[0.8, 0.78, 0.04, 40]} />
                </mesh>
                {/* 4 Lathe-Turned Legs */}
                {[
                    [-0.55, -0.31],
                    [0.55, -0.31],
                    [-0.55, 0.31],
                    [0.55, 0.31]
                ].map(([lx, lz], idx) => (
                    <mesh
                        key={idx}
                        position={[lx, 0, lz]}
                        geometry={tableLegGeo}
                        material={tableWoodMat}
                        castShadow
                        receiveShadow
                    />
                ))}

                {/* Cozy Ceramic Mug of Hot Cocoa on Wooden Coaster */}
                <group position={[-0.62, ROOM.tableHeight, -0.18]}>
                    <mesh position={[0, 0.005, 0]} material={wallWoodMat} receiveShadow>
                        <cylinderGeometry args={[0.058, 0.058, 0.01, 20]} />
                    </mesh>
                    <mesh position={[0, 0.055, 0]} castShadow>
                        <cylinderGeometry args={[0.042, 0.038, 0.095, 22]} />
                        <meshStandardMaterial color="#b91c1c" roughness={0.22} metalness={0.08} />
                    </mesh>
                    <mesh position={[0.044, 0.055, 0]} rotation={[0, 0, Math.PI / 2]}>
                        <torusGeometry args={[0.024, 0.007, 10, 18, Math.PI]} />
                        <meshStandardMaterial color="#b91c1c" roughness={0.22} metalness={0.08} />
                    </mesh>
                    {/* Hot cocoa surface + mini marshmallows */}
                    <mesh position={[0, 0.096, 0]}>
                        <cylinderGeometry args={[0.037, 0.037, 0.004, 18]} />
                        <meshStandardMaterial color="#3e1e10" roughness={0.25} />
                    </mesh>
                    {[
                        [-0.01, 0.008],
                        [0.012, -0.006],
                        [0.002, 0.014]
                    ].map(([mx, mz], i) => (
                        <mesh key={i} position={[mx, 0.102, mz]}>
                            <cylinderGeometry args={[0.007, 0.007, 0.009, 10]} />
                            <meshStandardMaterial color="#fffbeb" roughness={0.85} />
                        </mesh>
                    ))}
                </group>
            </group>

            {/* Plush Rounded Velvet Sofa with Pinched Throw Pillows */}
            <group position={ROOM.sofaPos}>
                <mesh position={[0, 0.24, 0]} geometry={sofaBaseGeo} material={sofaMat} castShadow receiveShadow />

                {/* 3 Rounded Seat Cushions */}
                {[-0.75, 0, 0.75].map((cx, idx) => (
                    <mesh key={idx} position={[cx, 0.44, -0.04]} geometry={sofaCushionGeo} material={sofaMat} castShadow receiveShadow />
                ))}

                {/* 3 Plush Rounded Back Cushions */}
                {[-0.75, 0, 0.75].map((cx, idx) => (
                    <mesh
                        key={idx}
                        position={[cx, 0.76, 0.34]}
                        rotation={[-0.14, 0, 0]}
                        geometry={sofaBackGeo}
                        material={sofaMat}
                        castShadow
                        receiveShadow
                    />
                ))}

                {/* Rounded Padded Armrests */}
                <mesh position={[-1.2, 0.52, 0]} geometry={sofaArmGeo} material={sofaMat} castShadow receiveShadow />
                <mesh position={[1.2, 0.52, 0]} geometry={sofaArmGeo} material={sofaMat} castShadow receiveShadow />

                {/* Plump Sculpted Throw Pillows */}
                <mesh
                    position={[-0.9, 0.65, 0.1]}
                    rotation={[0.14, 0.38, 0.16]}
                    geometry={pillowGeo}
                    material={pillowRedMat}
                    castShadow
                />
                <mesh
                    position={[0.88, 0.65, 0.1]}
                    rotation={[0.14, -0.34, -0.14]}
                    geometry={pillowGeo}
                    material={pillowCreamMat}
                    castShadow
                />

                {/* Turned Wooden Feet */}
                {[
                    [-1.12, -0.36],
                    [1.12, -0.36],
                    [-1.12, 0.36],
                    [1.12, 0.36]
                ].map(([fx, fz], idx) => (
                    <mesh key={idx} position={[fx, 0.055, fz]} material={tableWoodMat} castShadow>
                        <cylinderGeometry args={[0.042, 0.028, 0.11, 14]} />
                    </mesh>
                ))}
            </group>
        </group>
    );
}
