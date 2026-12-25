import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GIFT_DEFINITIONS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { useInspectRotation } from '../../hooks/useInspectRotation';
import { useVRGrab } from '../../hooks/useVRGrab';
import { createFivePointStarGeometry, createRoundedBox } from '../../utils/proceduralGeometries';
import { createCabinWoodMaterial, createGoldFoilMaterial } from '../../utils/tslShaders';

const BOX_DEF = GIFT_DEFINITIONS.find((g) => g.id === 'musicbox')!;

export function MusicBox() {
    const { gifts, activeFocus, inspectTableGift, musicBoxPlaying, toggleMusicBox, isInVR } = useScene();
    const { camera } = useThree();
    const status = gifts.musicbox;
    const isVisible = status === 'inspecting' || status === 'onTable';
    const isInspecting = status === 'inspecting';

    const rootRef = useRef<THREE.Group>(null);
    const carouselRef = useRef<THREE.Group>(null);
    const keyRef = useRef<THREE.Group>(null);
    const lidRef = useRef<THREE.Group>(null);

    const { step: stepRotation, wasDragged } = useInspectRotation({
        enabled: isInspecting && !isInVR,
        maxPitch: Math.PI * 0.35
    });
    const vrGrab = useVRGrab({
        enabled: isInVR && isVisible,
        holdDistance: 0.16,
        holdOffsetY: -0.07
    });
    const inspectQuat = useMemo(() => new THREE.Quaternion(), []);
    const inspectEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);

    const woodMat = useMemo(
        () => createCabinWoodMaterial({ baseHex: '#5c2618', darkHex: '#2c1009', plankScale: 10.0, roughnessBase: 0.3 }),
        []
    );
    const goldMat = useMemo(() => createGoldFoilMaterial(), []);
    const bodyGeo = useMemo(() => createRoundedBox(0.24, 0.125, 0.2, 4, 0.016), []);
    const lidGeo = useMemo(() => createRoundedBox(0.244, 0.026, 0.204, 4, 0.01), []);
    const miniStarGeo = useMemo(() => createFivePointStarGeometry(0.02, 0.008, 0.005), []);

    useEffect(() => {
        return () => {
            woodMat.dispose();
            goldMat.dispose();
            bodyGeo.dispose();
            lidGeo.dispose();
            miniStarGeo.dispose();
        };
    }, [woodMat, goldMat, bodyGeo, lidGeo, miniStarGeo]);

    const tempPos = useMemo(() => new THREE.Vector3(), []);
    const tempDir = useMemo(() => new THREE.Vector3(), []);
    const uprightQuat = useMemo(() => new THREE.Quaternion(), []);

    useFrame((_, delta) => {
        const dt = Math.min(delta, 0.05);
        if (!rootRef.current || !isVisible) return;

        const grabbedInVR = vrGrab.updateGrab(rootRef.current, dt);
        if (grabbedInVR) {
            const s = THREE.MathUtils.lerp(rootRef.current.scale.x, 0.92, dt * 8);
            rootRef.current.scale.setScalar(s);
        } else {
            const rot = stepRotation(dt);
            if (isInspecting && !isInVR) {
                camera.getWorldDirection(tempDir);
                tempPos.copy(camera.position).addScaledVector(tempDir, 0.86);
                tempPos.y -= 0.17;
                rootRef.current.position.lerp(tempPos, dt * 7);
                const s = THREE.MathUtils.lerp(rootRef.current.scale.x, 1.0, dt * 7);
                rootRef.current.scale.setScalar(s);

                inspectEuler.set(rot.x, rot.y, 0, 'YXZ');
                inspectQuat.setFromEuler(inspectEuler);
                rootRef.current.quaternion.slerp(inspectQuat, dt * 9);
            } else {
                tempPos.set(BOX_DEF.tablePosition[0], BOX_DEF.tablePosition[1] + 0.01, BOX_DEF.tablePosition[2]);
                rootRef.current.position.lerp(tempPos, dt * 6);
                const s = THREE.MathUtils.lerp(rootRef.current.scale.x, 0.72, dt * 6);
                rootRef.current.scale.setScalar(s);
                rootRef.current.quaternion.slerp(uprightQuat, dt * 6);
            }
        }

        if (lidRef.current) {
            const targetLid = musicBoxPlaying || isInspecting ? -1.42 : 0;
            lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, targetLid, dt * 5);
        }

        if (musicBoxPlaying) {
            if (carouselRef.current) {
                carouselRef.current.rotation.y += dt * 1.15;
            }
            if (keyRef.current) {
                keyRef.current.rotation.x += dt * 2.2;
            }
        }
    });

    if (!isVisible) return null;

    return (
        <group
            ref={rootRef}
            position={[BOX_DEF.treePosition[0], BOX_DEF.treePosition[1] + 0.3, BOX_DEF.treePosition[2]]}
            scale={0.1}
            onPointerDown={(e) => {
                if (isInVR) {
                    vrGrab.onPointerDown(e, rootRef.current);
                }
            }}
            onPointerUp={(e) => {
                if (isInVR) {
                    const quickTap = vrGrab.wasQuickTap();
                    vrGrab.onPointerUp(e);
                    if (quickTap) {
                        toggleMusicBox();
                    }
                }
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (isInVR) return;
                if (status === 'onTable' && !activeFocus) {
                    inspectTableGift('musicbox');
                    return;
                }
                if (isInspecting && !wasDragged()) {
                    toggleMusicBox();
                }
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                if ((status === 'onTable' && !activeFocus) || isInspecting) {
                    document.body.style.cursor = 'pointer';
                }
            }}
            onPointerOut={() => {
                document.body.style.cursor = 'auto';
            }}
        >
            {/* Rounded Lacquered Wooden Box Body */}
            <mesh position={[0, 0.072, 0]} geometry={bodyGeo} material={woodMat} castShadow receiveShadow />
            {/* 4 Brass Ball Feet */}
            {[
                [-0.095, -0.078],
                [0.095, -0.078],
                [-0.095, 0.078],
                [0.095, 0.078]
            ].map(([fx, fz], idx) => (
                <mesh key={idx} position={[fx, 0.012, fz]} material={goldMat} castShadow>
                    <sphereGeometry args={[0.014, 12, 12]} />
                </mesh>
            ))}
            {/* Front Brass Clasp */}
            <mesh position={[0, 0.125, 0.102]} material={goldMat}>
                <sphereGeometry args={[0.011, 12, 12]} />
            </mesh>
            {/* Velvet Interior Deck */}
            <mesh position={[0, 0.136, 0]}>
                <boxGeometry args={[0.206, 0.008, 0.166]} />
                <meshStandardMaterial color="#7f1d1d" roughness={0.9} />
            </mesh>

            {/* Spinning Golden Christmas Carousel */}
            <group ref={carouselRef} position={[0, 0.144, 0]}>
                {/* Brass Disc */}
                <mesh material={goldMat}>
                    <cylinderGeometry args={[0.068, 0.068, 0.01, 24]} />
                </mesh>
                {/* Miniature Golden Christmas Tree */}
                <mesh position={[0, 0.042, 0]} material={goldMat}>
                    <coneGeometry args={[0.045, 0.07, 16]} />
                </mesh>
                <mesh position={[0, 0.084, 0]} material={goldMat}>
                    <coneGeometry args={[0.032, 0.058, 16]} />
                </mesh>
                {/* 5-Pointed Star Topper */}
                <mesh position={[0, 0.128, 0]} geometry={miniStarGeo}>
                    <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} metalness={0.8} roughness={0.2} />
                </mesh>
                {/* Orbiting Miniature Musical Ornaments */}
                {[0, 2.09, 4.18].map((ang, i) => (
                    <mesh
                        key={i}
                        position={[Math.cos(ang) * 0.052, 0.025, Math.sin(ang) * 0.052]}
                        material={goldMat}
                    >
                        <sphereGeometry args={[0.01, 12, 12]} />
                    </mesh>
                ))}
            </group>

            {/* Dual Brass Rear Hinges mounted on Back Wall of Box Body (connected seamlessly to Lid) */}
            {[-0.068, 0.068].map((hx, idx) => (
                <group key={idx} position={[hx, 0.135, -0.101]}>
                    {/* Lower brass hinge plate screwed to back wall */}
                    <mesh position={[0, -0.015, 0.001]} material={goldMat}>
                        <boxGeometry args={[0.026, 0.026, 0.005]} />
                    </mesh>
                    {/* Cylindrical brass hinge knuckle barrel centered directly on the lid pivot axis */}
                    <mesh rotation={[0, 0, Math.PI / 2]} material={goldMat}>
                        <cylinderGeometry args={[0.006, 0.006, 0.03, 12]} />
                    </mesh>
                </group>
            ))}

            {/* Hinged Rounded Wooden Lid (pivots directly around the brass hinge barrel axis) */}
            <group ref={lidRef} position={[0, 0.135, -0.101]}>
                {/* Upper brass hinge plates attached to the lid so they rotate cleanly together */}
                {[-0.068, 0.068].map((hx, idx) => (
                    <mesh key={idx} position={[hx, 0.013, 0.001]} material={goldMat}>
                        <boxGeometry args={[0.026, 0.022, 0.005]} />
                    </mesh>
                ))}
                <mesh position={[0, 0.012, 0.101]} geometry={lidGeo} material={woodMat} castShadow />
                <mesh position={[0, 0.026, 0.101]} material={goldMat}>
                    <boxGeometry args={[0.14, 0.004, 0.1]} />
                </mesh>
            </group>

            {/* Brass Winding Key on Right Side */}
            <group ref={keyRef} position={[0.135, 0.065, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]} material={goldMat}>
                    <cylinderGeometry args={[0.007, 0.007, 0.03, 8]} />
                </mesh>
                <mesh position={[0.018, 0.012, 0]} material={goldMat}>
                    <torusGeometry args={[0.012, 0.0035, 6, 12]} />
                </mesh>
                <mesh position={[0.018, -0.012, 0]} material={goldMat}>
                    <torusGeometry args={[0.012, 0.0035, 6, 12]} />
                </mesh>
            </group>
        </group>
    );
}
