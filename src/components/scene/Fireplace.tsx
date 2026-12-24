import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ROOM } from '../../constants/scene.constants';
import { createCabinLogTextures, createStoneWallTextures } from '../../utils/cabinTextures';
import { createPineBranchTexture } from '../../utils/pineBranchTexture';
import {
    createFireplaceArchGeometry,
    createRealisticPineSprigGeometry,
    createRoundedBox,
    createStockingGeometry
} from '../../utils/proceduralGeometries';
import {
    createCabinWoodMaterial,
    createEmberLogMaterial,
    createFireplaceFlameMaterial,
    createFireplaceSmokeMaterial,
    createFireplaceStoneMaterial,
    createGoldFoilMaterial,
    createPineNeedleMaterial
} from '../../utils/tslShaders';

function RisingEmbers({ count = 26 }: { count?: number }) {
    const meshRef = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);

    const seeds = useMemo(() => {
        const arr = new Float32Array(count * 4);
        let s = 552026;
        const rand = () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
        };
        for (let i = 0; i < count; i++) {
            arr[i * 4 + 0] = (rand() - 0.5) * 0.44;
            arr[i * 4 + 1] = rand();
            arr[i * 4 + 2] = (rand() - 0.5) * 0.24;
            arr[i * 4 + 3] = 0.42 + rand() * 0.65;
        }
        return arr;
    }, [count]);

    useFrame(({ clock }) => {
        const mesh = meshRef.current;
        if (!mesh) return;
        const t = clock.getElapsedTime();
        for (let i = 0; i < count; i++) {
            const sx = seeds[i * 4 + 0];
            const phase = seeds[i * 4 + 1];
            const sz = seeds[i * 4 + 2];
            const speed = seeds[i * 4 + 3];

            const life = (t * speed + phase) % 1;
            const x = sx + Math.sin(t * 4.5 + i * 2.1) * 0.06 * life;
            const y = 0.26 + life * 0.78;
            const z = sz + Math.cos(t * 3.8 + i) * 0.04 * life;
            const scale = Math.sin(life * Math.PI) * 0.011;

            dummy.position.set(x, y, z);
            dummy.scale.setScalar(Math.max(0.0001, scale));
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    });

    return (
        <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color="#ffb347" transparent opacity={0.95} />
        </instancedMesh>
    );
}

function MantlePineGarlandAndWreath() {
    const garlandRef = useRef<THREE.InstancedMesh>(null);
    const wreathRef = useRef<THREE.InstancedMesh>(null);

    const sprigGeo = useMemo(() => createRealisticPineSprigGeometry(), []);
    const branchTex = useMemo(() => createPineBranchTexture(), []);
    const needleMat = useMemo(() => createPineNeedleMaterial(branchTex), [branchTex]);

    useEffect(() => {
        const dummy = new THREE.Object3D();

        // 1. Lush realistic pine-needle garland draped across the wooden mantlepiece
        if (garlandRef.current) {
            const count = 42;
            for (let i = 0; i < count; i++) {
                const t = i / (count - 1);
                const x = -1.02 + t * 2.04;
                const sag = -Math.sin(t * Math.PI) * 0.055;
                const dir = i % 2 === 0 ? 1 : -1;
                dummy.position.set(x, 1.63 + sag, 0.56 + (i % 3) * 0.015);
                dummy.rotation.set(0.18 + (i % 3) * 0.12, dir * 1.15 + (i % 5 - 2) * 0.14, (i % 3 - 1) * 0.25, 'YXZ');
                dummy.scale.set(0.36, 0.36, 0.42);
                dummy.updateMatrix();
                garlandRef.current.setMatrixAt(i, dummy.matrix);
            }
            garlandRef.current.instanceMatrix.needsUpdate = true;
        }

        // 2. Circular pine-needle Christmas wreath hanging on the stone chimney breast
        if (wreathRef.current) {
            const count = 34;
            const r = 0.28;
            for (let i = 0; i < count; i++) {
                const ang = (i / count) * Math.PI * 2;
                dummy.position.set(Math.cos(ang) * r, 2.34 + Math.sin(ang) * r, 0.39);
                // Orient tangent around the wreath ring
                dummy.rotation.set(-Math.PI / 2, ang + Math.PI / 2, (i % 3 - 1) * 0.25);
                dummy.scale.set(0.34, 0.34, 0.44);
                dummy.updateMatrix();
                wreathRef.current.setMatrixAt(i, dummy.matrix);
            }
            wreathRef.current.instanceMatrix.needsUpdate = true;
        }

        return () => {
            sprigGeo.dispose();
            branchTex.dispose();
            needleMat.dispose();
        };
    }, [sprigGeo, branchTex, needleMat]);

    return (
        <group>
            <instancedMesh ref={garlandRef} args={[sprigGeo, needleMat, 42]} frustumCulled={false} dispose={null} castShadow />
            <instancedMesh ref={wreathRef} args={[sprigGeo, needleMat, 34]} frustumCulled={false} dispose={null} castShadow />

            {/* Warm fairy bulbs & red holly berries nestled inside the real pine garland */}
            {Array.from({ length: 11 }).map((_, i) => {
                const t = i / 10;
                const x = -0.92 + t * 1.84;
                const sag = -Math.sin(t * Math.PI) * 0.055;
                return (
                    <group key={i} position={[x, 1.64 + sag, 0.61]}>
                        <mesh>
                            <sphereGeometry args={[0.015, 10, 10]} />
                            <meshStandardMaterial color="#fffbeb" emissive="#fbbf24" emissiveIntensity={2.5} />
                        </mesh>
                        <mesh position={[0.04, -0.01, 0.01]}>
                            <sphereGeometry args={[0.014, 10, 10]} />
                            <meshStandardMaterial color="#b91c1c" roughness={0.22} metalness={0.2} />
                        </mesh>
                    </group>
                );
            })}

            {/* Crimson Velvet Bow at bottom of the Christmas Wreath */}
            <group position={[0, 2.04, 0.42]}>
                <mesh position={[-0.045, 0, 0]} rotation={[0, 0, 0.4]} scale={[1.2, 0.75, 0.5]}>
                    <torusGeometry args={[0.04, 0.014, 10, 20]} />
                    <meshStandardMaterial color="#991b1b" roughness={0.72} />
                </mesh>
                <mesh position={[0.045, 0, 0]} rotation={[0, 0, -0.4]} scale={[1.2, 0.75, 0.5]}>
                    <torusGeometry args={[0.04, 0.014, 10, 20]} />
                    <meshStandardMaterial color="#991b1b" roughness={0.72} />
                </mesh>
                <mesh>
                    <sphereGeometry args={[0.022, 12, 12]} />
                    <meshStandardMaterial color="#991b1b" roughness={0.72} />
                </mesh>
            </group>
        </group>
    );
}

export function Fireplace() {
    const fireLightRef = useRef<THREE.PointLight>(null);
    const fillLightRef = useRef<THREE.PointLight>(null);

    const stoneTextures = useMemo(() => createStoneWallTextures(2.4, 2.4), []);
    const mantleTextures = useMemo(() => createCabinLogTextures(1.8, 1.0), []);

    const stoneMat = useMemo(
        () =>
            createFireplaceStoneMaterial({
                map: stoneTextures.map,
                bumpMap: stoneTextures.bumpMap,
                roughnessMap: stoneTextures.roughnessMap
            }),
        [stoneTextures]
    );
    const mantleWoodMat = useMemo(
        () =>
            createCabinWoodMaterial({
                map: mantleTextures.map,
                bumpMap: mantleTextures.bumpMap,
                roughnessMap: mantleTextures.roughnessMap,
                bumpScale: 0.022
            }),
        [mantleTextures]
    );
    const emberLogMat = useMemo(() => createEmberLogMaterial(), []);
    const flameMat = useMemo(() => createFireplaceFlameMaterial(), []);
    const smokeMat = useMemo(() => createFireplaceSmokeMaterial(), []);
    const brassMat = useMemo(() => createGoldFoilMaterial(), []);

    // Sculpted architectural geometries
    const archGeo = useMemo(() => createFireplaceArchGeometry(), []);
    const hearthGeo = useMemo(() => createRoundedBox(2.24, 0.16, 0.96, 4, 0.03), []);
    const mantleGeo = useMemo(() => createRoundedBox(2.28, 0.14, 0.9, 4, 0.025), []);
    const chimneyGeo = useMemo(() => createRoundedBox(1.66, 2.35, 0.66, 3, 0.03), []);
    const stockingGeo = useMemo(() => createStockingGeometry(), []);
    const cuffGeo = useMemo(() => createRoundedBox(0.15, 0.068, 0.085, 4, 0.025), []);
    const stoneBlockGeo = useMemo(() => createRoundedBox(0.26, 0.16, 0.12, 3, 0.035), []);

    useEffect(() => {
        return () => {
            stoneTextures.dispose();
            mantleTextures.dispose();
            stoneMat.dispose();
            mantleWoodMat.dispose();
            emberLogMat.dispose();
            flameMat.dispose();
            smokeMat.dispose();
            brassMat.dispose();
            archGeo.dispose();
            hearthGeo.dispose();
            mantleGeo.dispose();
            chimneyGeo.dispose();
            stockingGeo.dispose();
            cuffGeo.dispose();
            stoneBlockGeo.dispose();
        };
    }, [
        stoneTextures, mantleTextures,
        stoneMat, mantleWoodMat, emberLogMat, flameMat, smokeMat, brassMat,
        archGeo, hearthGeo, mantleGeo, chimneyGeo, stockingGeo, cuffGeo, stoneBlockGeo
    ]);

    // Natural flickering fireplace light
    useFrame(({ clock }) => {
        const t = clock.getElapsedTime();
        const flicker =
            Math.sin(t * 7.3) * 0.25 +
            Math.sin(t * 13.1) * 0.18 +
            Math.cos(t * 19.7) * 0.12;
        if (fireLightRef.current) {
            fireLightRef.current.intensity = 4.4 + flicker * 1.15;
            fireLightRef.current.position.x = Math.sin(t * 5.2) * 0.04;
            fireLightRef.current.position.y = 0.56 + Math.cos(t * 8.1) * 0.03;
        }
        if (fillLightRef.current) {
            fillLightRef.current.intensity = 1.7 + flicker * 0.35;
        }
    });

    // Protruding river-stone quoin accents on chimney breast for genuine 3D relief
    const quoinPositions = useMemo(() => {
        const arr: Array<[number, number, number]> = [];
        for (let row = 0; row < 5; row++) {
            const y = 1.76 + row * 0.38;
            arr.push([-0.76, y, 0.33]);
            arr.push([0.76, y, 0.33]);
        }
        return arr;
    }, []);

    return (
        <group position={ROOM.fireplacePos}>
            {/* Beveled Stone Hearth Base */}
            <mesh position={[0, 0.08, 0.28]} geometry={hearthGeo} material={stoneMat} castShadow receiveShadow />

            {/* Sculpted Arched Stone Firebox Surround */}
            <mesh position={[0, 0.14, -0.25]} geometry={archGeo} material={stoneMat} castShadow receiveShadow />

            {/* Upper Chimney Breast + 3D Stone Quoin Relief Blocks */}
            <mesh position={[0, 2.62, 0.02]} geometry={chimneyGeo} material={stoneMat} castShadow receiveShadow />
            {quoinPositions.map((pos, idx) => (
                <mesh key={idx} position={pos} geometry={stoneBlockGeo} material={stoneMat} castShadow receiveShadow />
            ))}

            {/* Dark Recessed Cast-Iron Firebox Interior */}
            <mesh position={[0, 0.66, -0.24]} receiveShadow>
                <boxGeometry args={[1.0, 1.02, 0.08]} />
                <meshStandardMaterial color="#121010" roughness={0.94} metalness={0.35} />
            </mesh>

            {/* Wrought-Iron Log Grate & Brass Andirons */}
            <group position={[0, 0.2, 0.06]}>
                {[-0.22, -0.11, 0, 0.11, 0.22].map((gx, i) => (
                    <mesh key={i} position={[gx, 0.02, 0]} castShadow>
                        <cylinderGeometry args={[0.011, 0.011, 0.34, 8]} />
                        <meshStandardMaterial color="#1f1f22" roughness={0.65} metalness={0.8} />
                    </mesh>
                ))}
                {[-0.32, 0.32].map((ax, i) => (
                    <group key={i} position={[ax, 0.06, 0.18]}>
                        <mesh castShadow>
                            <cylinderGeometry args={[0.016, 0.022, 0.2, 10]} />
                            <meshStandardMaterial color="#1f1f22" roughness={0.55} metalness={0.85} />
                        </mesh>
                        <mesh position={[0, 0.12, 0]} material={brassMat}>
                            <sphereGeometry args={[0.032, 14, 14]} />
                        </mesh>
                    </group>
                ))}
            </group>

            {/* Carved Wooden Mantlepiece Shelf + Supporting Corbel Brackets */}
            <mesh position={[0, 1.56, 0.16]} geometry={mantleGeo} material={mantleWoodMat} castShadow receiveShadow />
            {[-0.86, 0.86].map((cx, i) => (
                <mesh key={i} position={[cx, 1.44, 0.44]} rotation={[0.35, 0, 0]} material={mantleWoodMat} castShadow>
                    <cylinderGeometry args={[0.06, 0.04, 0.22, 12]} />
                </mesh>
            ))}

            {/* Realistic Pine-Needle Garland & Christmas Wreath (no low-poly dodecahedrons!) */}
            <MantlePineGarlandAndWreath />

            {/* Cozy Firewood Log Stack on Left Side of Hearth */}
            <group position={[-1.36, 0.07, 0.25]}>
                {[
                    [-0.08, 0, 0],
                    [0.08, 0, 0.02],
                    [0, 0.11, -0.01],
                    [-0.09, 0.12, 0.01],
                    [0.09, 0.12, -0.01]
                ].map(([lx, ly, lz], i) => (
                    <mesh key={i} position={[lx, ly, lz]} rotation={[Math.PI / 2, 0, (i % 3 - 1) * 0.08]} material={mantleWoodMat} castShadow receiveShadow>
                        <cylinderGeometry args={[0.058, 0.064, 0.44, 14]} />
                    </mesh>
                ))}
            </group>

            {/* 3 Pillar Candles on Mantlepiece */}
            {[
                { x: -0.78, h: 0.2 },
                { x: -0.62, h: 0.14 },
                { x: 0.74, h: 0.18 }
            ].map((candle, i) => (
                <group key={i} position={[candle.x, 1.63, 0.32]}>
                    <mesh position={[0, candle.h / 2, 0]} castShadow>
                        <cylinderGeometry args={[0.032, 0.035, candle.h, 16]} />
                        <meshStandardMaterial color="#fef3c7" roughness={0.55} />
                    </mesh>
                    {/* Tiny glowing candle flame */}
                    <mesh position={[0, candle.h + 0.026, 0]} scale={[0.6, 1.3, 0.6]}>
                        <sphereGeometry args={[0.014, 10, 10]} />
                        <meshBasicMaterial color="#ffd166" />
                    </mesh>
                </group>
            ))}

            {/* Sculpted Christmas Stockings hanging on Mantle */}
            {[-0.62, 0.0, 0.62].map((sx, idx) => (
                <group key={idx} position={[sx, 1.33, 0.56]}>
                    <mesh position={[0, 0.12, 0]} geometry={cuffGeo} castShadow>
                        <meshStandardMaterial color="#f8fafc" roughness={0.92} />
                    </mesh>
                    <mesh position={[0.02, -0.04, 0]} geometry={stockingGeo} castShadow>
                        <meshStandardMaterial color={idx === 1 ? '#166534' : '#b91c1c'} roughness={0.86} />
                    </mesh>
                </group>
            ))}

            {/* Glowing Burning Logs */}
            <group position={[0, 0.25, 0.05]}>
                <mesh position={[-0.12, 0.05, 0.02]} rotation={[0.1, 0.25, Math.PI / 2 - 0.15]} material={emberLogMat} castShadow>
                    <cylinderGeometry args={[0.065, 0.075, 0.62, 14]} />
                </mesh>
                <mesh position={[0.1, 0.07, -0.04]} rotation={[-0.12, -0.35, Math.PI / 2 + 0.12]} material={emberLogMat} castShadow>
                    <cylinderGeometry args={[0.06, 0.07, 0.58, 14]} />
                </mesh>
                <mesh position={[0, 0.13, 0.01]} rotation={[0.18, 0.05, Math.PI / 2 - 0.05]} material={emberLogMat} castShadow>
                    <cylinderGeometry args={[0.055, 0.06, 0.52, 14]} />
                </mesh>
            </group>

            {/* Crossed TSL Volumetric-feel Flames */}
            <group position={[0, 0.58, 0.06]}>
                <mesh material={flameMat}>
                    <planeGeometry args={[0.7, 0.74]} />
                </mesh>
                <mesh rotation={[0, Math.PI / 3, 0]} material={flameMat}>
                    <planeGeometry args={[0.58, 0.68]} />
                </mesh>
                <mesh rotation={[0, -Math.PI / 3, 0]} material={flameMat}>
                    <planeGeometry args={[0.54, 0.62]} />
                </mesh>
            </group>

            {/* Floating Rising Glowing Embers */}
            <RisingEmbers count={28} />

            {/* Rising TSL Smoke Wisps */}
            <group position={[0, 0.96, 0.02]}>
                <mesh material={smokeMat}>
                    <planeGeometry args={[0.56, 0.8]} />
                </mesh>
                <mesh rotation={[0, Math.PI / 2.6, 0]} material={smokeMat}>
                    <planeGeometry args={[0.48, 0.74]} />
                </mesh>
            </group>

            {/* Warm Flickering Firelight */}
            <pointLight
                ref={fireLightRef}
                position={[0, 0.56, 0.34]}
                color="#ff8a34"
                intensity={4.4}
                distance={8.0}
                decay={1.75}
                castShadow
                shadow-mapSize-width={512}
                shadow-mapSize-height={512}
                shadow-bias={-0.002}
            />
            <pointLight
                ref={fillLightRef}
                position={[0, 0.85, 0.88]}
                color="#ffaa55"
                intensity={1.7}
                distance={6.2}
                decay={2}
            />
        </group>
    );
}
