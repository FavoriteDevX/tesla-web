// Câmeras do veículo (app Câmeras): a mesma cena 3D vista de câmeras presas à carroceria
// (o mundo da rodovia é renderizado mesmo em P, como numa câmera real).
// Frontal grande-angular, traseira (espelhada, com linhas-guia), repetidoras laterais.

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import type { CameraView } from '@/store/uiStore';
import { SCENE_THEMES, resolveTheme } from '@/theme/sceneTheme';
import { VehicleModel } from '../car/VehicleModel';
import { SceneEnvironment } from './SceneEnvironment';
import { EgoFrame } from './CarScene';

interface Mount {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const CAMERA_MOUNTS: Record<CameraView, Mount> = {
  front: { position: [0, 1.32, -0.55], target: [0, 1.0, -30], fov: 78 },
  rear: { position: [0, 0.98, 2.42], target: [0, 0.2, 14], fov: 112 },
  left: { position: [-0.98, 0.98, -1.05], target: [-3.2, 0.55, 18], fov: 84 },
  right: { position: [0.98, 0.98, -1.05], target: [3.2, 0.55, 18], fov: 84 },
};

function MountedCamera({ view }: { view: CameraView }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useFrame(() => {
    const m = CAMERA_MOUNTS[view];
    camera.position.set(...m.position);
    camera.lookAt(new THREE.Vector3(...m.target));
    if (camera.fov !== m.fov) {
      camera.fov = m.fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

export function CameraFeed({ view }: { view: CameraView }) {
  const pref = useCarStore((s) => s.settings.theme);
  const isDark = useCarStore((s) => s.environment.isDark);
  const theme = SCENE_THEMES[resolveTheme(pref, isDark)];
  return (
    <Canvas dpr={[1, 1.5]} gl={{ antialias: true }} camera={{ fov: 90, near: 0.05, far: 600 }} style={{ transform: view === 'rear' ? 'scaleX(-1)' : undefined }}>
      <SceneEnvironment theme={theme} parked={false} />
      <MountedCamera view={view} />
      <EgoFrame parked={false} rigid>
        <VehicleModel interactive={false} showInterior={false} />
      </EgoFrame>
    </Canvas>
  );
}
