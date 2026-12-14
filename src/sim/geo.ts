// Projeção do mundo simulado (metros, plano XZ) para coordenadas geográficas do mapa.
// Equiretangular local em torno de uma origem: suficiente para dezenas de km.
// Mundo: −Z = norte, +X = leste (o carro com yaw 0 aponta para o norte).

export interface GeoOrigin {
  lat: number;
  lon: number;
}

/** Origem do "GPS simulado" (região de planalto no interior paulista, sem relação com o traçado real). */
export const SIM_ORIGIN: GeoOrigin = { lat: -22.905, lon: -47.06 };

const M_PER_DEG_LAT = 111_320;

export function worldToLngLat(x: number, z: number, origin: GeoOrigin = SIM_ORIGIN): [number, number] {
  const lat = origin.lat + -z / M_PER_DEG_LAT;
  const lon = origin.lon + x / (M_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180));
  return [lon, lat];
}

export function lngLatToWorld(lon: number, lat: number, origin: GeoOrigin = SIM_ORIGIN): { x: number; z: number } {
  return {
    x: (lon - origin.lon) * M_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180),
    z: -(lat - origin.lat) * M_PER_DEG_LAT,
  };
}

/** Rumo (graus a partir do norte, sentido horário) para um yaw do simulador. */
export function yawToBearingDeg(yaw: number): number {
  const deg = (-yaw * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}
