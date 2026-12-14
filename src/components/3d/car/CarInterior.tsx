// Simplified interior (visible through the open doors and the glass roof):
// seats, dashboard with a decorative strip, horizontal center screen, turning wheel, console.

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import { uToZ } from './bodyGeometry';
import { MATERIALS } from './materials';

function Seat({ x, z, width = 0.52 }: { x: number; z: number; width?: number }) {
  const color = useCarStore((s) => s.settings.interiorColor);
  const mat = color === 'white' ? MATERIALS.interiorWhite : MATERIALS.interiorBlack;
  return (
    <group position={[x, 0, z]}>
      <RoundedBox args={[width, 0.13, 0.5]} radius={0.05} position={[0, 0.42, 0]} material={mat} />
      <RoundedBox args={[width, 0.62, 0.12]} radius={0.05} position={[0, 0.74, 0.24]} rotation={[-0.2, 0, 0]} material={mat} />
      <RoundedBox args={[width * 0.55, 0.16, 0.1]} radius={0.04} position={[0, 1.1, 0.31]} rotation={[-0.2, 0, 0]} material={mat} />
    </group>
  );
}

export function CarInterior() {
  const wheel = useRef<THREE.Group>(null);
  useFrame(() => {
    if (wheel.current) wheel.current.rotation.z = THREE.MathUtils.degToRad(useCarStore.getState().drive.steeringWheelDeg);
  });
  const zFront = uToZ(2.45);
  const zRear = uToZ(3.35);
  const zDash = uToZ(1.95);
  return (
    <group name="interior">
      <mesh position={[0, 0.27, uToZ(2.7)]} material={MATERIALS.interiorBlack}>
        <boxGeometry args={[1.6, 0.04, 2.0]} />
      </mesh>
      <Seat x={-0.38} z={zFront} />
      <Seat x={0.38} z={zFront} />
      <Seat x={0} z={zRear} width={1.32} />
      {/* Horizontal dashboard with a decorative strip. */}
      <RoundedBox args={[1.6, 0.14, 0.42]} radius={0.04} position={[0, 0.8, zDash]} material={MATERIALS.interiorBlack} />
      <mesh position={[0, 0.83, zDash + 0.215]} material={MATERIALS.dashWood}>
        <boxGeometry args={[1.5, 0.045, 0.01]} />
      </mesh>
      {/* Horizontal center screen. */}
      <group position={[0, 0.98, zDash + 0.2]} rotation={[-0.32, 0, 0]}>
        <RoundedBox args={[0.4, 0.25, 0.025]} radius={0.01} material={MATERIALS.trimBlack} />
        <mesh position={[0, 0, 0.014]} material={MATERIALS.screen}>
          <planeGeometry args={[0.38, 0.23]} />
        </mesh>
      </group>
      {/* Center console. */}
      <RoundedBox args={[0.24, 0.2, 0.9]} radius={0.04} position={[0, 0.42, uToZ(2.55)]} material={MATERIALS.interiorBlack} />
      {/* Steering wheel (driver on the left). */}
      <group position={[-0.38, 0.9, zDash + 0.4]} rotation={[0.42, 0, 0]}>
        <group ref={wheel}>
          <mesh material={MATERIALS.interiorBlack}>
            <torusGeometry args={[0.18, 0.022, 12, 40]} />
          </mesh>
          <mesh material={MATERIALS.trimBlack}>
            <cylinderGeometry args={[0.055, 0.055, 0.04, 20]} />
          </mesh>
          <mesh position={[0, -0.08, 0]} material={MATERIALS.interiorBlack}>
            <boxGeometry args={[0.04, 0.16, 0.02]} />
          </mesh>
          <mesh position={[0.1, 0, 0]} material={MATERIALS.interiorBlack}>
            <boxGeometry args={[0.16, 0.035, 0.02]} />
          </mesh>
          <mesh position={[-0.1, 0, 0]} material={MATERIALS.interiorBlack}>
            <boxGeometry args={[0.16, 0.035, 0.02]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
