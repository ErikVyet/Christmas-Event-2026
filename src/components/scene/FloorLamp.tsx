import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useScene } from '../../contexts/SceneContext';
import { createGoldFoilMaterial } from '../../utils/tslShaders';

/**
 * Classic turned antique brass floor lamp standing in the cozy corner beside the fireplace.
 * Click anywhere on the lamp to toggle its warm light ON / OFF.
 */
export function FloorLamp() {
    const { lampOn, toggleLamp, activeFocus } = useScene();
    const [hovered, setHovered] = useState(false);

    const lightRef = useRef<THREE.PointLight>(null);
    const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const shadeMatRef = useRef<THREE.MeshStandardMaterial>(null);
    const chainRef = useRef<THREE.Group>(null);
    const pullAnim = useRef(0);
    const prevLampOn = useRef(lampOn);

    const brassMat = useMemo(() => createGoldFoilMaterial(), []);

    // Ornate Lathe-turned brass base pedestal
    const baseGeo = useMemo(() => {
        const pts = [
            new THREE.Vector2(0.0, 0.0),
            new THREE.Vector2(0.21, 0.0),
            new THREE.Vector2(0.21, 0.018),
            new THREE.Vector2(0.185, 0.036),
            new THREE.Vector2(0.145, 0.052),
            new THREE.Vector2(0.11, 0.075),
            new THREE.Vector2(0.055, 0.115),
            new THREE.Vector2(0.036, 0.155),
            new THREE.Vector2(0.022, 0.18)
        ];
        return new THREE.LatheGeometry(pts, 32);
    }, []);

    // Subtle pleated fabric drum/bell lampshade
    const shadeGeo = useMemo(() => {
        const geo = new THREE.CylinderGeometry(0.175, 0.285, 0.36, 36, 1, true);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const ang = Math.atan2(z, x);
            const r = Math.hypot(x, z);
            const pleat = Math.sin(ang * 24) * 0.0055;
            pos.setXYZ(i, Math.cos(ang) * (r + pleat), y, Math.sin(ang) * (r + pleat));
        }
        geo.computeVertexNormals();
        return geo;
    }, []);

    useEffect(() => {
        return () => {
            brassMat.dispose();
            baseGeo.dispose();
            shadeGeo.dispose();
        };
    }, [brassMat, baseGeo, shadeGeo]);

    useFrame(({ clock }, delta) => {
        const dt = Math.min(delta, 0.05);
        if (prevLampOn.current !== lampOn) {
            prevLampOn.current = lampOn;
            pullAnim.current = 1.0;
        }
        pullAnim.current = Math.max(0, pullAnim.current - dt * 5.5);

        if (chainRef.current) {
            const pullDrop = Math.sin(pullAnim.current * Math.PI) * 0.035;
            chainRef.current.position.y = 1.41 - pullDrop;
            chainRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 14) * pullAnim.current * 0.14;
        }

        const targetIntensity = lampOn ? 3.2 : 0;
        if (lightRef.current) {
            lightRef.current.intensity = THREE.MathUtils.lerp(lightRef.current.intensity, targetIntensity, dt * 10);
        }
        if (bulbMatRef.current) {
            bulbMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
                bulbMatRef.current.emissiveIntensity,
                lampOn ? 3.2 : 0,
                dt * 10
            );
        }
        if (shadeMatRef.current) {
            shadeMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
                shadeMatRef.current.emissiveIntensity,
                lampOn ? 0.65 : hovered ? 0.08 : 0.0,
                dt * 10
            );
        }
    });

    return (
        <group
            position={[-2.48, 0, -2.55]}
            onClick={(e) => {
                e.stopPropagation();
                if (!activeFocus) {
                    toggleLamp();
                }
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                if (!activeFocus) {
                    setHovered(true);
                    document.body.style.cursor = 'pointer';
                }
            }}
            onPointerOut={() => {
                setHovered(false);
                document.body.style.cursor = 'auto';
            }}
        >
            {/* Turned Antique Brass Base */}
            <mesh geometry={baseGeo} material={brassMat} castShadow receiveShadow />

            {/* Tall Slender Brass Stem */}
            <mesh position={[0, 0.92, 0]} material={brassMat} castShadow>
                <cylinderGeometry args={[0.017, 0.022, 1.56, 18]} />
            </mesh>

            {/* Decorative Mid-Pole Brass Collars */}
            {[0.58, 1.18, 1.52].map((cy, idx) => (
                <mesh key={idx} position={[0, cy, 0]} material={brassMat}>
                    <sphereGeometry args={[0.032, 16, 16]} />
                </mesh>
            ))}

            {/* Brass Harp & Top Finial */}
            <mesh position={[0, 1.9, 0]} material={brassMat}>
                <sphereGeometry args={[0.022, 14, 14]} />
            </mesh>
            <mesh position={[0, 1.84, 0]} material={brassMat}>
                <cylinderGeometry args={[0.008, 0.012, 0.1, 10]} />
            </mesh>

            {/* Pull-Chain Switch Cord & Brass Tassel */}
            <group ref={chainRef} position={[0.06, 1.41, 0.04]}>
                <mesh position={[0, 0.06, 0]} material={brassMat}>
                    <cylinderGeometry args={[0.0025, 0.0025, 0.16, 6]} />
                </mesh>
                <mesh position={[0, -0.025, 0]} material={brassMat}>
                    <sphereGeometry args={[0.011, 10, 10]} />
                </mesh>
            </group>

            {/* Warm Glowing Edison Bulb */}
            <mesh position={[0, 1.65, 0]}>
                <sphereGeometry args={[0.042, 16, 16]} />
                <meshStandardMaterial
                    ref={bulbMatRef}
                    color="#fff8e1"
                    emissive="#ffd27d"
                    emissiveIntensity={3.2}
                    roughness={0.2}
                />
            </mesh>

            {/* Pleated Warm Linen Lampshade */}
            <mesh position={[0, 1.68, 0]} geometry={shadeGeo} castShadow>
                <meshStandardMaterial
                    ref={shadeMatRef}
                    color="#f5e6cc"
                    emissive="#ffbe6b"
                    emissiveIntensity={0.65}
                    roughness={0.86}
                    metalness={0.0}
                    side={THREE.DoubleSide}
                />
            </mesh>

            {/* Top & Bottom Gold Trim Rings on Shade */}
            <mesh position={[0, 1.86, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
                <torusGeometry args={[0.175, 0.007, 8, 32]} />
            </mesh>
            <mesh position={[0, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
                <torusGeometry args={[0.285, 0.008, 8, 36]} />
            </mesh>

            {/* Warm Cozy Corner Point Light */}
            <pointLight
                ref={lightRef}
                position={[0, 1.56, 0.05]}
                color="#ffc982"
                intensity={3.2}
                distance={6.8}
                decay={1.8}
            />
        </group>
    );
}
