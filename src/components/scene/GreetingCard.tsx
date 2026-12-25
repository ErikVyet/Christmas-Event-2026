import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GIFT_DEFINITIONS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { useInspectRotation } from '../../hooks/useInspectRotation';
import { useVRGrab } from '../../hooks/useVRGrab';
import { audioEngine } from '../../utils/audioEngine';
import { createNotePaperTexture } from '../../utils/notePaperTexture';
import { createGoldFoilMaterial, createNotePaperMaterial } from '../../utils/tslShaders';

const CARD_DEF = GIFT_DEFINITIONS.find((g) => g.id === 'card')!;

export function GreetingCard() {
    const { gifts, activeFocus, cardOpened, setCardOpened, greetingText, inspectTableGift, isInVR } = useScene();
    const { camera, pointer } = useThree();
    const status = gifts.card;
    const isVisible = status === 'inspecting' || status === 'onTable';
    const isInspecting = status === 'inspecting';

    // Track whether the greeting card has already been opened once;
    // on subsequent table pickups, only the Note Paper lifts up while the Card stays on the table!
    const hasBeenOpenedOnce = useRef(false);
    useEffect(() => {
        if (cardOpened) {
            hasBeenOpenedOnce.current = true;
        }
    }, [cardOpened]);

    const cardRootRef = useRef<THREE.Group>(null);
    const coverHingeRef = useRef<THREE.Group>(null);
    const paperGroupRef = useRef<THREE.Group>(null);
    const openAnim = useRef(0);
    const paperAnim = useRef(0);

    const { step: stepRotation, wasDragged } = useInspectRotation({
        enabled: isInspecting && !isInVR,
        maxPitch: Math.PI * 0.35
    });
    const vrPaperGrab = useVRGrab({
        enabled: isInVR && isVisible,
        holdDistance: 0.24,
        holdOffsetY: 0.02,
        onGrabStart: () => {
            hasBeenOpenedOnce.current = true;
            audioEngine.playPaperRustle();
        }
    });

    const treeIconTex = useLoader(THREE.TextureLoader, '/images/christmas-tree.png');
    const goldMat = useMemo(() => createGoldFoilMaterial(), []);

    // Regenerate note paper CanvasTexture whenever customizable greetingText changes
    const noteTex = useMemo(() => createNotePaperTexture(greetingText), [greetingText]);
    const { material: noteMat, uniforms: paperUniforms } = useMemo(
        () => createNotePaperMaterial(noteTex),
        [noteTex]
    );

    useEffect(() => {
        return () => {
            noteTex.dispose();
            noteMat.dispose();
        };
    }, [noteTex, noteMat]);

    useEffect(() => {
        return () => {
            goldMat.dispose();
        };
    }, [goldMat]);

    const tempPos = useMemo(() => new THREE.Vector3(), []);
    const tempDir = useMemo(() => new THREE.Vector3(), []);
    const targetQuat = useMemo(() => new THREE.Quaternion(), []);
    const rotQuat = useMemo(() => new THREE.Quaternion(), []);
    const rotEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);
    const cardTableQuat = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.2)), []);
    const paperTableQuat = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -0.06)), []);

    useFrame((_, delta) => {
        const dt = Math.min(delta, 0.05);
        if (!isVisible) return;

        const rot = stepRotation(dt);
        rotEuler.set(rot.x, rot.y, 0, 'YXZ');
        rotQuat.setFromEuler(rotEuler);

        const noteOnlyMode = isInspecting && hasBeenOpenedOnce.current && !cardOpened;
        const cardIsHeld = isInspecting && !noteOnlyMode;
        const paperIsHeld = isInspecting && (cardOpened || noteOnlyMode);

        // 1. Greeting Card positioning (held only on first open; stays peacefully on table on re-inspect)
        if (cardRootRef.current) {
            if (cardIsHeld) {
                camera.getWorldDirection(tempDir);
                tempPos.copy(camera.position).addScaledVector(tempDir, 1.08);
                cardRootRef.current.position.lerp(tempPos, dt * 7);

                targetQuat.copy(camera.quaternion).multiply(rotQuat);
                cardRootRef.current.quaternion.slerp(targetQuat, dt * 7);
                const s = THREE.MathUtils.lerp(cardRootRef.current.scale.x, 1.0, dt * 7);
                cardRootRef.current.scale.setScalar(s);
            } else {
                tempPos.set(CARD_DEF.tablePosition[0] - 0.1, CARD_DEF.tablePosition[1] + 0.012, CARD_DEF.tablePosition[2] + 0.02);
                cardRootRef.current.position.lerp(tempPos, dt * 6);
                cardRootRef.current.quaternion.slerp(cardTableQuat, dt * 6);
                const s = THREE.MathUtils.lerp(cardRootRef.current.scale.x, 0.54, dt * 6);
                cardRootRef.current.scale.setScalar(s);
            }
        }

        // Card cover hinge animation (in VR, tapping the card opens/closes it right on the table!)
        const targetOpen = (cardIsHeld && cardOpened) || (isInVR && cardOpened) ? 1 : 0;
        openAnim.current = THREE.MathUtils.lerp(openAnim.current, targetOpen, dt * 5.5);
        if (coverHingeRef.current) {
            coverHingeRef.current.rotation.y = -openAnim.current * 2.55;
        }

        // 2. Note Paper positioning & TSL physics (supports physical VR hand grab!)
        if (paperGroupRef.current) {
            const grabbedPaperInVR = vrPaperGrab.updateGrab(paperGroupRef.current, dt);
            if (grabbedPaperInVR) {
                paperGroupRef.current.visible = true;
                paperAnim.current = THREE.MathUtils.lerp(paperAnim.current, 1, dt * 6);
                paperUniforms.unfurl.value = 1.0;
                paperUniforms.flutterAmp.value = THREE.MathUtils.lerp(paperUniforms.flutterAmp.value, 1.0, dt * 6);
                paperUniforms.tilt.value.set(0, 0);
                const ps = THREE.MathUtils.lerp(paperGroupRef.current.scale.x, 0.92, dt * 8);
                paperGroupRef.current.scale.setScalar(ps);
            } else if (paperIsHeld && !isInVR) {
                paperGroupRef.current.visible = true;
                paperAnim.current = THREE.MathUtils.lerp(paperAnim.current, 1, dt * 5.2);

                paperUniforms.unfurl.value = paperAnim.current;
                paperUniforms.flutterAmp.value = THREE.MathUtils.lerp(paperUniforms.flutterAmp.value, 1.0, dt * 6);
                paperUniforms.tilt.value.set(
                    THREE.MathUtils.lerp(paperUniforms.tilt.value.x, pointer.x * 0.75, dt * 5),
                    THREE.MathUtils.lerp(paperUniforms.tilt.value.y, pointer.y * 0.75, dt * 5)
                );

                camera.getWorldDirection(tempDir);
                const dist = noteOnlyMode ? 0.86 : 0.92;
                tempPos.copy(camera.position).addScaledVector(tempDir, dist);
                paperGroupRef.current.position.lerp(tempPos, dt * 7);

                targetQuat.copy(camera.quaternion).multiply(rotQuat);
                paperGroupRef.current.quaternion.slerp(targetQuat, dt * 7);
                const ps = THREE.MathUtils.lerp(paperGroupRef.current.scale.x, 1.0, dt * 7);
                paperGroupRef.current.scale.setScalar(ps);
            } else if (status === 'onTable') {
                // Resting completely flat & still beside the closed card on the table (zero flutter!)
                paperGroupRef.current.visible = true;
                paperAnim.current = 1;
                paperUniforms.unfurl.value = 1.0;
                paperUniforms.flutterAmp.value = THREE.MathUtils.lerp(paperUniforms.flutterAmp.value, 0.0, dt * 10);
                paperUniforms.tilt.value.set(0, 0);

                tempPos.set(CARD_DEF.tablePosition[0] + 0.16, CARD_DEF.tablePosition[1] + 0.014, CARD_DEF.tablePosition[2] + 0.01);
                paperGroupRef.current.position.lerp(tempPos, dt * 6);
                paperGroupRef.current.quaternion.slerp(paperTableQuat, dt * 6);
                const ps = THREE.MathUtils.lerp(paperGroupRef.current.scale.x, 0.52, dt * 6);
                paperGroupRef.current.scale.setScalar(ps);
            } else {
                // Card is being inspected closed for the first time — paper hidden inside until user opens card
                paperGroupRef.current.visible = false;
                paperAnim.current = 0;
                paperUniforms.unfurl.value = 0.0;
                paperUniforms.flutterAmp.value = 0.0;
                if (cardRootRef.current) {
                    paperGroupRef.current.position.copy(cardRootRef.current.position);
                    paperGroupRef.current.scale.setScalar(0.45);
                }
            }
        }
    });

    if (!isVisible) return null;

    const cardW = 0.34;
    const cardH = 0.44;
    const cardD = 0.008;

    const handleCardClick = (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (isInVR) {
            setCardOpened(!cardOpened);
            audioEngine.playPaperRustle();
            return;
        }
        if (status === 'onTable' && !activeFocus) {
            inspectTableGift('card');
            audioEngine.playPaperRustle();
            return;
        }
        if (isInspecting && !wasDragged() && !cardOpened && !hasBeenOpenedOnce.current) {
            setCardOpened(true);
            audioEngine.playPaperRustle();
        }
    };

    const handlePaperClick = (e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        if (status === 'onTable' && !activeFocus) {
            inspectTableGift('card');
            audioEngine.playPaperRustle();
        }
    };

    return (
        <>
            {/* Independent Greeting Card Group */}
            <group
                ref={cardRootRef}
                position={[CARD_DEF.treePosition[0], CARD_DEF.treePosition[1] + 0.3, CARD_DEF.treePosition[2]]}
                scale={0.1}
                onClick={handleCardClick}
                onPointerOver={(e) => {
                    e.stopPropagation();
                    if ((status === 'onTable' && !activeFocus) || (isInspecting && !cardOpened && !hasBeenOpenedOnce.current)) {
                        document.body.style.cursor = 'pointer';
                    }
                }}
                onPointerOut={() => {
                    document.body.style.cursor = 'auto';
                }}
            >
                {/* Back Half of Greeting Card */}
                <mesh castShadow receiveShadow>
                    <boxGeometry args={[cardW, cardH, cardD]} />
                    <meshStandardMaterial color="#8f1722" roughness={0.55} metalness={0.1} />
                </mesh>
                {/* Inner Cream Page */}
                <mesh position={[0, 0, cardD / 2 + 0.001]}>
                    <planeGeometry args={[cardW - 0.025, cardH - 0.025]} />
                    <meshStandardMaterial color="#fdf6e3" roughness={0.88} />
                </mesh>

                {/* Front Cover Hinged on Left Spine */}
                <group ref={coverHingeRef} position={[-cardW / 2, 0, cardD]}>
                    <group position={[cardW / 2, 0, 0]}>
                        <mesh castShadow>
                            <boxGeometry args={[cardW, cardH, cardD]} />
                            <meshStandardMaterial color="#991b1b" roughness={0.48} metalness={0.12} />
                        </mesh>

                        {/* Gold Foil Border Frame (TSL) */}
                        <mesh position={[0, cardH / 2 - 0.018, cardD / 2 + 0.001]} material={goldMat}>
                            <boxGeometry args={[cardW - 0.024, 0.01, 0.002]} />
                        </mesh>
                        <mesh position={[0, -cardH / 2 + 0.018, cardD / 2 + 0.001]} material={goldMat}>
                            <boxGeometry args={[cardW - 0.024, 0.01, 0.002]} />
                        </mesh>
                        <mesh position={[-cardW / 2 + 0.018, 0, cardD / 2 + 0.001]} material={goldMat}>
                            <boxGeometry args={[0.01, cardH - 0.024, 0.002]} />
                        </mesh>
                        <mesh position={[cardW / 2 - 0.018, 0, cardD / 2 + 0.001]} material={goldMat}>
                            <boxGeometry args={[0.01, cardH - 0.024, 0.002]} />
                        </mesh>

                        {/* Cover Tree Artwork (public/images/christmas-tree.png) */}
                        <mesh position={[0, 0.03, cardD / 2 + 0.003]}>
                            <planeGeometry args={[0.2, 0.2]} />
                            <meshStandardMaterial map={treeIconTex} transparent roughness={0.4} />
                        </mesh>

                        {/* Gold Emblem Bar */}
                        <mesh position={[0, -0.12, cardD / 2 + 0.002]} material={goldMat}>
                            <boxGeometry args={[0.21, 0.026, 0.002]} />
                        </mesh>
                    </group>
                </group>
            </group>

            {/* Independent Christmas Note Paper Group (can be picked up on its own in 2D & physically grabbed in VR!) */}
            <group
                ref={paperGroupRef}
                visible={false}
                onPointerDown={(e) => {
                    if (isInVR) {
                        vrPaperGrab.onPointerDown(e, paperGroupRef.current);
                    }
                }}
                onPointerUp={(e) => {
                    if (isInVR) {
                        vrPaperGrab.onPointerUp(e);
                    }
                }}
                onClick={(e) => {
                    if (isInVR) return;
                    handlePaperClick(e);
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
                <mesh material={noteMat} castShadow>
                    <planeGeometry args={[0.38, 0.49, 24, 28]} />
                </mesh>
            </group>
        </>
    );
}
