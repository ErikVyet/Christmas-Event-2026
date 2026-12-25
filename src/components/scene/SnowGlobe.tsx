import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { GIFT_DEFINITIONS, MAX_SNOWFLAKE_COUNT, QUALITY_CONFIGS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { useInspectRotation } from '../../hooks/useInspectRotation';
import { useVRGrab } from '../../hooks/useVRGrab';
import { createSnowGlobePedestalGeometry } from '../../utils/proceduralGeometries';
import { createSnowflakeTexture } from '../../utils/snowflakeTexture';
import { createCrystalGlobeMaterial, createGoldFoilMaterial } from '../../utils/tslShaders';

const GLOBE_DEF = GIFT_DEFINITIONS.find((g) => g.id === 'snowglobe')!;
const GLOBE_RADIUS = 0.2;

export function SnowGlobe() {
    const {
        gifts,
        activeFocus,
        inspectTableGift,
        snowflakeCount,
        quality,
        shakeSignal,
        shakeStrength,
        triggerShake,
        isInVR
    } = useScene();
    const { camera } = useThree();
    const cabinGltf = useGLTF('/models/cabin.glb');

    const status = gifts.snowglobe;
    const isVisible = status === 'inspecting' || status === 'onTable';
    const isInspecting = status === 'inspecting';

    const qConfig = QUALITY_CONFIGS[quality];
    const effectiveCount = Math.min(snowflakeCount, qConfig.maxSnowflakes);

    const rootRef = useRef<THREE.Group>(null);
    const globeInnerRef = useRef<THREE.Group>(null);
    const flakesRef = useRef<THREE.InstancedMesh>(null);
    const shakeAnimRef = useRef(0);
    const lastShakeSignal = useRef(shakeSignal);

    const { step: stepRotation } = useInspectRotation({
        enabled: isInspecting && !isInVR,
        maxPitch: Math.PI * 0.22,
        horizontalPrimary: true
    });
    const vrGrab = useVRGrab({
        enabled: isInVR && isVisible,
        holdDistance: 0.14,
        holdOffsetY: -0.18,
        onShake: triggerShake
    });
    const inspectQuat = useMemo(() => new THREE.Quaternion(), []);
    const inspectEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);

    const crystalMat = useMemo(() => createCrystalGlobeMaterial(), []);
    const brassMat = useMemo(() => createGoldFoilMaterial(), []);
    const pedestalGeo = useMemo(() => createSnowGlobePedestalGeometry(), []);
    const flakeTex = useMemo(() => createSnowflakeTexture(), []);

    useEffect(() => {
        return () => {
            crystalMat.dispose();
            brassMat.dispose();
            pedestalGeo.dispose();
            flakeTex.dispose();
        };
    }, [crystalMat, brassMat, pedestalGeo, flakeTex]);

    // Normalize public/models/cabin.glb so it fits neatly inside the crystal globe!
    const normalizedCabin = useMemo(() => {
        const clone = cabinGltf.scene.clone(true);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetDiameter = GLOBE_RADIUS * 1.18;
        const scale = targetDiameter / maxDim;

        const wrapper = new THREE.Group();
        clone.position.set(-center.x, -box.min.y, -center.z);
        wrapper.add(clone);
        wrapper.scale.setScalar(scale);
        return wrapper;
    }, [cabinGltf.scene]);

    // Physics state arrays allocated once at MAX_SNOWFLAKE_COUNT (dynamic .count avoids remounts!)
    const particleState = useMemo(() => {
        const pos = new Float32Array(MAX_SNOWFLAKE_COUNT * 3);
        const vel = new Float32Array(MAX_SNOWFLAKE_COUNT * 3);
        const phase = new Float32Array(MAX_SNOWFLAKE_COUNT);
        const innerR = GLOBE_RADIUS * 0.86;
        let s = 202624;
        const rand = () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
        };

        for (let i = 0; i < MAX_SNOWFLAKE_COUNT; i++) {
            const r = Math.cbrt(rand()) * innerR;
            const theta = rand() * Math.PI * 2;
            const phi = Math.acos(2 * rand() - 1);
            pos[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = -innerR * 0.42 + rand() * innerR * 0.9;
            pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

            vel[i * 3 + 0] = (rand() - 0.5) * 0.04;
            vel[i * 3 + 1] = -0.02 - rand() * 0.03;
            vel[i * 3 + 2] = (rand() - 0.5) * 0.04;
            phase[i] = rand() * Math.PI * 2;
        }
        return { pos, vel, phase };
    }, []);

    const dummy = useMemo(() => new THREE.Object3D(), []);
    const tempPos = useMemo(() => new THREE.Vector3(), []);
    const tempDir = useMemo(() => new THREE.Vector3(), []);
    const uprightQuat = useMemo(() => new THREE.Quaternion(), []);

    useFrame(({ clock }, delta) => {
        const dt = Math.min(delta, 0.05);
        if (!rootRef.current || !isVisible) return;

        // Detect new shake impulse (from vertical swipe or devicemotion)
        if (shakeSignal !== lastShakeSignal.current) {
            lastShakeSignal.current = shakeSignal;
            shakeAnimRef.current = Math.min(1.4, shakeStrength);

            const { pos, vel } = particleState;
            const boost = 0.42 * Math.min(1.6, shakeStrength);
            for (let i = 0; i < effectiveCount; i++) {
                const px = pos[i * 3 + 0];
                const pz = pos[i * 3 + 2];
                // Upward burst + swirling vortex impulse
                vel[i * 3 + 0] += (-pz * 2.4 + (Math.random() - 0.5) * 0.45) * boost;
                vel[i * 3 + 1] += (0.45 + Math.random() * 0.85) * boost;
                vel[i * 3 + 2] += (px * 2.4 + (Math.random() - 0.5) * 0.45) * boost;
            }
        }

        // Smooth position & orientation: VR physical hand grab takes priority when held in VR
        const grabbedInVR = vrGrab.updateGrab(rootRef.current, dt);
        if (grabbedInVR) {
            const s = THREE.MathUtils.lerp(rootRef.current.scale.x, 0.92, dt * 8);
            rootRef.current.scale.setScalar(s);
        } else {
            const rot = stepRotation(dt);
            if (isInspecting && !isInVR) {
                camera.getWorldDirection(tempDir);
                tempPos.copy(camera.position).addScaledVector(tempDir, 0.9);
                tempPos.y -= 0.24;
                rootRef.current.position.lerp(tempPos, dt * 7);
                const s = THREE.MathUtils.lerp(rootRef.current.scale.x, 1.0, dt * 7);
                rootRef.current.scale.setScalar(s);

                inspectEuler.set(rot.x, rot.y, 0, 'YXZ');
                inspectQuat.setFromEuler(inspectEuler);
                rootRef.current.quaternion.slerp(inspectQuat, dt * 9);
            } else {
                tempPos.set(GLOBE_DEF.tablePosition[0], GLOBE_DEF.tablePosition[1] + 0.01, GLOBE_DEF.tablePosition[2]);
                rootRef.current.position.lerp(tempPos, dt * 6);
                const s = THREE.MathUtils.lerp(rootRef.current.scale.x, 0.72, dt * 6);
                rootRef.current.scale.setScalar(s);
                rootRef.current.quaternion.slerp(uprightQuat, dt * 6);
            }
        }

        // Physical jiggle animation when shaken
        if (globeInnerRef.current) {
            shakeAnimRef.current = Math.max(0, shakeAnimRef.current - dt * 2.8);
            const wobble = Math.sin(clock.getElapsedTime() * 34) * shakeAnimRef.current * 0.025;
            globeInnerRef.current.position.y = wobble;
            globeInnerRef.current.rotation.z = wobble * 2.2;
        }

        // Update snowflake physics inside spherical boundary
        const mesh = flakesRef.current;
        if (mesh) {
            mesh.count = effectiveCount;
            const { pos, vel, phase } = particleState;
            const t = clock.getElapsedTime();
            const innerR = GLOBE_RADIUS * 0.87;
            const floorY = -GLOBE_RADIUS * 0.42;

            for (let i = 0; i < effectiveCount; i++) {
                const ix = i * 3;
                let px = pos[ix];
                let py = pos[ix + 1];
                let pz = pos[ix + 2];

                let vx = vel[ix];
                let vy = vel[ix + 1];
                let vz = vel[ix + 2];

                // Gentle gravity + fluid drag + soft swirl drift
                vy -= 0.055 * dt;
                const drag = Math.exp(-1.45 * dt);
                vx *= drag;
                vy *= drag;
                vz *= drag;

                // Subtle flutter while falling
                const aboveFloor = py > floorY + 0.008 ? 1 : 0;
                const flutterX = Math.sin(t * 2.2 + phase[i]) * 0.018 * aboveFloor;
                const flutterZ = Math.cos(t * 1.9 + phase[i] * 1.3) * 0.018 * aboveFloor;

                px += (vx + flutterX) * dt;
                py += vy * dt;
                pz += (vz + flutterZ) * dt;

                // Clamp to snowy floor inside globe
                if (py < floorY) {
                    py = floorY;
                    vy = 0;
                    vx *= 0.6;
                    vz *= 0.6;
                }

                // Clamp inside glass sphere
                const distSq = px * px + py * py + pz * pz;
                if (distSq > innerR * innerR) {
                    const dist = Math.sqrt(distSq);
                    const inv = innerR / dist;
                    px *= inv;
                    py *= inv;
                    pz *= inv;
                    vx *= -0.35;
                    vy *= -0.25;
                    vz *= -0.35;
                }

                pos[ix] = px;
                pos[ix + 1] = py;
                pos[ix + 2] = pz;
                vel[ix] = vx;
                vel[ix + 1] = vy;
                vel[ix + 2] = vz;

                dummy.position.set(px, py, pz);
                dummy.rotation.set(
                    Math.sin(t * 1.4 + phase[i]) * 0.45,
                    t * 0.5 + phase[i],
                    t * 0.9 + phase[i]
                );
                dummy.scale.setScalar(0.015 + (i % 3) * 0.005);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
            }
            mesh.instanceMatrix.needsUpdate = true;
        }
    });

    if (!isVisible) return null;

    return (
        <group
            ref={rootRef}
            position={[GLOBE_DEF.treePosition[0], GLOBE_DEF.treePosition[1] + 0.3, GLOBE_DEF.treePosition[2]]}
            scale={0.1}
            onPointerDown={(e) => {
                if (isInVR) {
                    vrGrab.onPointerDown(e, rootRef.current);
                }
            }}
            onPointerUp={(e) => {
                if (isInVR) {
                    vrGrab.onPointerUp(e);
                }
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (!isInVR && status === 'onTable' && !activeFocus) {
                    inspectTableGift('snowglobe');
                }
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                if (status === 'onTable' && !activeFocus) {
                    document.body.style.cursor = 'pointer';
                }
            }}
            onPointerOut={() => {
                document.body.style.cursor = 'auto';
            }}
        >
            <group ref={globeInnerRef}>
                {/* Lathe-Turned Mahogany Pedestal */}
                <mesh geometry={pedestalGeo} castShadow receiveShadow>
                    <meshStandardMaterial color="#3b1d0f" roughness={0.28} metalness={0.14} />
                </mesh>
                {/* Brass Collar & Engraved Nameplate */}
                <mesh position={[0, 0.098, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
                    <torusGeometry args={[0.144, 0.0085, 12, 36]} />
                </mesh>
                <mesh position={[0, 0.048, 0.158]} rotation={[-0.14, 0, 0]} material={brassMat}>
                    <boxGeometry args={[0.09, 0.028, 0.008]} />
                </mesh>

                {/* Globe Interior Center */}
                <group position={[0, 0.09 + GLOBE_RADIUS * 0.85, 0]}>
                    {/* Snowy Mound Floor inside Globe */}
                    <mesh position={[0, -GLOBE_RADIUS * 0.48, 0]}>
                        <cylinderGeometry args={[GLOBE_RADIUS * 0.82, GLOBE_RADIUS * 0.65, 0.045, 24]} />
                        <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
                    </mesh>

                    {/* Miniature Cabin Model (public/models/cabin.glb) */}
                    <group position={[0, -GLOBE_RADIUS * 0.45, 0]} rotation={[0, 0.55, 0]}>
                        <primitive object={normalizedCabin} />
                    </group>

                    {/* Physics-Simulated Crystal Snowflakes (fixed capacity + dynamic .count) */}
                    <instancedMesh ref={flakesRef} args={[undefined, undefined, MAX_SNOWFLAKE_COUNT]} dispose={null}>
                        <planeGeometry args={[1, 1]} />
                        <meshStandardMaterial
                            map={flakeTex}
                            alphaTest={0.25}
                            transparent
                            opacity={0.94}
                            roughness={0.65}
                            side={THREE.DoubleSide}
                            depthWrite={false}
                        />
                    </instancedMesh>

                    {/* TSL Crystal Glass Dome */}
                    <mesh material={crystalMat}>
                        <sphereGeometry args={[GLOBE_RADIUS, 32, 24]} />
                    </mesh>
                </group>
            </group>
        </group>
    );
}

useGLTF.preload('/models/cabin.glb');
