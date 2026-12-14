// Formatação na borda (SI → unidades de exibição).

export type Units = 'metric' | 'imperial';

export function speedValue(mps: number, units: Units): number {
  const kph = Math.abs(mps) * 3.6;
  return Math.round(units === 'imperial' ? kph / 1.609344 : kph);
}

export const speedUnit = (units: Units) => (units === 'imperial' ? 'mi/h' : 'km/h');

export function distanceValue(km: number, units: Units): string {
  return units === 'imperial' ? `${Math.round(km / 1.609344)} mi` : `${Math.round(km)} km`;
}

export function temperature(c: number, units: Units, digits = 0): string {
  return units === 'imperial' ? `${((c * 9) / 5 + 32).toFixed(digits)}°F` : `${c.toFixed(digits)}°`;
}

export function clockString(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
