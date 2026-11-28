// Cones das zonas de obras (instanciados) e placas de limite de velocidade (textura em canvas).

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCarStore } from '@/store/carStore';
import { road } from '@/sim/road';
import { CHUNK_M } from './roadGeometry';

const MAX_CONES = 160;
const RANGE_BEHIND = 100;
const RANGE_AHEAD = 450;

function useWindowIndex() {
  return useCarStore((s) => Math.floor(s.world.egoS / CHUNK_M));
}

export function Cones() {
  const idx = useWindowIndex();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const stripe = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const cone = new THREE.ConeGeometry(0.17, 0.7, 16);
    cone.translate(0, 0.35 + 0.03, 0);
    const base = new THREE.BoxGeometry(0.4, 0.04, 0.4);
    base.translate(0, 0.02, 0);
    const band = new THREE.CylinderGeometry(0.108, 0.125, 0.1, 16, 1, true);
    band.translate(0, 0.42, 0);
    return { cone, base, band };
  }, []);
  const mats = useMemo(
    () => ({
      orange: new THREE.MeshStandardMaterial({ color: '#ff6a13', roughness: 0.6, emissive: '#ff4a00', emissiveIntensity: 0.15 }),
      white: new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.2 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [geo, mats],
  );

  useEffect(() => {
    const s = idx * CHUNK_M;
    const cones = road.conesInRange(s - RANGE_BEHIND, s + RANGE_AHEAD).slice(0, MAX_CONES);
    const m = new THREE.Matrix4();
    const p = { x: 0, z: 0, heading: 0 };
    for (const target of [mesh.current, stripe.current]) {
      if (!target) continue;
      cones.forEach((c, i) => {
        road.toWorld(c.s, c.d, p);
        m.makeRotationY(p.heading).setPosition(p.x, 0, p.z);
        target.setMatrixAt(i, m);
      });
      target.count = cones.length;
      target.instanceMatrix.needsUpdate = true;
      target.computeBoundingSphere();
    }
  }, [idx]);

  return (
    <group name="cones">
      <instancedMesh ref={mesh} args={[geo.cone, mats.orange, MAX_CONES]} frustumCulled={false} />
      <instancedMesh ref={stripe} args={[geo.band, mats.white, MAX_CONES]} frustumCulled={false} />
    </group>
  );
}

const signTextures = new Map<string, THREE.CanvasTexture>();

function signTexture(limit: number, construction: boolean): THREE.CanvasTexture {
  const key = `${limit}:${construction}`;
  const cached = signTextures.get(key);
  if (cached) return cached;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 26;
    ctx.strokeStyle = construction ? '#f08a00' : '#d0161d';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 104px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(limit), size / 2, size / 2 + 6);
    ctx.font = 'bold 30px Inter, Arial, sans-serif';
    ctx.fillText('km/h', size / 2, size / 2 + 74);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  signTextures.set(key, t);
  return t;
}

export function SpeedSigns() {
  const idx = useWindowIndex();
  const signs = useMemo(() => {
    const s = idx * CHUNK_M;
    return road.signsInRange(s - RANGE_BEHIND, s + RANGE_AHEAD).map((sg) => ({ ...sg, pose: road.toWorld(sg.s, sg.d) }));
  }, [idx]);
  return (
    <group name="signs">
      {signs.map((sg) => (
        <group key={`${sg.s}`} position={[sg.pose.x, 0, sg.pose.z]} rotation={[0, sg.pose.heading, 0]}>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.2, 8]} />
            <meshStandardMaterial color="#8a8d92" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, 2.45, 0.03]}>
            <circleGeometry args={[0.45, 40]} />
            <meshStandardMaterial map={signTexture(sg.limitKph, sg.construction)} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
