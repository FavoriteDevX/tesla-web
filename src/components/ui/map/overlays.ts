// GeoJSON for the simulator layers: simulated highway, route to the destination and POIs.

import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import { worldToLngLat } from '@/sim/geo';
import { poisInRange, type Poi } from '@/sim/navigation';
import { road } from '@/sim/road';

export function roadLine(s0: number, s1: number, step = 100): Feature<LineString> {
  const coordinates: number[][] = [];
  for (let s = s0; s <= s1; s += step) {
    const p = road.toWorld(s, 0);
    coordinates.push(worldToLngLat(p.x, p.z));
  }
  return { type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: {} };
}

export function poiCollection(s0: number, s1: number, showChargers: boolean): FeatureCollection<Point> {
  const kinds = showChargers ? (['charger', 'city', 'service'] as const) : (['city', 'service'] as const);
  return {
    type: 'FeatureCollection',
    features: poisInRange(s0, s1, kinds).map((p: Poi) => {
      const w = road.toWorld(p.s, p.d);
      return { type: 'Feature', geometry: { type: 'Point', coordinates: worldToLngLat(w.x, w.z) }, properties: { id: p.id, kind: p.kind, name: p.name } };
    }),
  };
}
