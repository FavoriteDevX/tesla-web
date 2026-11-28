// Materiais compartilhados do veículo (instâncias únicas, reaproveitadas entre componentes).

import * as THREE from 'three';
import { PAINT_COLORS } from '@/config/vehicleSpec';
import type { PaintColor } from '@/types/vehicle';

const paintCache = new Map<PaintColor, THREE.MeshPhysicalMaterial>();

export function paintMaterial(color: PaintColor): THREE.MeshPhysicalMaterial {
  let m = paintCache.get(color);
  if (!m) {
    const spec = PAINT_COLORS[color];
    m = new THREE.MeshPhysicalMaterial({
      color: spec.hex,
      metalness: spec.metalness,
      roughness: spec.roughness,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.25,
      side: THREE.FrontSide,
    });
    paintCache.set(color, m);
  }
  return m;
}

export const MATERIALS = {
  interiorShell: new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.9, side: THREE.BackSide }),
  glass: new THREE.MeshPhysicalMaterial({
    color: '#0a0d12',
    metalness: 0.25,
    roughness: 0.04,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 0.3,
    clearcoat: 1,
    side: THREE.DoubleSide,
  }),
  trimBlack: new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.45, metalness: 0.2 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#131314', roughness: 0.92, side: THREE.DoubleSide }),
  tireWall: new THREE.MeshStandardMaterial({ color: '#1a1a1b', roughness: 0.85 }),
  rimSilver: new THREE.MeshStandardMaterial({ color: '#9ea3aa', roughness: 0.32, metalness: 0.85 }),
  rimDark: new THREE.MeshStandardMaterial({ color: '#2c2f33', roughness: 0.4, metalness: 0.7 }),
  brakeDisc: new THREE.MeshStandardMaterial({ color: '#6b6e72', roughness: 0.5, metalness: 0.9 }),
  caliper: new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.5, metalness: 0.4 }),
  lens: new THREE.MeshPhysicalMaterial({ color: '#15171a', roughness: 0.05, metalness: 0.4, clearcoat: 1, transparent: true, opacity: 0.9 }),
  interiorBlack: new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.8 }),
  interiorWhite: new THREE.MeshStandardMaterial({ color: '#e7e4df', roughness: 0.7 }),
  dashWood: new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.6 }),
  screen: new THREE.MeshStandardMaterial({ color: '#0d1422', emissive: '#1d3d7a', emissiveIntensity: 0.7, roughness: 0.2 }),
  underbody: new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 1 }),
  wiper: new THREE.MeshStandardMaterial({ color: '#0e0e0f', roughness: 0.6 }),
  chargeCable: new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.55 }),
};

/** Material emissivo de luz (instância própria por uso, pois a intensidade varia). */
export function lightMaterial(color: string, intensity = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: '#1a1a1a',
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.25,
    metalness: 0.1,
    toneMapped: false,
  });
}

let glowTexture: THREE.Texture | null = null;

/** Textura radial para "halos" aditivos de luzes (gerada em canvas, sem assets). */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

let blobTexture: THREE.Texture | null = null;

/** Sombra "blob" barata para a cena de direção. */
export function getBlobShadowTexture(): THREE.Texture {
  if (blobTexture) return blobTexture;
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  blobTexture = new THREE.CanvasTexture(canvas);
  return blobTexture;
}
