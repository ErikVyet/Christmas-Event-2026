import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GIFT_DEFINITIONS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import type { GiftDefinition } from '../../interfaces/scene.interface';
import { createRoundedBox } from '../../utils/proceduralGeometries';
import { createWrappingPaperMaterial } from '../../utils/tslShaders';

function SingleGiftBox({ def }: { def: GiftDefinition }) {
    const { gifts, activeFocus, openGift } = useScene();
    const status = gifts[def.id];
    const [hovered, setHovered] = useState(false);

    const groupRef = useRef<THREE.Group>(null);
    const lidRef = useRef<THREE.Group>(null);
    const outlineMatRef = useRef<THREE.MeshBasicMaterial>(null);
    const openProgress = useRef(0);

    const [bw, bh, bd] = def.size;
    const wallT = 0.022; // box wall thickness for a true hollow cavity
    const lidH = 0.062;
    const lidTopT = 0.018;
    const lidW = bw + 0.03;
    const lidD = bd + 0.03;
    const ribbonW = 0.048;

    // Hollow base walls (5 panels: bottom + 4 side walls)
    const bottomGeo = useMemo(() => createRoundedBox(bw, wallT, bd, 2, 0.006), [bw, bd]);
    const frontBackWallGeo = useMemo(() => createRoundedBox(bw, bh, wallT, 3, 0.008), [bw, bh]);
    const leftRightWallGeo = useMemo(() => createRoundedBox(wallT, bh, bd - wallT * 1.4, 3, 0.008), [bh, bd]);

    // Hollow lid (top cap + 4 shallow skirt walls)
    const lidTopGeo = useMemo(() => createRoundedBox(lidW, lidTopT, lidD, 3, 0.008), [lidW, lidD]);
    const lidFrontBackGeo = useMemo(() => createRoundedBox(lidW, lidH, wallT * 0.85, 2, 0.006), [lidW]);
    const lidLeftRightGeo = useMemo(() => createRoundedBox(wallT * 0.85, lidH, lidD - wallT, 2, 0.006), [lidD]);

    // Ribbons on outer side walls only (leaving top of base completely open & hollow!)
    const sideRibbonFBGeo = useMemo(() => createRoundedBox(ribbonW, bh + 0.004, 0.008, 2, 0.003), [bh]);
    const sideRibbonLRGeo = useMemo(() => createRoundedBox(0.008, bh + 0.004, ribbonW, 2, 0.003), [bh]);
    const lidRibbonXGeo = useMemo(() => createRoundedBox(lidW + 0.008, lidTopT + 0.006, ribbonW, 2, 0.004), [lidW]);
    const lidRibbonZGeo = useMemo(() => createRoundedBox(ribbonW, lidTopT + 0.006, lidD + 0.008, 2, 0.004), [lidD]);

    // Inverted-hull silhouette outline geometry (shown pulsing gently ONLY while unopened)
    const outlineGeo = useMemo(
        () => createRoundedBox(bw + 0.05, bh + lidH * 0.72 + 0.042, bd + 0.05, 3, 0.02),
        [bw, bh, bd]
    );

    const paperMat = useMemo(() => createWrappingPaperMaterial(def.boxColor), [def.boxColor]);
    const innerCardboardMat = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: '#d6c3a5',
                roughness: 0.92,
                metalness: 0.0
            }),
        []
    );
    const ribbonMat = useMemo(
        () =>
            new THREE.MeshStandardMaterial({
                color: def.ribbonColor,
                roughness: 0.24,
                metalness: 0.45
            }),
        [def.ribbonColor]
    );

    useEffect(() => {
        return () => {
            bottomGeo.dispose();
            frontBackWallGeo.dispose();
            leftRightWallGeo.dispose();
            lidTopGeo.dispose();
            lidFrontBackGeo.dispose();
            lidLeftRightGeo.dispose();
            sideRibbonFBGeo.dispose();
            sideRibbonLRGeo.dispose();
            lidRibbonXGeo.dispose();
            lidRibbonZGeo.dispose();
            outlineGeo.dispose();
            paperMat.dispose();
            innerCardboardMat.dispose();
            ribbonMat.dispose();
        };
    }, [
        bottomGeo, frontBackWallGeo, leftRightWallGeo,
        lidTopGeo, lidFrontBackGeo, lidLeftRightGeo,
        sideRibbonFBGeo, sideRibbonLRGeo, lidRibbonXGeo, lidRibbonZGeo, outlineGeo,
        paperMat, innerCardboardMat, ribbonMat
    ]);

    useFrame(({ clock }, delta) => {
        const dt = Math.min(delta, 0.05);
        const isOpen = status !== 'closed';
        const targetOpen = isOpen ? 1 : 0;
        openProgress.current = THREE.MathUtils.lerp(openProgress.current, targetOpen, dt * 6.5);

        // Gentle pulsing outline opacity for unopened gift boxes
        if (outlineMatRef.current && status === 'closed') {
            const t = clock.getElapsedTime();
            const pulse = Math.sin(t * 3.2 + def.treePosition[0]) * 0.28 + 0.54;
            outlineMatRef.current.opacity = hovered && !activeFocus ? 0.92 : pulse;
        }

        if (lidRef.current) {
            const p = openProgress.current;
            // Smooth parabolic lift & set the lid down flat on the floor beside the box
            const closedY = bh / 2 + lidH * 0.22;
            const floorY = -bh / 2 + lidH / 2 + 0.004;
            const liftArc = Math.sin(p * Math.PI) * 0.22;
            const sideSign = def.id === 'card' ? -1 : 1;
            const sideOffsetX = sideSign * (bw * 0.88 + 0.06);
            const sideOffsetZ = bd * 0.14;

            lidRef.current.position.x = p * sideOffsetX;
            lidRef.current.position.y = THREE.MathUtils.lerp(closedY, floorY, p) + liftArc;
            lidRef.current.position.z = p * sideOffsetZ;
            lidRef.current.rotation.x = Math.sin(p * Math.PI) * -0.25;
            lidRef.current.rotation.y = p * 0.42;
            lidRef.current.rotation.z = Math.sin(p * Math.PI) * -0.18;
        }

        if (groupRef.current) {
            const hoverLift = hovered && status === 'closed' && !activeFocus ? 0.048 : 0;
            const targetY = def.treePosition[1] + hoverLift;
            groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, dt * 10);
            const targetScale = hovered && status === 'closed' && !activeFocus ? 1.055 : 1.0;
            const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, dt * 10);
            groupRef.current.scale.setScalar(s);
        }
    });

    const handleClick = (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (status === 'closed' && !activeFocus) {
            openGift(def.id);
        }
    };

    const innerW = bw - wallT * 2;
    const innerD = bd - wallT * 2;

    return (
        <group
            ref={groupRef}
            position={def.treePosition}
            rotation={[0, def.treeRotationY, 0]}
            onClick={handleClick}
            onPointerOver={(e) => {
                e.stopPropagation();
                if (status === 'closed' && !activeFocus) {
                    setHovered(true);
                    document.body.style.cursor = 'pointer';
                }
            }}
            onPointerOut={() => {
                setHovered(false);
                document.body.style.cursor = 'auto';
            }}
        >
            {/* Softly Pulsing Golden Outline (ONLY shown while gift box is unopened) */}
            {status === 'closed' && (
                <mesh position={[0, lidH * 0.24, 0]} geometry={outlineGeo}>
                    <meshBasicMaterial
                        ref={outlineMatRef}
                        color="#fde047"
                        side={THREE.BackSide}
                        transparent
                        opacity={0.55}
                        depthWrite={false}
                    />
                </mesh>
            )}

            {/* Hollow Gift Box Base (5 distinct outer walls) */}
            <mesh position={[0, -bh / 2 + wallT / 2, 0]} geometry={bottomGeo} material={paperMat} castShadow receiveShadow />
            <mesh position={[0, 0, bd / 2 - wallT / 2]} geometry={frontBackWallGeo} material={paperMat} castShadow receiveShadow />
            <mesh position={[0, 0, -bd / 2 + wallT / 2]} geometry={frontBackWallGeo} material={paperMat} castShadow receiveShadow />
            <mesh position={[-bw / 2 + wallT / 2, 0, 0]} geometry={leftRightWallGeo} material={paperMat} castShadow receiveShadow />
            <mesh position={[bw / 2 - wallT / 2, 0, 0]} geometry={leftRightWallGeo} material={paperMat} castShadow receiveShadow />

            {/* Warm Inner Cardboard Lining inside Hollow Cavity */}
            <mesh position={[0, -bh / 2 + wallT + 0.002, 0]} receiveShadow>
                <boxGeometry args={[innerW, 0.004, innerD]} />
                <meshStandardMaterial color="#b89f7d" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0, bd / 2 - wallT - 0.002]} material={innerCardboardMat} receiveShadow>
                <planeGeometry args={[innerW, bh - wallT]} />
            </mesh>
            <mesh position={[0, 0, -bd / 2 + wallT + 0.002]} rotation={[0, Math.PI, 0]} material={innerCardboardMat} receiveShadow>
                <planeGeometry args={[innerW, bh - wallT]} />
            </mesh>
            <mesh position={[-bw / 2 + wallT + 0.002, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={innerCardboardMat} receiveShadow>
                <planeGeometry args={[innerD, bh - wallT]} />
            </mesh>
            <mesh position={[bw / 2 - wallT - 0.002, 0, 0]} rotation={[0, -Math.PI / 2, 0]} material={innerCardboardMat} receiveShadow>
                <planeGeometry args={[innerD, bh - wallT]} />
            </mesh>

            {/* Crumpled Tissue Paper Liner at Bottom of Hollow Box */}
            <mesh position={[-innerW * 0.14, -bh / 2 + wallT + 0.025, innerD * 0.08]} rotation={[0.4, 0.6, 0.25]}>
                <dodecahedronGeometry args={[Math.min(innerW, innerD) * 0.22, 0]} />
                <meshStandardMaterial color="#fef3c7" roughness={0.92} />
            </mesh>
            <mesh position={[innerW * 0.15, -bh / 2 + wallT + 0.022, -innerD * 0.1]} rotation={[-0.3, 1.1, 0.4]}>
                <dodecahedronGeometry args={[Math.min(innerW, innerD) * 0.19, 0]} />
                <meshStandardMaterial color="#fffbeb" roughness={0.92} />
            </mesh>

            {/* Outer Vertical Satin Ribbons (on 4 outer walls only — top remains open!) */}
            <mesh position={[0, 0, bd / 2 + 0.003]} geometry={sideRibbonFBGeo} material={ribbonMat} castShadow />
            <mesh position={[0, 0, -bd / 2 - 0.003]} geometry={sideRibbonFBGeo} material={ribbonMat} castShadow />
            <mesh position={[-bw / 2 - 0.003, 0, 0]} geometry={sideRibbonLRGeo} material={ribbonMat} castShadow />
            <mesh position={[bw / 2 + 0.003, 0, 0]} geometry={sideRibbonLRGeo} material={ribbonMat} castShadow />

            {/* Animated Hollow Lid (lifts off and sets down flat on the floor beside the box) */}
            <group ref={lidRef} position={[0, bh / 2 + lidH * 0.22, 0]}>
                <group position={[0, 0, 0]}>
                    {/* Lid Top Cap */}
                    <mesh position={[0, lidH / 2 - lidTopT / 2, 0]} geometry={lidTopGeo} material={paperMat} castShadow receiveShadow />
                    {/* Lid Underside Cardboard Lining */}
                    <mesh position={[0, lidH / 2 - lidTopT - 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} material={innerCardboardMat}>
                        <planeGeometry args={[lidW - wallT * 2, lidD - wallT * 2]} />
                    </mesh>
                    {/* 4 Shallow Lid Skirt Walls */}
                    <mesh position={[0, 0, lidD / 2 - wallT * 0.42]} geometry={lidFrontBackGeo} material={paperMat} castShadow />
                    <mesh position={[0, 0, -lidD / 2 + wallT * 0.42]} geometry={lidFrontBackGeo} material={paperMat} castShadow />
                    <mesh position={[-lidW / 2 + wallT * 0.42, 0, 0]} geometry={lidLeftRightGeo} material={paperMat} castShadow />
                    <mesh position={[lidW / 2 - wallT * 0.42, 0, 0]} geometry={lidLeftRightGeo} material={paperMat} castShadow />

                    {/* Lid Ribbons */}
                    <mesh position={[0, lidH / 2 - lidTopT / 2 + 0.002, 0]} geometry={lidRibbonXGeo} material={ribbonMat} />
                    <mesh position={[0, lidH / 2 - lidTopT / 2 + 0.002, 0]} geometry={lidRibbonZGeo} material={ribbonMat} />

                    {/* 4 Sculpted Satin Bow Loops */}
                    {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
                        <group key={i} rotation={[0, ang + Math.PI / 4, 0]}>
                            <mesh
                                position={[0.046, lidH / 2 + 0.028, 0]}
                                rotation={[0.22, 0, -0.52]}
                                scale={[1.15, 0.78, 0.55]}
                                material={ribbonMat}
                                castShadow
                            >
                                <torusGeometry args={[0.04, 0.012, 12, 22]} />
                            </mesh>
                        </group>
                    ))}
                    {/* Center Ribbon Knot */}
                    <mesh position={[0, lidH / 2 + 0.018, 0]} scale={[1.1, 0.8, 1.1]} material={ribbonMat}>
                        <sphereGeometry args={[0.024, 14, 14]} />
                    </mesh>
                    {/* Small Cream Gift Tag */}
                    <mesh position={[0.075, lidH / 2 + 0.006, 0.055]} rotation={[-Math.PI / 2, 0, 0.45]}>
                        <boxGeometry args={[0.072, 0.042, 0.004]} />
                        <meshStandardMaterial color="#fef3c7" roughness={0.75} />
                    </mesh>
                </group>
            </group>
        </group>
    );
}

export function GiftBoxes() {
    return (
        <group>
            {GIFT_DEFINITIONS.map((def) => (
                <SingleGiftBox key={def.id} def={def} />
            ))}
        </group>
    );
}
