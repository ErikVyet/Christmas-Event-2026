import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TIME_PRESETS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { createRoundedBox } from '../../utils/proceduralGeometries';
import { formatHour } from '../../utils/timeLighting';

function createButtonLabelTexture(
    label: string,
    active: boolean,
    accentHex = '#fbbf24',
    width = 256,
    height = 76
): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, width, height);

    // Rounded pill background
    ctx.fillStyle = active ? accentHex : 'rgba(22, 30, 46, 0.94)';
    ctx.beginPath();
    ctx.roundRect(4, 4, width - 8, height - 8, 16);
    ctx.fill();

    ctx.strokeStyle = active ? '#fef3c7' : 'rgba(253, 230, 138, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = active ? '#1c1917' : '#f8fafc';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

function VRButton3D({
    label,
    position,
    size = [0.22, 0.068],
    active = false,
    accentHex = '#fbbf24',
    onClick
}: {
    label: string;
    position: [number, number, number];
    size?: [number, number];
    active?: boolean;
    accentHex?: string;
    onClick: () => void;
}) {
    const [hovered, setHovered] = useState(false);
    const tex = useMemo(
        () => createButtonLabelTexture(label, active, accentHex),
        [label, active, accentHex]
    );

    useEffect(() => () => tex.dispose(), [tex]);

    return (
        <mesh
            position={position}
            scale={hovered ? 1.05 : 1}
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
            }}
            onPointerOut={() => setHovered(false)}
        >
            <planeGeometry args={size} />
            <meshBasicMaterial map={tex} transparent />
        </mesh>
    );
}

/**
 * Spatial 3D VR Menu Toggle Pill + Collapsible Spatial Control Panel.
 * Visible ONLY inside VR so both Controller & Hand Tracking users can adjust the cabin effortlessly.
 */
export function VRControlPanel() {
    const {
        isInVR,
        vrMenuOpen,
        toggleVRMenu,
        timeOfDay,
        setTimeOfDay,
        outdoorSnowIntensity,
        setOutdoorSnowIntensity,
        isMuted,
        toggleMute,
        lampOn,
        toggleLamp,
        curtainsClosed,
        toggleCurtains,
        resetVRToSofa,
        exitVR,
        stats
    } = useScene();

    const { camera } = useThree();
    const panelRef = useRef<THREE.Group>(null);
    const pillRef = useRef<THREE.Group>(null);
    const backdropGeo = useMemo(() => createRoundedBox(1.04, 0.66, 0.024, 3, 0.012), []);

    const headerTex = useMemo(
        () =>
            createButtonLabelTexture(
                `Christmas Cabin VR  •  ${formatHour(timeOfDay)}  •  ${stats.fps} FPS`,
                false,
                '#fbbf24',
                640,
                72
            ),
        [timeOfDay, stats.fps]
    );

    useEffect(() => () => backdropGeo.dispose(), [backdropGeo]);
    useEffect(() => () => headerTex.dispose(), [headerTex]);

    const tempHeadPos = useMemo(() => new THREE.Vector3(), []);
    const tempDir = useMemo(() => new THREE.Vector3(), []);
    const panelPlacedForOpen = useRef(false);

    // Place the Spatial 3D Control Panel squarely in front of the user's WORLD head position & gaze
    // when opened (using camera.getWorldPosition so XROrigin offset is properly respected!)
    useFrame(({ clock }) => {
        camera.getWorldPosition(tempHeadPos);

        if (pillRef.current) {
            pillRef.current.position.y = 0.72 + Math.sin(clock.getElapsedTime() * 2.1) * 0.014;
            pillRef.current.lookAt(tempHeadPos.x, pillRef.current.position.y, tempHeadPos.z);
        }

        if (!vrMenuOpen) {
            panelPlacedForOpen.current = false;
            return;
        }

        if (panelRef.current && !panelPlacedForOpen.current) {
            panelPlacedForOpen.current = true;
            camera.getWorldDirection(tempDir);
            tempDir.y = 0;
            if (tempDir.lengthSq() < 0.001) tempDir.set(0, 0, -1);
            tempDir.normalize();

            const panelY = Math.max(0.98, tempHeadPos.y - 0.1);
            panelRef.current.position.set(
                tempHeadPos.x + tempDir.x * 1.08,
                panelY,
                tempHeadPos.z + tempDir.z * 1.08
            );
            panelRef.current.lookAt(tempHeadPos.x, panelY, tempHeadPos.z);
        }
    });

    if (!isInVR) return null;

    return (
        <group>
            {/* Compact Floating 3D Toggle Button beside the Elliptical Table (Controller & Hand reachable) */}
            <group ref={pillRef} position={[-0.92, 0.72, 0.72]}>
                <VRButton3D
                    label={vrMenuOpen ? 'Close Menu' : 'VR Menu'}
                    position={[0, 0, 0]}
                    size={[0.26, 0.075]}
                    active={vrMenuOpen}
                    onClick={toggleVRMenu}
                />
            </group>

            {/* Full Spatial 3D Control Panel */}
            {vrMenuOpen && (
                <group ref={panelRef} position={[0, 1.28, 1.35]}>
                    {/* Dark Translucent Panel Backing */}
                    <mesh geometry={backdropGeo}>
                        <meshStandardMaterial
                            color="#0f172a"
                            roughness={0.55}
                            metalness={0.1}
                            transparent
                            opacity={0.92}
                        />
                    </mesh>

                    {/* Header Status Banner */}
                    <mesh position={[0, 0.255, 0.016]}>
                        <planeGeometry args={[0.94, 0.085]} />
                        <meshBasicMaterial map={headerTex} transparent />
                    </mesh>

                    {/* Row 1: Time of Day Presets */}
                    {TIME_PRESETS.map((preset, idx) => {
                        const x = -0.345 + idx * 0.23;
                        const active = Math.abs(timeOfDay - preset.hour) < 0.4;
                        return (
                            <VRButton3D
                                key={preset.id}
                                label={preset.label}
                                position={[x, 0.135, 0.018]}
                                size={[0.21, 0.068]}
                                active={active}
                                onClick={() => setTimeOfDay(preset.hour)}
                            />
                        );
                    })}

                    {/* Row 2: Outdoor Snowfall Intensity */}
                    <VRButton3D
                        label="Snow: Off"
                        position={[-0.31, 0.03, 0.018]}
                        size={[0.28, 0.068]}
                        active={outdoorSnowIntensity === 0}
                        accentHex="#93c5fd"
                        onClick={() => setOutdoorSnowIntensity(0)}
                    />
                    <VRButton3D
                        label="Snow: Light"
                        position={[0, 0.03, 0.018]}
                        size={[0.28, 0.068]}
                        active={outdoorSnowIntensity > 0 && outdoorSnowIntensity <= 60}
                        accentHex="#93c5fd"
                        onClick={() => setOutdoorSnowIntensity(45)}
                    />
                    <VRButton3D
                        label="Snow: Heavy"
                        position={[0.31, 0.03, 0.018]}
                        size={[0.28, 0.068]}
                        active={outdoorSnowIntensity > 60}
                        accentHex="#93c5fd"
                        onClick={() => setOutdoorSnowIntensity(100)}
                    />

                    {/* Row 3: Interactive Cabin Toggles */}
                    <VRButton3D
                        label={isMuted ? 'Audio: Off' : 'Audio: On'}
                        position={[-0.31, -0.075, 0.018]}
                        size={[0.28, 0.068]}
                        active={!isMuted}
                        onClick={toggleMute}
                    />
                    <VRButton3D
                        label={lampOn ? 'Lamp: On' : 'Lamp: Off'}
                        position={[0, -0.075, 0.018]}
                        size={[0.28, 0.068]}
                        active={lampOn}
                        onClick={toggleLamp}
                    />
                    <VRButton3D
                        label={curtainsClosed ? 'Curtains: Shut' : 'Curtains: Open'}
                        position={[0.31, -0.075, 0.018]}
                        size={[0.28, 0.068]}
                        active={!curtainsClosed}
                        onClick={toggleCurtains}
                    />

                    {/* Row 4: Navigation & Session Controls */}
                    <VRButton3D
                        label="Reset to Sofa"
                        position={[-0.24, -0.205, 0.018]}
                        size={[0.4, 0.078]}
                        active={false}
                        onClick={resetVRToSofa}
                    />
                    <VRButton3D
                        label="Exit VR"
                        position={[0.24, -0.205, 0.018]}
                        size={[0.4, 0.078]}
                        active
                        accentHex="#dc2626"
                        onClick={() => void exitVR()}
                    />
                </group>
            )}
        </group>
    );
}
