import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { XR, useXR } from '@react-three/xr';
import * as THREE from 'three';
import { PMREMGenerator, RenderPipeline, WebGPURenderer } from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMERA_DEFAULTS, QUALITY_CONFIGS } from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import { computeTimeLighting } from '../../utils/timeLighting';
import { xrStore } from '../../utils/xrStore';
import { CabinRoom } from './CabinRoom';
import { CameraRig } from './CameraRig';
import { ChristmasTree } from './ChristmasTree';
import { Fireplace } from './Fireplace';
import { FloorLamp } from './FloorLamp';
import { GiftBoxes } from './GiftBoxes';
import { GreetingCard } from './GreetingCard';
import { MusicBox } from './MusicBox';
import { SnowGlobe } from './SnowGlobe';
import { VRControlPanel } from './VRControlPanel';
import { VRRig } from './VRRig';

function SceneEnvironmentIBL() {
    const { gl, scene } = useThree();

    useEffect(() => {
        let envRT: THREE.RenderTarget | null = null;
        try {
            const pmrem = new PMREMGenerator(gl as unknown as WebGPURenderer);
            const roomEnv = new RoomEnvironment();
            envRT = pmrem.fromScene(roomEnv, 0.04);
            scene.environment = envRT.texture;
            scene.environmentIntensity = 0.24;
            roomEnv.dispose();
            pmrem.dispose();
        } catch {
            // Fallback gracefully if PMREM is unavailable
        }
        return () => {
            if (envRT) envRT.dispose();
            scene.environment = null;
        };
    }, [gl, scene]);

    return null;
}

function SceneLighting() {
    const { timeOfDay, curtainsClosed } = useScene();
    const dirLightRef = useRef<THREE.DirectionalLight>(null);
    const ambientRef = useRef<THREE.AmbientLight>(null);
    const hemiRef = useRef<THREE.HemisphereLight>(null);

    const lighting = useMemo(() => computeTimeLighting(timeOfDay), [timeOfDay]);

    useEffect(() => {
        if (dirLightRef.current) {
            dirLightRef.current.position.set(...lighting.sunPosition);
            dirLightRef.current.color.copy(lighting.directionalColor);
        }
        if (ambientRef.current) {
            ambientRef.current.color.copy(lighting.ambientColor);
        }
        if (hemiRef.current) {
            hemiRef.current.color.copy(lighting.skyTopColor);
        }
    }, [lighting]);

    // Smoothly dim sunlight/moonlight streaming through the window when curtains are drawn closed
    useFrame((_, delta) => {
        const dt = Math.min(delta, 0.05);
        const curtainFactor = curtainsClosed ? 0.14 : 1.0;
        if (dirLightRef.current) {
            dirLightRef.current.intensity = THREE.MathUtils.lerp(
                dirLightRef.current.intensity,
                lighting.directionalIntensity * curtainFactor,
                dt * 5
            );
        }
        if (ambientRef.current) {
            ambientRef.current.intensity = THREE.MathUtils.lerp(
                ambientRef.current.intensity,
                lighting.ambientIntensity * (curtainsClosed ? 0.65 : 1.0),
                dt * 5
            );
        }
        if (hemiRef.current) {
            hemiRef.current.intensity = THREE.MathUtils.lerp(
                hemiRef.current.intensity,
                (0.25 + (lighting.isNight ? 0.08 : 0.28)) * (curtainsClosed ? 0.65 : 1.0),
                dt * 5
            );
        }
    });

    return (
        <>
            <ambientLight ref={ambientRef} intensity={0.28} />
            <hemisphereLight ref={hemiRef} color="#8ab4f8" groundColor="#3a2315" intensity={0.35} />
            <directionalLight
                ref={dirLightRef}
                position={lighting.sunPosition}
                intensity={lighting.directionalIntensity}
                castShadow
                shadow-mapSize-width={1024}
                shadow-mapSize-height={1024}
                shadow-camera-near={1}
                shadow-camera-far={26}
                shadow-camera-left={-6.5}
                shadow-camera-right={6.5}
                shadow-camera-top={5.5}
                shadow-camera-bottom={-3.5}
                shadow-bias={-0.0008}
            />
        </>
    );
}

function TslPostProcessing({ enableBloom }: { enableBloom: boolean }) {
    const { gl, scene, camera } = useThree();
    const isPresenting = useXR((s) => Boolean(s.session));
    const pipelineRef = useRef<{
        pp: RenderPipeline;
        bloomStrength: { value: number };
    } | null>(null);

    useEffect(() => {
        try {
            const renderer = gl as unknown as WebGPURenderer;
            const pp = new RenderPipeline(renderer);
            const scenePass = pass(scene, camera);
            const rawOutput = scenePass.getTextureNode('output');
            const bloomPass = bloom(rawOutput, enableBloom ? 0.26 : 0.0, 0.35, 0.88);
            pp.outputNode = rawOutput.add(bloomPass);
            pipelineRef.current = { pp, bloomStrength: bloomPass.strength };
        } catch {
            pipelineRef.current = null;
        }
        return () => {
            pipelineRef.current?.pp.dispose();
            pipelineRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [gl, scene, camera]);

    // Toggle bloom via TSL uniform (zero WebGPU shader recompile or pipeline reset!)
    useEffect(() => {
        if (pipelineRef.current) {
            pipelineRef.current.bloomStrength.value = enableBloom ? 0.26 : 0.0;
        }
    }, [enableBloom]);

    useFrame(() => {
        // In immersive VR (check gl.xr.isPresenting synchronously so even frame 0 never runs fullscreen bloom!),
        // render stereoscopic left/right eyes directly to the XR framebuffer!
        if (gl.xr?.isPresenting || isPresenting || !pipelineRef.current) {
            gl.render(scene, camera);
        } else {
            pipelineRef.current.pp.render();
        }
    }, 1);

    return null;
}

function countVisibleSceneMetrics(root: THREE.Object3D): { triangles: number; drawCalls: number } {
    let triangles = 0;
    let drawCalls = 0;

    root.traverseVisible((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        const geo = mesh.geometry;
        const triCount = geo.index
            ? Math.floor(geo.index.count / 3)
            : geo.attributes.position
              ? Math.floor(geo.attributes.position.count / 3)
              : 0;
        if (triCount <= 0) return;

        const inst = obj as THREE.InstancedMesh;
        const multiplier = inst.isInstancedMesh ? inst.count : 1;
        triangles += triCount * multiplier;
        drawCalls += 1;
    });

    return { triangles, drawCalls };
}

function SceneTelemetry() {
    const { gl, scene } = useThree();
    const { setStats, setSceneReady } = useScene();
    const frameCount = useRef(0);
    const lastSample = useRef(0);
    const readySent = useRef(false);

    useFrame(() => {
        if (!readySent.current) {
            readySent.current = true;
            lastSample.current = performance.now();
            setSceneReady(true);
        }

        frameCount.current += 1;
        const now = performance.now();
        const elapsed = now - lastSample.current;
        if (elapsed >= 450) {
            const fps = Math.round((frameCount.current * 1000) / elapsed);
            frameCount.current = 0;
            lastSample.current = now;

            const info = gl.info?.render;
            const backendObj = (gl as unknown as { backend?: { isWebGPUBackend?: boolean } }).backend;
            const rendererBackend = backendObj?.isWebGPUBackend ? 'WebGPU' : 'WebGL2';

            let triangles = info?.triangles ?? 0;
            let drawCalls = info?.calls ?? 0;
            if (triangles === 0 || drawCalls === 0) {
                const measured = countVisibleSceneMetrics(scene);
                if (triangles === 0) triangles = measured.triangles;
                if (drawCalls === 0) drawCalls = measured.drawCalls;
            }

            setStats({
                fps,
                triangles,
                drawCalls,
                rendererBackend
            });
        }
    });

    return null;
}

export function CabinScene() {
    const { quality } = useScene();
    const qConfig = QUALITY_CONFIGS[quality];

    return (
        <Canvas
            shadows="percentage"
            dpr={qConfig.dpr}
            camera={{
                position: CAMERA_DEFAULTS.position,
                fov: CAMERA_DEFAULTS.fov,
                near: 0.06,
                far: 80
            }}
            gl={async (defaultProps) => {
                const canvas = defaultProps.canvas as HTMLCanvasElement;
                const renderer = new WebGPURenderer({
                    canvas,
                    antialias: true,
                    powerPreference: 'high-performance',
                    // Use WebGL2-TSL backend so 100% TSL shaders work AND WebXR (Meta Quest 3 / Pico / IWER)
                    // can launch synchronously on user click without remounting Canvas!
                    forceWebGL: true
                });
                await renderer.init();
                renderer.shadowMap.enabled = true;
                renderer.toneMapping = THREE.ACESFilmicToneMapping;
                renderer.toneMappingExposure = 1.06;

                // Critical bridge for Three.js r188 WebGPURenderer + React Three Fiber WebXR:
                // R3F registers its XR frame loop via `gl.xr.setAnimationLoop(handleXRFrame)` on `sessionstart`,
                // whereas WebGPURenderer's XRManager invokes `xr._currentAnimationLoop(time, frame)` and lacks
                // a `setAnimationLoop` method — without this bridge, XR renders 0 frames (pure black screen)!
                const xrMgr = renderer.xr as unknown as {
                    enabled: boolean;
                    setAnimationLoop?: (cb: ((time: number, frame?: XRFrame) => void) | null) => void;
                    _currentAnimationLoop?: ((time: number, frame?: XRFrame) => void) | null;
                };
                xrMgr.enabled = true;
                if (typeof xrMgr.setAnimationLoop !== 'function') {
                    xrMgr.setAnimationLoop = (cb) => {
                        xrMgr._currentAnimationLoop = cb;
                        if (cb === null) {
                            renderer.setAnimationLoop(null);
                        }
                    };
                }

                return renderer as unknown as THREE.WebGLRenderer;
            }}
        >
            <XR store={xrStore}>
                <color attach="background" args={['#080d18']} />
                <SceneEnvironmentIBL />
                <SceneLighting />
                <CameraRig />
                <VRRig />
                <Suspense fallback={null}>
                    <CabinRoom />
                    <Fireplace />
                    <FloorLamp />
                    <ChristmasTree />
                    <GiftBoxes />
                    <GreetingCard />
                    <SnowGlobe />
                    <MusicBox />
                    <VRControlPanel />
                    <SceneTelemetry />
                    <TslPostProcessing enableBloom={qConfig.enableBloom} />
                </Suspense>
            </XR>
        </Canvas>
    );
}
