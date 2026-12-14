// Traffic vehicles in the visualization "clay" style: rounded volumes per type,
// wheels, brake lights and turn signals. Original generic design.

import { forwardRef, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { TrafficVehicleType } from '@/types/vehicle';
import { trafficProfile } from '@/sim/traffic';

export interface ClayMaterials {
  body: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  brake: THREE.MeshStandardMaterial;
  blinkL: THREE.MeshStandardMaterial;
  blinkR: THREE.MeshStandardMaterial;
}

interface Shape {
  bodyH: number;
  bodyY: number;
  cabinH: number;
  cabinL: number;
  cabinZ: number;
  cabinW: number;
  wheelR: number;
  wheelInset: number;
}

const SHAPES: Record<TrafficVehicleType, Shape> = {
  sedan: { bodyH: 0.62, bodyY: 0.52, cabinH: 0.5, cabinL: 0.48, cabinZ: 0.05, cabinW: 0.86, wheelR: 0.33, wheelInset: 0.16 },
  hatch: { bodyH: 0.64, bodyY: 0.54, cabinH: 0.55, cabinL: 0.55, cabinZ: 0.12, cabinW: 0.88, wheelR: 0.31, wheelInset: 0.14 },
  suv: { bodyH: 0.82, bodyY: 0.66, cabinH: 0.6, cabinL: 0.62, cabinZ: 0.1, cabinW: 0.9, wheelR: 0.37, wheelInset: 0.16 },
  pickup: { bodyH: 0.8, bodyY: 0.68, cabinH: 0.62, cabinL: 0.32, cabinZ: -0.12, cabinW: 0.92, wheelR: 0.39, wheelInset: 0.14 },
  truck: { bodyH: 2.5, bodyY: 1.75, cabinH: 1.0, cabinL: 0.2, cabinZ: -0.4, cabinW: 0.96, wheelR: 0.5, wheelInset: 0.1 },
  bus: { bodyH: 2.6, bodyY: 1.75, cabinH: 0.01, cabinL: 0.9, cabinZ: 0, cabinW: 0.98, wheelR: 0.5, wheelInset: 0.12 },
  motorcycle: { bodyH: 0.5, bodyY: 0.65, cabinH: 0.55, cabinL: 0.3, cabinZ: 0.05, cabinW: 0.5, wheelR: 0.31, wheelInset: 0.05 },
};

export const ClayVehicle = forwardRef<THREE.Group, { type: TrafficVehicleType; mats: ClayMaterials }>(function ClayVehicle({ type, mats }, ref) {
  const p = trafficProfile(type);
  const sh = SHAPES[type];
  const L = p.length;
  const W = p.width;
  const wheelGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(sh.wheelR, sh.wheelR, type === 'motorcycle' ? 0.14 : 0.24, 18);
    g.rotateZ(Math.PI / 2);
    return g;
  }, [sh.wheelR, type]);
  const axles = type === 'truck' || type === 'bus' ? [-L / 2 + 1.6, L / 2 - 2.4, L / 2 - 1.2] : [-L / 2 + L * sh.wheelInset + sh.wheelR, L / 2 - L * sh.wheelInset - sh.wheelR];
  const xs = type === 'motorcycle' ? [0] : [-W / 2 + 0.16, W / 2 - 0.16];
  const cabinTop = sh.bodyY + sh.bodyH / 2;
  return (
    <group ref={ref}>
      <RoundedBox args={[W, sh.bodyH, L]} radius={Math.min(0.18, sh.bodyH / 3)} smoothness={3} position={[0, sh.bodyY, 0]} material={mats.body} />
      {sh.cabinH > 0.05 && (
        <RoundedBox
          args={[W * sh.cabinW, sh.cabinH, L * sh.cabinL]}
          radius={Math.min(0.16, sh.cabinH / 2.5)}
          smoothness={3}
          position={[0, cabinTop + sh.cabinH / 2 - 0.06, L * sh.cabinZ]}
          material={type === 'truck' ? mats.body : mats.glass}
        />
      )}
      {axles.map((z) =>
        xs.map((x) => <mesh key={`${x}:${z}`} geometry={wheelGeo} material={mats.tire} position={[x, sh.wheelR, z]} />),
      )}
      {/* Rear (+Z): brake lights and turn signals. */}
      <mesh position={[0, sh.bodyY + sh.bodyH * 0.15, L / 2 + 0.005]} material={mats.brake}>
        <planeGeometry args={[W * 0.8, 0.08]} />
      </mesh>
      <mesh position={[-W / 2 + 0.12, sh.bodyY + sh.bodyH * 0.15, L / 2 + 0.008]} material={mats.blinkL}>
        <planeGeometry args={[0.16, 0.1]} />
      </mesh>
      <mesh position={[W / 2 - 0.12, sh.bodyY + sh.bodyH * 0.15, L / 2 + 0.008]} material={mats.blinkR}>
        <planeGeometry args={[0.16, 0.1]} />
      </mesh>
    </group>
  );
});
