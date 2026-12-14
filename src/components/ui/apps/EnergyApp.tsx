// App Energia: gráfico de consumo dos últimos 30 km, médias, autonomia projetada e
// distribuição instantânea da potência (tração, clima, bateria, eletrônica).

import { useMemo } from 'react';
import { useCarStore } from '@/store/carStore';
import { useEnergyStore } from '@/store/energyStore';
import { AppWindow } from './AppWindow';

// Eixo fixo: picos de arrancada (vários kWh/km por 100 m) são recortados no gráfico.
const Y_MAX = 500;
const Y_MIN = -250;
const clip = (v: number) => Math.min(Y_MAX, Math.max(Y_MIN, v));

function ConsumptionChart() {
  const samples = useEnergyStore((s) => s.samples);
  const rated = 132;
  const { path, area, maxY } = useMemo(() => {
    const W = 600;
    const H = 180;
    const maxY = Math.max(...samples.map((s) => s.whPerKm), 0);
    const minY = Y_MIN;
    const span = Y_MAX - Y_MIN;
    const pts = samples.map((s, i) => [samples.length < 2 ? 0 : (i / (samples.length - 1)) * W, H - ((clip(s.whPerKm) - minY) / span) * H] as const);
    const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const zeroY = H - ((0 - minY) / span) * H;
    const area = pts.length ? `${path} L${W},${zeroY} L0,${zeroY} Z` : '';
    return { path, area, maxY };
  }, [samples]);
  const ratedY = 180 - ((rated - Y_MIN) / (Y_MAX - Y_MIN)) * 180;
  if (samples.length < 2) {
    return <div className="flex h-[180px] items-center justify-center rounded-2xl bg-ui-surface-2 text-sm text-ui-muted">Dirija alguns quilômetros para ver o gráfico de consumo.</div>;
  }
  return (
    <div className="relative rounded-2xl bg-ui-surface-2 p-3">
      <svg viewBox="0 0 600 180" className="h-[180px] w-full" preserveAspectRatio="none" aria-label="Consumo nos últimos quilômetros">
        <path d={area} fill="#30d158" opacity="0.18" />
        <path d={path} fill="none" stroke="#30d158" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2="600" y1={ratedY} y2={ratedY} stroke="var(--muted)" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="tabular absolute left-4 top-3 text-xs text-ui-muted">pico {Math.round(maxY)} Wh/km · eixo {Y_MIN}…{Y_MAX} · tracejado = nominal {rated}</div>
    </div>
  );
}

function Bar({ label, kw, total, color }: { label: string; kw: number; total: number; color: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-28 text-ui-muted">{label}</span>
      <div className="relative h-2.5 flex-1 rounded-full bg-ui-surface-3">
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (Math.abs(kw) / Math.max(total, 0.1)) * 100)}%`, background: color }} />
      </div>
      <span className="tabular w-20 text-right">{kw.toFixed(1)} kW</span>
    </div>
  );
}

export function EnergyApp() {
  const samples = useEnergyStore((s) => s.samples);
  const b = useCarStore((s) => s.battery);
  const climateKw = useCarStore((s) => s.climate.hvacPowerKw);
  const driveKw = useCarStore((s) => s.drive.motorPowerKw);
  const trip = useCarStore((s) => s.trip.currentDrive);
  const avg = (km: number) => {
    const n = Math.round(km * 10);
    const sl = samples.slice(-n);
    return sl.length ? sl.reduce((a, s) => a + s.whPerKm, 0) / sl.length : null;
  };
  const thermalKw = b.thermalPowerKw;
  const electronicsKw = Math.max(0, b.auxPowerKw - climateKw - thermalKw);
  const total = Math.max(1, Math.abs(driveKw) + climateKw + thermalKw + electronicsKw);
  return (
    <AppWindow title="Energia" size="lg">
      <div className="no-scrollbar h-full overflow-y-auto p-5">
        <ConsumptionChart />
        <div className="mt-4 grid grid-cols-4 gap-3">
          {[
            ['Últimos 5 km', avg(5)],
            ['Últimos 15 km', avg(15)],
            ['Últimos 30 km', avg(30)],
            ['Viagem atual', trip.distanceKm > 0.05 ? (trip.energyKwh * 1000) / trip.distanceKm : null],
          ].map(([label, v]) => (
            <div key={label as string} className="rounded-2xl bg-ui-surface-2 p-3">
              <div className="text-xs text-ui-muted">{label}</div>
              <div className="tabular mt-1 text-xl font-semibold">{v === null ? '—' : `${Math.round(v as number)}`}<span className="ml-1 text-xs font-normal text-ui-muted">Wh/km</span></div>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-ui-surface-2 p-4">
            <div className="text-xs text-ui-muted">Autonomia projetada (consumo recente)</div>
            <div className="tabular mt-1 text-2xl font-semibold">{Math.round(b.projectedRangeKm)} km</div>
            <div className="tabular text-xs text-ui-muted">Nominal {Math.round(b.ratedRangeKm)} km · média {Math.round(b.avgConsumptionWhKm)} Wh/km</div>
          </div>
          <div className="rounded-2xl bg-ui-surface-2 p-4">
            <div className="text-xs text-ui-muted">Viagem atual</div>
            <div className="tabular mt-1 text-2xl font-semibold">{trip.distanceKm.toFixed(1)} km</div>
            <div className="tabular text-xs text-ui-muted">{trip.energyKwh.toFixed(2)} kWh · {Math.round(trip.durationS / 60)} min</div>
          </div>
        </div>
        <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Agora</h3>
        <div className="space-y-2">
          <Bar label={driveKw < 0 ? 'Regeneração' : 'Tração'} kw={driveKw} total={total} color={driveKw < 0 ? '#30d158' : '#3e6ae1'} />
          <Bar label="Climatização" kw={climateKw} total={total} color="#ff9f0a" />
          <Bar label="Bateria (térmica)" kw={thermalKw} total={total} color="#bf5af2" />
          <Bar label="Eletrônica" kw={electronicsKw} total={total} color="#8e8e93" />
        </div>
      </div>
    </AppWindow>
  );
}
