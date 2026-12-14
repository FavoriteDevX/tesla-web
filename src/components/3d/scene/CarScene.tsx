// Canvas principal: carro na origem (cena ego-cêntrica), mundo de direção transformado pelo
// inverso da pose do ego, showroom em P, câmera órbita/perseguição.

import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import { SCENE_THEMES, resolveTheme } from '@/theme/sceneTheme';
import { VehicleModel } from '../car/VehicleModel';
import { getBlobShadowTexture } from '../car/materials';
import { FsdWorld } from '../fsd/FsdWorld';
import { Rain } from '../fsd/Rain';
import { ParkedHotspots } from '../parked/ParkedHotspots';
import { CameraRig } from './CameraRig';
import { PARKED_CAMERA } from './cameraPresets';
import { SceneEnvironment } from './SceneEnvironment';
import { Showroom } from './Showroom';

/**
 * Quadro ego-cêntrico: carro na origem, mundo transformado pelo inverso da pose do ego.
 * `rigid` = câmera presa ao carro (sem atraso de guinada), usado pelas câmeras do veículo.
 */
export function EgoFrame({ parked, rigid = false, children }: { parked: boolean; rigid?: boolean; children: ReactNode }) {
  const rotate = useRef<THREE.Group>(null);
  const translate = useRef<THREE.Group>(null);
  const car = useRef<THREE.Group>(null);
  const camYaw = useRef<number | null>(null);
  useFrame((_, dt) => {
    const w = useCarStore.getState().world;
    if (camYaw.current === null || parked || rigid) camYaw.current = w.egoYaw;
    else camYaw.current += (w.egoYaw - camYaw.current) * (1 - Math.exp(-dt * 5));
    rotate.current?.rotation.set(0, -camYaw.current, 0);
    translate.current?.position.set(-w.egoX, 0, -w.egoZ);
    car.current?.rotation.set(0, parked ? 0 : w.egoYaw - camYaw.current, 0);
  });
  return (
    <>
      <group ref={car}>{children}</group>
      <group ref={rotate}>
        <group ref={translate}>{!parked && <FsdWorldSlot />}</group>
      </group>
    </>
  );
}

function FsdWorldSlot() {
  const pref = useCarStore((s) => s.settings.theme);
  const isDark = useCarStore((s) => s.environment.isDark);
  return <FsdWorld theme={SCENE_THEMES[resolveTheme(pref, isDark)]} />;
}

export function CarScene() {
  const overlay = useRef<HTMLDivElement>(null);
  const pref = useCarStore((s) => s.settings.theme);
  const isDark = useCarStore((s) => s.environment.isDark);
  const parked = useCarStore((s) => s.drive.gear === 'P');
  const theme = SCENE_THEMES[resolveTheme(pref, isDark)];
  return (
    <>
    <Canvas
      className="car-canvas"
      dpr={[1, 2]}
      shadows
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      camera={{ fov: 38, near: 0.1, far: 900, position: PARKED_CAMERA.toArray() }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        if (import.meta.env.DEV) window.__scene = scene;
      }}
    >
      <SceneEnvironment theme={theme} parked={parked} />
      <CameraRig parked={parked} />
      <EgoFrame parked={parked}>
        <VehicleModel interactive={parked} showInterior />
        {!parked && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
            <planeGeometry args={[2.6, 5.8]} />
            <meshBasicMaterial map={getBlobShadowTexture()} transparent depthWrite={false} />
          </mesh>
        )}
        {parked && <ParkedHotspots portal={overlay as RefObject<HTMLElement>} />}
      </EgoFrame>
      {parked && <Showroom theme={theme} />}
      <Rain />
    </Canvas>
    <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </>
  );
}
