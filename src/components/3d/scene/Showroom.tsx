// Piso do modo estacionado: disco com degradê radial e sombra de contato sob o carro.

import { ContactShadows } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { SceneTheme } from '@/theme/sceneTheme';

export function Showroom({ theme }: { theme: SceneTheme }) {
  const texture = useMemo(() => {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, theme.floor);
      g.addColorStop(0.55, theme.floor);
      g.addColorStop(1, theme.background);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [theme]);
  return (
    <group name="showroom">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <circleGeometry args={[22, 64]} />
        <meshStandardMaterial map={texture} roughness={0.85} metalness={0} />
      </mesh>
      <ContactShadows position={[0, 0.002, 0]} opacity={0.75} scale={9} blur={2.4} far={2.2} resolution={512} color="#000000" />
    </group>
  );
}
