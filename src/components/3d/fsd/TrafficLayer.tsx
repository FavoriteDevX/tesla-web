// Pool fixo de slots de tráfego: cada slot segue traffic[i] via useFrame (sem re-render por
// quadro) e só re-renderiza quando o tipo do veículo muda (reciclagem na janela).

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import { MAX_TRAFFIC } from '@/sim/traffic';
import { road } from '@/sim/road';
import type { SceneTheme } from '@/theme/sceneTheme';
import { getBlobShadowTexture } from '../car/materials';
import { ClayVehicle, type ClayMaterials } from './ClayVehicle';

const tmp = { x: 0, z: 0, heading: 0 };

function TrafficSlot({ index, theme }: { index: number; theme: SceneTheme }) {
  const type = useCarStore((s) => s.world.traffic[index]?.type ?? null);
  const group = useRef<THREE.Group>(null);
  const mats = useMemo<ClayMaterials>(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: theme.clayVehicle, roughness: 0.55, metalness: 0.05 }),
      glass: new THREE.MeshStandardMaterial({ color: theme.clayTint, roughness: 0.35, metalness: 0.1 }),
      tire: new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.9 }),
      brake: new THREE.MeshStandardMaterial({ color: '#2a0505', emissive: '#ff1f1f', emissiveIntensity: 0.2, toneMapped: false }),
      blinkL: new THREE.MeshStandardMaterial({ color: '#2a1a05', emissive: '#ffa21a', emissiveIntensity: 0, toneMapped: false }),
      blinkR: new THREE.MeshStandardMaterial({ color: '#2a1a05', emissive: '#ffa21a', emissiveIntensity: 0, toneMapped: false }),
    }),
    [theme],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const baseColor = useMemo(() => new THREE.Color(theme.clayVehicle), [theme]);
  const warnColor = useMemo(() => new THREE.Color(theme.warning), [theme]);

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const s = useCarStore.getState();
    const v = s.world.traffic[index];
    if (!v) {
      g.visible = false;
      return;
    }
    g.visible = true;
    road.toWorld(v.s, v.d, tmp);
    // Guinada durante a troca de faixa (derivada lateral aproximada).
    const lcYaw = v.lane !== v.targetLane ? (v.targetLane < v.lane ? 1 : -1) * 0.06 * Math.sin(Math.PI * v.laneChangeProgress) : 0;
    g.position.set(tmp.x, 0, tmp.z);
    g.rotation.set(0, tmp.heading + lcYaw, 0);
    const ap = s.autopilot;
    const threat =
      (ap.fcwActive && ap.leadVehicleId === v.id) ||
      (s.lights.turnSignal === 'left' && ap.blindSpotLeft && v.lane === s.world.egoLane - 1 && Math.abs(v.s - s.world.egoS) < 10) ||
      (s.lights.turnSignal === 'right' && ap.blindSpotRight && v.lane === s.world.egoLane + 1 && Math.abs(v.s - s.world.egoS) < 10);
    mats.body.color.copy(threat ? warnColor : baseColor);
    mats.brake.emissiveIntensity = v.brakeLights ? 4 : 0.35;
    const blinkOn = Math.floor(clock.elapsedTime / 0.36) % 2 === 0;
    mats.blinkL.emissiveIntensity = v.blinker === 'left' && blinkOn ? 5 : 0;
    mats.blinkR.emissiveIntensity = v.blinker === 'right' && blinkOn ? 5 : 0;
  });

  if (!type) return null;
  return (
    <group ref={group}>
      <ClayVehicle type={type} mats={mats} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[2.6, 6]} />
        <meshBasicMaterial map={getBlobShadowTexture()} transparent depthWrite={false} opacity={0.8} />
      </mesh>
    </group>
  );
}

export function TrafficLayer({ theme }: { theme: SceneTheme }) {
  const slots = useMemo(() => Array.from({ length: MAX_TRAFFIC }, (_, i) => i), []);
  return (
    <group name="traffic">
      {slots.map((i) => (
        <TrafficSlot key={i} index={i} theme={theme} />
      ))}
    </group>
  );
}
