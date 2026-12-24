import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { QUALITY_CONFIGS, ROOM } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { createPineBranchTexture } from '../../utils/pineBranchTexture';
import {
    createFivePointStarGeometry,
    createRealisticPineSprigGeometry
} from '../../utils/proceduralGeometries';
import { createGoldFoilMaterial, createPineNeedleMaterial } from '../../utils/tslShaders';

function seededRandom(seed: number): () => number {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

export function ChristmasTree() {
    const { quality } = useScene();
    const qConfig = QUALITY_CONFIGS[quality];
    const candyGltf = useGLTF('/models/candy-cane.glb');

    const boughsRef = useRef<THREE.InstancedMesh>(null);
    const redBaublesRef = useRef<THREE.InstancedMesh>(null);
    const silverBaublesRef = useRef<THREE.InstancedMesh>(null);
    const baubleCapsRef = useRef<THREE.InstancedMesh>(null);
    const redStarsRef = useRef<THREE.InstancedMesh>(null);
    const fairyLightsRef = useRef<THREE.InstancedMesh>(null);
    const fairyLightMatRef = useRef<THREE.MeshStandardMaterial>(null);

    const sprigGeo = useMemo(() => createRealisticPineSprigGeometry(), []);
    const branchTex = useMemo(() => createPineBranchTexture(), []);
    const needleMat = useMemo(() => createPineNeedleMaterial(branchTex), [branchTex]);
    const topperStarGeo = useMemo(() => createFivePointStarGeometry(0.15, 0.06, 0.032), []);
    const ornamentStarGeo = useMemo(() => createFivePointStarGeometry(0.068, 0.028, 0.014), []);
    const goldMat = useMemo(() => createGoldFoilMaterial(), []);

    useEffect(() => {
        return () => {
            sprigGeo.dispose();
            branchTex.dispose();
            needleMat.dispose();
            topperStarGeo.dispose();
            ornamentStarGeo.dispose();
            goldMat.dispose();
        };
    }, [sprigGeo, branchTex, needleMat, topperStarGeo, ornamentStarGeo, goldMat]);

    const treeHeight = 2.66;
    const baseRadius = 0.78;
    const MAX_BOUGHS = 720;
    // Dynamically adjust visible bough count via InstancedMesh.count (no remount / no WebGPU disposal!)
    const boughCount = Math.min(MAX_BOUGHS, Math.round(qConfig.treeNeedlesCount * 0.68));

    // Normalize candy-cane.glb scale & center so it hangs cleanly on tree branches
    const normalizedCandyCanes = useMemo(() => {
        const rand = seededRandom(20261224);
        const box = new THREE.Box3().setFromObject(candyGltf.scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const normScale = 0.2 / maxDim;

        const placements: Array<{
            clone: THREE.Object3D;
            position: [number, number, number];
            rotation: [number, number, number];
        }> = [];

        const caneCount = 14;
        for (let i = 0; i < caneCount; i++) {
            const t = 0.14 + (i / caneCount) * 0.7;
            const y = 0.4 + t * (treeHeight - 0.56);
            const r = (1 - t) * baseRadius * 0.9 + 0.07;
            const angle = i * 2.39996 + rand() * 0.35;

            const wrapper = new THREE.Group();
            const clone = candyGltf.scene.clone(true);
            clone.position.set(-center.x, -center.y, -center.z);
            clone.traverse((child) => {
                if ((child as THREE.Mesh).isMesh) {
                    child.castShadow = true;
                }
            });
            wrapper.add(clone);
            wrapper.scale.setScalar(normScale);

            placements.push({
                clone: wrapper,
                position: [Math.cos(angle) * r, y, Math.sin(angle) * r],
                rotation: [0.18, -angle + Math.PI / 2, (rand() - 0.5) * 0.35]
            });
        }
        return placements;
    }, [candyGltf.scene]);

    // Arrange realistic pine boughs in natural tiered conifer whorls (matching christmas-tree-sample.jpg)
    useEffect(() => {
        const mesh = boughsRef.current;
        if (!mesh) return;
        const rand = seededRandom(992026);
        const dummy = new THREE.Object3D();
        const col = new THREE.Color();

        const tiers = 19;
        let idx = 0;

        // 1. Tiered radial whorls radiating outward from the trunk (strictly bounded within baseRadius so zero clipping into gifts!)
        for (let tier = 0; tier < tiers && idx < boughCount - 14; tier++) {
            const t = tier / (tiers - 1); // 0 = bottom, 1 = top
            const tierY = 0.44 + t * (treeHeight - 0.66);
            // Smooth, balanced conifer silhouette (slightly narrower at base so gifts sit cleanly in front)
            const tierMaxR = (1 - Math.pow(t, 0.96)) * baseRadius + 0.05;
            const boughsInTier = Math.max(8, Math.round((boughCount - 14) * (1 - t * 0.6) / (tiers * 0.68)));

            for (let j = 0; j < boughsInTier && idx < boughCount - 14; j++) {
                const angle = (j / boughsInTier) * Math.PI * 2 + tier * 0.53 + (rand() - 0.5) * 0.25;
                // Keep radial start close to the trunk and size sprig length strictly to stay inside tierMaxR
                const radialStart = tierMaxR * (0.06 + rand() * 0.22);
                const availableReach = Math.max(0.14, tierMaxR - radialStart);
                const yJitter = (rand() - 0.5) * 0.065;

                dummy.position.set(
                    Math.sin(angle) * radialStart,
                    tierY + yJitter,
                    Math.cos(angle) * radialStart
                );

                // Lower boughs sit nearly horizontal with subtle natural droop; upper boughs angle gently upward
                const pitch = THREE.MathUtils.lerp(0.12, -0.44, t) + (rand() - 0.5) * 0.16;
                const roll = (rand() - 0.5) * 0.36;
                dummy.rotation.set(pitch, angle, roll, 'YXZ');

                const reachScale = Math.min(1.42, (availableReach / 0.54) * (0.88 + rand() * 0.16));
                const sx = reachScale * (0.85 + rand() * 0.25);
                const sy = reachScale * (0.82 + rand() * 0.24);
                const sz = reachScale;
                dummy.scale.set(sx, sy, sz);
                dummy.updateMatrix();
                mesh.setMatrixAt(idx, dummy.matrix);

                // Subtle warm-to-deep natural evergreen tint variation per bough
                const shade = 0.8 + rand() * 0.34;
                col.setRGB(shade * (0.94 + rand() * 0.08), shade * (0.98 + rand() * 0.06), shade * (0.9 + rand() * 0.08));
                mesh.setColorAt(idx, col);
                idx++;
            }
        }

        // 2. Compact crown tip sprigs stopping cleanly BELOW the star topper (zero clipping through the star!)
        while (idx < boughCount) {
            const k = idx;
            const angle = k * 2.39996;
            const up = rand() * 0.12;
            dummy.position.set(Math.sin(angle) * 0.02, treeHeight - 0.32 + up, Math.cos(angle) * 0.02);
            dummy.rotation.set(-Math.PI * 0.38 + (rand() - 0.5) * 0.14, angle, 0, 'YXZ');
            const s = 0.28 + rand() * 0.11;
            dummy.scale.set(s, s, s * 0.92);
            dummy.updateMatrix();
            mesh.setMatrixAt(idx, dummy.matrix);
            col.setRGB(0.95, 1.0, 0.92);
            mesh.setColorAt(idx, col);
            idx++;
        }

        mesh.count = boughCount;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }, [boughCount]);

    const baubleCount = 28;
    const redStarCount = 12;
    const fairyCount = 190;

    useEffect(() => {
        const rand = seededRandom(772026);
        const dummy = new THREE.Object3D();
        const capDummy = new THREE.Object3D();
        let capIdx = 0;

        const populateBaubles = (
            mesh: THREE.InstancedMesh | null,
            count: number,
            offsetAngle: number,
            scaleMin: number,
            scaleRange: number
        ) => {
            if (!mesh) return;
            for (let i = 0; i < count; i++) {
                const t = 0.08 + (i / count) * 0.82;
                const y = 0.42 + t * (treeHeight - 0.56);
                const r = (1 - t) * baseRadius * 0.92 + 0.04;
                const angle = i * 2.39996 + offsetAngle + (rand() - 0.5) * 0.25;
                const radius = scaleMin + rand() * scaleRange;
                const px = Math.cos(angle) * r;
                const pz = Math.sin(angle) * r;

                dummy.position.set(px, y, pz);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.setScalar(radius);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);

                if (baubleCapsRef.current) {
                    capDummy.position.set(px, y + radius * 0.95, pz);
                    capDummy.rotation.set(0, 0, 0);
                    capDummy.scale.setScalar(radius * 0.32);
                    capDummy.updateMatrix();
                    baubleCapsRef.current.setMatrixAt(capIdx++, capDummy.matrix);
                }
            }
            mesh.instanceMatrix.needsUpdate = true;
        };

        populateBaubles(redBaublesRef.current, baubleCount, 0.2, 0.056, 0.032);
        populateBaubles(silverBaublesRef.current, baubleCount, 1.5, 0.052, 0.03);
        if (baubleCapsRef.current) baubleCapsRef.current.instanceMatrix.needsUpdate = true;

        // Red glitter 5-pointed star ornaments
        if (redStarsRef.current) {
            for (let i = 0; i < redStarCount; i++) {
                const t = 0.14 + (i / redStarCount) * 0.72;
                const y = 0.44 + t * (treeHeight - 0.58);
                const r = (1 - t) * baseRadius * 0.94 + 0.05;
                const angle = i * 2.39996 + 0.9;
                dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
                dummy.rotation.set(0.1, -angle + Math.PI / 2, 0);
                dummy.scale.setScalar(0.9 + rand() * 0.35);
                dummy.updateMatrix();
                redStarsRef.current.setMatrixAt(i, dummy.matrix);
            }
            redStarsRef.current.instanceMatrix.needsUpdate = true;
        }

        // Spiraling warm-white fairy light strands
        if (fairyLightsRef.current) {
            for (let i = 0; i < fairyCount; i++) {
                const t = 0.05 + (i / fairyCount) * 0.89;
                const y = 0.4 + t * (treeHeight - 0.44);
                const r = (1 - t) * baseRadius * 0.94 + 0.035;
                const spiralAngle = t * Math.PI * 16 + (rand() - 0.5) * 0.4;
                dummy.position.set(Math.cos(spiralAngle) * r, y, Math.sin(spiralAngle) * r);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.setScalar(0.013 + rand() * 0.007);
                dummy.updateMatrix();
                fairyLightsRef.current.setMatrixAt(i, dummy.matrix);
            }
            fairyLightsRef.current.instanceMatrix.needsUpdate = true;
        }
    }, []);

    useFrame(({ clock }) => {
        if (fairyLightMatRef.current) {
            fairyLightMatRef.current.emissiveIntensity = Math.sin(clock.getElapsedTime() * 2.4) * 0.35 + 2.55;
        }
    });

    return (
        <group position={ROOM.treePos}>
            {/* Plush Velvet Tree Skirt */}
            <mesh position={[0, 0.022, 0]} receiveShadow>
                <cylinderGeometry args={[0.38, 0.88, 0.04, 40]} />
                <meshStandardMaterial color="#7f1d1d" roughness={0.92} />
            </mesh>
            {/* Gold Trim on Tree Skirt */}
            <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} material={goldMat}>
                <torusGeometry args={[0.87, 0.014, 12, 44]} />
            </mesh>

            {/* Tree Trunk */}
            <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.07, 0.13, 0.88, 14]} />
                <meshStandardMaterial color="#3d2415" roughness={0.92} />
            </mesh>

            {/* Subtle dark inner spruce shadow core (tucked well inside so zero solid geometry pokes through!) */}
            <mesh position={[0, 1.46, 0]}>
                <coneGeometry args={[baseRadius * 0.46, treeHeight - 0.48, 14]} />
                <meshStandardMaterial color="#091a10" roughness={0.96} />
            </mesh>

            {/* Lush Multi-Plane Realistic Pine Needle Boughs (fixed capacity + dynamic .count, dispose=null) */}
            <instancedMesh
                ref={boughsRef}
                args={[sprigGeo, needleMat, MAX_BOUGHS]}
                frustumCulled={false}
                dispose={null}
                castShadow
                receiveShadow
            />

            {/* Glossy Red Baubles */}
            <instancedMesh ref={redBaublesRef} args={[undefined, undefined, baubleCount]} castShadow>
                <sphereGeometry args={[1, 18, 18]} />
                <meshStandardMaterial color="#b91c1c" roughness={0.14} metalness={0.78} />
            </instancedMesh>

            {/* Glossy Silver Baubles */}
            <instancedMesh ref={silverBaublesRef} args={[undefined, undefined, baubleCount]} castShadow>
                <sphereGeometry args={[1, 18, 18]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.12} metalness={0.92} />
            </instancedMesh>

            {/* Metallic Gold Bauble Hanging Caps */}
            <instancedMesh ref={baubleCapsRef} args={[undefined, undefined, baubleCount * 2]} material={goldMat}>
                <cylinderGeometry args={[0.8, 1.0, 1.1, 10]} />
            </instancedMesh>

            {/* Beveled 5-Pointed Red Star Ornaments */}
            <instancedMesh ref={redStarsRef} args={[ornamentStarGeo, undefined, redStarCount]} castShadow>
                <meshStandardMaterial color="#991b1b" roughness={0.28} metalness={0.62} />
            </instancedMesh>

            {/* Warm White Fairy Lights */}
            <instancedMesh ref={fairyLightsRef} args={[undefined, undefined, fairyCount]}>
                <sphereGeometry args={[1, 8, 8]} />
                <meshStandardMaterial
                    ref={fairyLightMatRef}
                    color="#fff7db"
                    emissive="#ffdf91"
                    emissiveIntensity={2.55}
                    roughness={0.2}
                />
            </instancedMesh>

            {/* Candy Cane 3D Models (public/models/candy-cane.glb) */}
            {normalizedCandyCanes.map((item, idx) => (
                <primitive
                    key={idx}
                    object={item.clone}
                    position={item.position}
                    rotation={item.rotation}
                />
            ))}

            {/* Brass Star Mounting Coil + Beveled 5-Pointed Golden Christmas Star Topper */}
            <mesh position={[0, treeHeight + 0.02, 0]} material={goldMat}>
                <cylinderGeometry args={[0.012, 0.022, 0.11, 12]} />
            </mesh>
            <mesh position={[0, treeHeight + 0.17, 0]} geometry={topperStarGeo} castShadow>
                <meshStandardMaterial
                    color="#fde047"
                    emissive="#f59e0b"
                    emissiveIntensity={1.6}
                    metalness={0.85}
                    roughness={0.18}
                />
            </mesh>

            {/* Soft Warm Tree Glow */}
            <pointLight position={[0, 1.45, 0.38]} color="#ffe2a3" intensity={1.45} distance={4.8} decay={2} />
        </group>
    );
}

useGLTF.preload('/models/candy-cane.glb');
