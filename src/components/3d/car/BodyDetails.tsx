// Detalhes de carroceria colados à superfície: frestas das portas, maçanetas embutidas,
// soleira escura e entrada de ar inferior dianteira.

import { useMemo } from 'react';
import * as THREE from 'three';
import { DOOR_RANGES, IDX_BELT, IDX_ROCKER, IDX_WINDOW_TOP, buildSurfaceRibbon } from './bodyGeometry';
import { MATERIALS } from './materials';

const SEAM = new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 0.7 });

export function BodyDetails() {
  const geos = useMemo(() => {
    const out: THREE.BufferGeometry[] = [];
    const trims: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1] as const) {
      // Frestas verticais das portas (pintura) e linha inferior.
      for (const u of [DOOR_RANGES.front[0], DOOR_RANGES.front[1], DOOR_RANGES.rear[1]]) {
        out.push(buildSurfaceRibbon(u - 0.004, u + 0.004, () => IDX_ROCKER + 1, () => IDX_BELT - 0.3, side, 0.0025, 1, 10));
      }
      out.push(buildSurfaceRibbon(DOOR_RANGES.front[0], DOOR_RANGES.rear[1], () => IDX_ROCKER + 0.92, () => IDX_ROCKER + 1.08, side, 0.0025, 16, 1));
      // Frisos das janelas (pilares B e moldura superior).
      out.push(buildSurfaceRibbon(DOOR_RANGES.front[1] - 0.025, DOOR_RANGES.front[1] + 0.025, () => IDX_BELT, () => IDX_WINDOW_TOP, side, 0.004, 1, 6));
      // Maçanetas embutidas.
      out.push(buildSurfaceRibbon(2.5, 2.66, () => 18.3, () => 18.9, side, 0.003, 3, 1));
      out.push(buildSurfaceRibbon(3.22, 3.38, () => 18.6, () => 19.2, side, 0.003, 3, 1));
      // Soleira escura entre as caixas de roda.
      trims.push(buildSurfaceRibbon(1.28, 3.33, () => 5.5, () => IDX_ROCKER + 0.6, side, 0.003, 24, 3));
      // Entrada de ar inferior dianteira.
      trims.push(buildSurfaceRibbon(0.035, 0.16, () => 4.5, () => 8.5, side, 0.004, 6, 3));
    }
    return { seams: out, trims };
  }, []);
  return (
    <group name="body-details">
      {geos.seams.map((g, i) => (
        <mesh key={`s${i}`} geometry={g} material={SEAM} />
      ))}
      {geos.trims.map((g, i) => (
        <mesh key={`t${i}`} geometry={g} material={MATERIALS.trimBlack} />
      ))}
    </group>
  );
}
