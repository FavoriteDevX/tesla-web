// Projection from the simulated world (meters, XZ plane) to map geographic coordinates.
// Local equirectangular around an origin: good enough for tens of km.
// World: −Z = north, +X = east (the car with yaw 0 points north).

export interface GeoOrigin {
  lat: number;
  lon: number;
}

/** Origin of the "simulated GPS": open desert in the Mojave (California), unrelated to the real road layout. */
export const SIM_ORIGIN: GeoOrigin = { lat: 35.27, lon: -116.07 };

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

/** Bearing (degrees from north, clockwise) for a simulator yaw. */
export function yawToBearingDeg(yaw: number): number {
  const deg = (-yaw * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}
