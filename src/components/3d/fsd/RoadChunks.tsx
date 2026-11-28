// Pedaços de rodovia ao redor do ego (−100 m … +450 m). Re-renderiza só ao cruzar um chunk.

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import type { SceneTheme } from '@/theme/sceneTheme';
import { CHUNK_M, buildChunk, disposeChunk } from './roadGeometry';

const BEHIND = 2;
const AHEAD = 9;

function Chunk({ index, mats }: { index: number; mats: Record<string, THREE.Material> }) {
  const geo = useMemo(() => buildChunk(index), [index]);
  useEffect(() => () => disposeChunk(geo), [geo]);
  return (
    <group position={geo.origin}>
      <mesh geometry={geo.terrain} material={mats.terrain} />
      <mesh geometry={geo.shoulders} material={mats.shoulder} receiveShadow />
      <mesh geometry={geo.asphalt} material={mats.asphalt} receiveShadow />
      <mesh geometry={geo.whiteLines} material={mats.white} />
      <mesh geometry={geo.yellowLines} material={mats.yellow} />
      <mesh geometry={geo.barrier} material={mats.barrier} />
      <mesh geometry={geo.guardrail} material={mats.guard} />
    </group>
  );
}

export function RoadChunks({ theme, wet }: { theme: SceneTheme; wet: number }) {
  const current = useCarStore((s) => Math.floor(s.world.egoS / CHUNK_M));
  const mats = useMemo(
    () => ({
      terrain: new THREE.MeshStandardMaterial({ color: theme.terrain, roughness: 1 }),
      shoulder: new THREE.MeshStandardMaterial({ color: theme.shoulder, roughness: 0.95 }),
      asphalt: new THREE.MeshStandardMaterial({ color: theme.asphalt, roughness: 0.9, metalness: 0 }),
      white: new THREE.MeshStandardMaterial({ color: theme.laneWhite, roughness: 0.6, emissive: theme.laneWhite, emissiveIntensity: 0.08 }),
      yellow: new THREE.MeshStandardMaterial({ color: theme.laneYellow, roughness: 0.6, emissive: theme.laneYellow, emissiveIntensity: 0.08 }),
      barrier: new THREE.MeshStandardMaterial({ color: theme.barrier, roughness: 0.85, side: THREE.DoubleSide }),
      guard: new THREE.MeshStandardMaterial({ color: theme.barrier, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }),
    }),
    [theme],
  );
  // Pista molhada: menos rugosa (mais reflexo).
  useEffect(() => {
    (mats.asphalt as THREE.MeshStandardMaterial).roughness = 0.9 - 0.55 * wet;
    (mats.shoulder as THREE.MeshStandardMaterial).roughness = 0.95 - 0.5 * wet;
  }, [mats, wet]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const indices: number[] = [];
  for (let i = current - BEHIND; i <= current + AHEAD; i++) indices.push(i);
  return (
    <group name="road">
      {indices.map((i) => (
        <Chunk key={i} index={i} mats={mats} />
      ))}
    </group>
  );
}
