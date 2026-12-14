// Lighting and environment: procedural environment map (Lightformers, no external HDR),
// directional sun from solar elevation, hemisphere light and fog in the driving scene.

import { Environment, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import type { SceneTheme } from '@/theme/sceneTheme';

export function SceneEnvironment({ theme, parked }: { theme: SceneTheme; parked: boolean }) {
  const scene = useThree((s) => s.scene);
  const ambient = useCarStore((s) => Math.round(s.environment.ambientLight * 20) / 20);
  const sunEl = useCarStore((s) => Math.round(s.environment.sunElevationDeg));

  useEffect(() => {
    scene.background = new THREE.Color(theme.background);
    scene.fog = parked ? null : new THREE.Fog(theme.fog, 70, 430);
  }, [scene, theme, parked]);

  // The visualization must stay readable at night: minimum light floor.
  const light = 0.35 + 0.65 * ambient;
  const el = THREE.MathUtils.degToRad(Math.max(sunEl, 25));
  return (
    <>
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, 0.55 * light]} />
      <directionalLight position={[Math.cos(el) * -14, Math.sin(el) * 20, -9]} intensity={1.6 * light} castShadow={parked} shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[10, 6, 12]} intensity={0.35 * light} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#0b0c0e']} />
        <Lightformer form="rect" intensity={3} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-9, 2.5, 0]} rotation-y={Math.PI / 2} scale={[12, 2, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[9, 2.5, 0]} rotation-y={-Math.PI / 2} scale={[12, 2, 1]} />
        <Lightformer form="rect" intensity={0.9} position={[0, 3, -10]} scale={[8, 1.5, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#9db7ff" position={[0, 1, 10]} scale={[10, 1.2, 1]} />
      </Environment>
    </>
  );
}
