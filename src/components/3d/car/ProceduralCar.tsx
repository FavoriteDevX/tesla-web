// Carro procedural completo: carroceria loftada, portas/frunk/porta-malas articulados e
// clicáveis, rodas com esterço de Ackermann, interior, espelhos, limpadores, porta de carga.

import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_SPEC as SPEC } from '@/config/vehicleSpec';
import type { ClosureId } from '@/types/vehicle';
import { ackermannAngles } from '@/sim/dynamics';
import { useCarStore } from '@/store/carStore';
import {
  DOOR_RANGES,
  FRUNK_RANGE,
  IDX_BELT,
  IDX_TOP,
  TRUNK_RANGE,
  WINDSHIELD_U,
  buildPanels,
  surfacePoint,
  uToZ,
  type PanelId,
} from './bodyGeometry';
import { MATERIALS, paintMaterial } from './materials';
import { Wheel } from './Wheel';
import { CarLights } from './CarLights';
import { CarInterior } from './CarInterior';
import { ChargePort } from './ChargePort';
import { BodyDetails } from './BodyDetails';

const DOOR_OPEN_RAD = THREE.MathUtils.degToRad(64);
const FRUNK_OPEN_RAD = THREE.MathUtils.degToRad(52);
const TRUNK_OPEN_RAD = THREE.MathUtils.degToRad(80);

interface PanelLayout {
  id: ClosureId;
  pivot: THREE.Vector3;
  paint: PanelId;
  glass?: PanelId;
}

function usePanels() {
  return useMemo(() => {
    const doorPivot = (u: number, side: 1 | -1) => surfacePoint(u, 15, side);
    const layout: PanelLayout[] = [
      { id: 'frontLeft', pivot: doorPivot(DOOR_RANGES.front[0], -1), paint: 'doorFrontLeft', glass: 'doorGlassFrontLeft' },
      { id: 'frontRight', pivot: doorPivot(DOOR_RANGES.front[0], 1), paint: 'doorFrontRight', glass: 'doorGlassFrontRight' },
      { id: 'rearLeft', pivot: doorPivot(DOOR_RANGES.rear[0], -1), paint: 'doorRearLeft', glass: 'doorGlassRearLeft' },
      { id: 'rearRight', pivot: doorPivot(DOOR_RANGES.rear[0], 1), paint: 'doorRearRight', glass: 'doorGlassRearRight' },
      { id: 'frunk', pivot: surfacePoint(FRUNK_RANGE[1], IDX_TOP, 1), paint: 'frunk' },
      { id: 'trunk', pivot: surfacePoint(TRUNK_RANGE[0], IDX_TOP, 1), paint: 'trunk' },
    ];
    const pivots: Partial<Record<PanelId, THREE.Vector3>> = {};
    for (const p of layout) {
      pivots[p.paint] = p.pivot;
      if (p.glass) pivots[p.glass] = p.pivot;
    }
    return { geometries: buildPanels(pivots), layout };
  }, []);
}

function openTransform(id: ClosureId, position: number, group: THREE.Group): void {
  const e = THREE.MathUtils.smootherstep(position, 0, 1);
  switch (id) {
    case 'frontRight':
    case 'rearRight':
      group.rotation.set(0, e * DOOR_OPEN_RAD, 0);
      break;
    case 'frontLeft':
    case 'rearLeft':
      group.rotation.set(0, -e * DOOR_OPEN_RAD, 0);
      break;
    case 'frunk':
      group.rotation.set(e * FRUNK_OPEN_RAD, 0, 0);
      break;
    case 'trunk':
      group.rotation.set(-e * TRUNK_OPEN_RAD, 0, 0);
      break;
    case 'chargePort':
      break;
  }
}

function clickHandler(id: ClosureId) {
  return (e: ThreeEvent<MouseEvent>) => {
    // Ignora "cliques" que na verdade foram arrastos da câmera orbital.
    if (e.delta > 6) return;
    e.stopPropagation();
    useCarStore.getState().toggleClosure(id);
  };
}

const hoverOn = (e: ThreeEvent<PointerEvent>) => {
  e.stopPropagation();
  document.body.style.cursor = 'pointer';
};
const hoverOff = () => {
  document.body.style.cursor = '';
};

function Panel({ children, layout, interactive }: { children: ReactNode; layout: PanelLayout; interactive: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) openTransform(layout.id, useCarStore.getState().body.closures[layout.id].position, ref.current);
  });
  return (
    <group
      ref={ref}
      position={layout.pivot}
      onClick={interactive ? clickHandler(layout.id) : undefined}
      onPointerOver={interactive ? hoverOn : undefined}
      onPointerOut={interactive ? hoverOff : undefined}
    >
      {children}
    </group>
  );
}

export interface ProceduralCarProps {
  /** Habilita cliques em portas/frunk/porta-malas (modo estacionado). */
  interactive?: boolean;
  /** Exibe o interior (desligado na cena de direção distante por desempenho). */
  showInterior?: boolean;
}

export function ProceduralCar({ interactive = true, showInterior = true }: ProceduralCarProps) {
  const { geometries, layout } = usePanels();
  const paintColor = useCarStore((s) => s.settings.paintColor);
  const paint = paintMaterial(paintColor);

  const wheelFL = useRef<THREE.Group>(null);
  const wheelFR = useRef<THREE.Group>(null);
  const wheelRL = useRef<THREE.Group>(null);
  const wheelRR = useRef<THREE.Group>(null);
  const mirrorL = useRef<THREE.Group>(null);
  const mirrorR = useRef<THREE.Group>(null);
  const wiperA = useRef<THREE.Group>(null);
  const wiperB = useRef<THREE.Group>(null);

  const zf = -SPEC.wheelbaseM / 2;
  const zr = SPEC.wheelbaseM / 2;
  const tx = SPEC.trackM / 2;
  const r = SPEC.wheelRadiusM;

  const mirrorPos = useMemo(() => {
    const p = surfacePoint(WINDSHIELD_U + 0.2, IDX_BELT - 1, 1);
    return { x: p.x - 0.01, y: p.y + 0.03, z: p.z };
  }, []);
  const wiperBase = useMemo(() => surfacePoint(WINDSHIELD_U + 0.06, IDX_TOP, 1, 0.02), []);

  useFrame(() => {
    const s = useCarStore.getState();
    const delta = THREE.MathUtils.degToRad(s.drive.roadWheelDeg);
    const { left, right } = ackermannAngles(delta);
    const spin = -s.drive.wheelRotationRad;
    const wheels: [THREE.Group | null, number][] = [
      [wheelFL.current, left],
      [wheelFR.current, right],
      [wheelRL.current, 0],
      [wheelRR.current, 0],
    ];
    for (const [w, steer] of wheels) {
      if (!w) continue;
      w.rotation.y = steer;
      const spinner = w.getObjectByName('spin');
      if (spinner) spinner.rotation.x = spin;
    }
    const fold = s.body.mirrorsFolded ? 1.15 : 0;
    if (mirrorL.current) mirrorL.current.rotation.y = THREE.MathUtils.lerp(mirrorL.current.rotation.y, -fold, 0.08);
    if (mirrorR.current) mirrorR.current.rotation.y = THREE.MathUtils.lerp(mirrorR.current.rotation.y, fold, 0.08);
    const sweep = s.wipers.armPosition * 1.62;
    if (wiperA.current) wiperA.current.rotation.z = -sweep;
    if (wiperB.current) wiperB.current.rotation.z = -sweep * 0.92;
  });

  return (
    <group name="procedural-car">
      {/* Carroceria fixa: pintura por fora, acabamento escuro por dentro. */}
      <mesh geometry={geometries.body} material={paint} castShadow />
      <mesh geometry={geometries.body} material={MATERIALS.interiorShell} />
      <mesh geometry={geometries.glass} material={MATERIALS.glass} />

      {layout.map((p) => (
        <Panel key={p.id} layout={p} interactive={interactive}>
          <mesh geometry={geometries[p.paint]} material={paint} castShadow />
          <mesh geometry={geometries[p.paint]} material={MATERIALS.interiorShell} />
          {p.glass && <mesh geometry={geometries[p.glass]} material={MATERIALS.glass} />}
        </Panel>
      ))}

      {/* Assoalho / proteção inferior. */}
      <mesh position={[0, 0.2, uToZ(2.4)]} material={MATERIALS.underbody}>
        <boxGeometry args={[1.62, 0.08, 3.9]} />
      </mesh>

      <Wheel ref={wheelFL} side={-1} position={[-tx, r, zf]} />
      <Wheel ref={wheelFR} side={1} position={[tx, r, zf]} />
      <Wheel ref={wheelRL} side={-1} position={[-tx, r, zr]} />
      <Wheel ref={wheelRR} side={1} position={[tx, r, zr]} />

      {/* Espelhos retrovisores (recolhem ao travar). */}
      {([-1, 1] as const).map((side) => (
        <group key={side} ref={side === -1 ? mirrorL : mirrorR} position={[side * mirrorPos.x, mirrorPos.y, mirrorPos.z]}>
          <mesh position={[side * 0.11, 0.035, 0.01]} scale={[0.1, 0.058, 0.055]} material={paint}>
            <sphereGeometry args={[1, 24, 16]} />
          </mesh>
          <mesh position={[side * 0.035, 0, 0.0]} material={MATERIALS.trimBlack}>
            <boxGeometry args={[0.07, 0.035, 0.06]} />
          </mesh>
          <mesh position={[side * 0.11, 0.035, 0.05]} scale={[0.088, 0.048, 0.012]} material={MATERIALS.trimBlack}>
            <sphereGeometry args={[1, 18, 10]} />
          </mesh>
        </group>
      ))}

      {/* Limpadores: o plano local XY segue o para-brisa (~30° da horizontal). */}
      <group position={[0, wiperBase.y, wiperBase.z]} rotation={[Math.PI / 3, 0, 0]}>
        <group ref={wiperA} position={[0.55, 0, -0.012]}>
          <mesh position={[-0.33, 0, 0]} material={MATERIALS.wiper}>
            <boxGeometry args={[0.66, 0.018, 0.012]} />
          </mesh>
        </group>
        <group ref={wiperB} position={[-0.08, 0, -0.012]}>
          <mesh position={[-0.3, 0, 0]} material={MATERIALS.wiper}>
            <boxGeometry args={[0.6, 0.018, 0.012]} />
          </mesh>
        </group>
      </group>

      <BodyDetails />
      <CarLights />
      <ChargePort interactive={interactive} />
      {showInterior && <CarInterior />}
    </group>
  );
}
