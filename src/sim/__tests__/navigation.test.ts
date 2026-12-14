import { describe, expect, it } from 'vitest';
import { computeRoute, findPoi, poisInRange, searchPois, steadyStateWhPerKm, suggestCharger } from '../navigation';
import { lngLatToWorld, worldToLngLat, yawToBearingDeg } from '../geo';

describe('navegação', () => {
  it('gera POIs determinísticos e ordenados', () => {
    const a = poisInRange(0, 120_000);
    const b = poisInRange(0, 120_000);
    expect(a).toEqual(b);
    expect(a.some((p) => p.kind === 'charger')).toBe(true);
    for (let i = 1; i < a.length; i++) expect(a[i].s).toBeGreaterThanOrEqual(a[i - 1].s);
    expect(findPoi(a[0].id)).toEqual(a[0]);
  });

  it('busca ignora acentos e caixa', () => {
    const results = searchPois('carregador', 0);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((p) => p.kind === 'charger')).toBe(true);
  });

  it('ETA e SoC de chegada são coerentes', () => {
    const dest = poisInRange(20_000, 200_000, ['city'])[2];
    const r = computeRoute(dest, 400, 80, 75, 0.5);
    expect(r.remainingM).toBeCloseTo(dest.s - 400, 3);
    // Entre 70 e 130 km/h de média.
    const avgKph = r.remainingM / 1000 / (r.etaS / 3600);
    expect(avgKph).toBeGreaterThan(70);
    expect(avgKph).toBeLessThan(130);
    expect(r.arrivalSocPercent).toBeLessThan(80);
    expect(r.arrivalSocPercent).toBeGreaterThan(30);
  });

  it('consumo em regime cresce com a velocidade', () => {
    expect(steadyStateWhPerKm(30, 0.5)).toBeGreaterThan(steadyStateWhPerKm(20, 0.5));
    expect(steadyStateWhPerKm(30.5, 0.5)).toBeGreaterThan(130);
    expect(steadyStateWhPerKm(30.5, 0.5)).toBeLessThan(200);
  });

  it('sugere carregador alcançável', () => {
    const c = suggestCharger(400, 25, 75, 0.5);
    expect(c?.kind).toBe('charger');
  });
});

describe('geo', () => {
  it('projeção é reversível', () => {
    const [lon, lat] = worldToLngLat(1234, -5678);
    const w = lngLatToWorld(lon, lat);
    expect(w.x).toBeCloseTo(1234, 3);
    expect(w.z).toBeCloseTo(-5678, 3);
  });

  it('yaw 0 aponta para o norte; yaw positivo (esquerda) aponta para oeste', () => {
    expect(yawToBearingDeg(0)).toBe(0);
    expect(yawToBearingDeg(Math.PI / 2)).toBeCloseTo(270, 6);
  });
});
