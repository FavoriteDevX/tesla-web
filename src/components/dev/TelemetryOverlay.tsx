// Modo Serviço: telemetria crua de todos os subsistemas + gatilhos de teste.
// Ferramenta de engenharia da Fase 2; na Fase 3 vira uma aba de Configurações → Serviço.

import { useState, type ReactNode } from 'react';
import { ChevronRight, Wrench } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { mpsToKph } from '@/sim/math';
import { TIRE_IDS, type WeatherPreset } from '@/types/vehicle';

function Row({ k, v, tone }: { k: string; v: ReactNode; tone?: 'ok' | 'warn' | 'bad' | 'blue' }) {
  const color = tone === 'ok' ? 'text-ui-green' : tone === 'warn' ? 'text-ui-amber' : tone === 'bad' ? 'text-ui-alert' : tone === 'blue' ? 'text-ui-autosteer' : 'text-ui-text';
  return (
    <div className="flex items-baseline justify-between gap-3 py-[2px]">
      <span className="text-ui-muted">{k}</span>
      <span className={`tabular font-medium ${color}`}>{v}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-white/5 pt-2">
      <h3 className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ui-muted/80">{title}</h3>
      {children}
    </section>
  );
}

function Btn({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-9 rounded-lg px-2.5 text-[11px] font-medium transition-colors ${active ? 'bg-ui-accent text-white' : 'bg-white/8 text-ui-text hover:bg-white/14'}`}
    >
      {children}
    </button>
  );
}

const WEATHER: [WeatherPreset, string][] = [
  ['clear', 'Sol'],
  ['cloudy', 'Nublado'],
  ['rain', 'Chuva'],
  ['storm', 'Tempestade'],
];

const fmtTime = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

export function TelemetryOverlay() {
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).get('service') !== '0');
  const s = useCarStore();
  const d = s.drive;
  const b = s.battery;
  const ap = s.autopilot;
  const c = s.charging;
  const kph = mpsToKph(d.speedMps);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="panel absolute right-4 top-4 flex h-12 items-center gap-2 rounded-2xl px-4 text-sm">
        <Wrench size={16} /> Modo Serviço
      </button>
    );
  }

  return (
    <aside className="panel absolute bottom-4 right-4 top-4 flex w-[300px] flex-col overflow-hidden rounded-2xl text-[12px]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <header className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2 font-semibold">
          <Wrench size={15} /> Modo Serviço
        </div>
        <button type="button" aria-label="Recolher" className="flex h-9 w-9 items-center justify-center rounded-lg text-ui-muted hover:bg-white/10" onClick={() => setOpen(false)}>
          <ChevronRight size={18} />
        </button>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-4">
        <Section title="Dinâmica">
          <Row k="Marcha" v={d.gear} />
          <Row k="Velocidade" v={`${kph.toFixed(1)} km/h`} />
          <Row k="Aceleração" v={`${d.accelerationMps2.toFixed(2)} m/s²`} />
          <Row k="Acel. lateral" v={`${d.lateralAccelerationMps2.toFixed(2)} m/s²`} />
          <Row k="Pedal acel./freio" v={`${Math.round(d.throttle * 100)}% / ${Math.round(d.brake * 100)}%`} />
          <Row k="Volante / roda" v={`${d.steeringWheelDeg.toFixed(0)}° / ${d.roadWheelDeg.toFixed(1)}°`} />
          <Row k="Motor" v={`${d.motorPowerKw.toFixed(0)} kW · ${Math.round(d.motorRpm)} rpm`} tone={d.motorPowerKw < -1 ? 'ok' : undefined} />
          <Row k="Tração / regen / atrito" v={`${(d.tractionForceN / 1000).toFixed(1)} / ${(d.regenForceN / 1000).toFixed(1)} / ${(d.frictionBrakeForceN / 1000).toFixed(1)} kN`} />
          <Row k="Hold · Creep · TC" v={`${d.holdActive ? 'H' : '–'} · ${d.creepActive ? 'C' : '–'} · ${d.tractionControlActive ? 'TC' : '–'}`} />
          <Row k="Odômetro" v={`${d.odometerKm.toFixed(1)} km`} />
        </Section>
        <Section title="Bateria e energia">
          <Row k="SoC" v={`${b.socPercent.toFixed(2)} %`} tone={b.socPercent < 15 ? 'bad' : undefined} />
          <Row k="Energia" v={`${b.energyKwh.toFixed(2)} / ${b.usableCapacityKwh} kWh`} />
          <Row k="Pack" v={`${b.packVoltageV.toFixed(0)} V · ${b.packCurrentA.toFixed(0)} A`} />
          <Row k="Potência" v={`${b.packPowerKw.toFixed(1)} kW`} tone={b.packPowerKw < 0 ? 'ok' : undefined} />
          <Row k="Temperatura" v={`${b.packTempC.toFixed(1)} °C · ${b.thermalMode}`} />
          <Row k="Limite regen / desc." v={`${b.regenLimitKw.toFixed(0)} / ${b.dischargeLimitKw.toFixed(0)} kW`} tone={d.regenLimited ? 'warn' : undefined} />
          <Row k="Autonomia nominal" v={`${b.ratedRangeKm.toFixed(0)} km`} />
          <Row k="Autonomia projetada" v={`${b.projectedRangeKm.toFixed(0)} km`} />
          <Row k="Consumo inst. / médio" v={`${b.instantConsumptionWhKm.toFixed(0)} / ${b.avgConsumptionWhKm.toFixed(0)} Wh/km`} />
          <Row k="Auxiliares" v={`${b.auxPowerKw.toFixed(2)} kW`} />
        </Section>
        <Section title="Carregamento">
          <Row k="Status" v={c.cable ? `${c.status} · ${c.cable}` : 'desconectado'} tone={c.status === 'charging' ? 'ok' : undefined} />
          <Row k="Potência" v={`${c.powerKw.toFixed(1)} kW · ${c.voltageV.toFixed(0)} V · ${c.currentA.toFixed(0)} A`} />
          <Row k="Adicionado" v={`${c.energyAddedKwh.toFixed(2)} kWh · +${c.rangeAddedKm.toFixed(0)} km`} />
          <Row k="Até o limite" v={c.status === 'charging' ? `${Math.round(c.minutesToLimit)} min (${c.limitPercent}%)` : `${c.limitPercent}%`} />
          <Row k="LED da porta" v={c.portLed} />
          <div className="mt-1 flex flex-wrap gap-1">
            <Btn onClick={() => s.plugCharger('supercharger')}>Supercharger</Btn>
            <Btn onClick={() => s.plugCharger('destination')}>AC 11 kW</Btn>
            <Btn onClick={() => s.unplugCharger()}>Desconectar</Btn>
          </div>
        </Section>
        <Section title="Autopilot">
          <Row k="Modo" v={ap.mode} tone={ap.mode === 'autosteer' ? 'blue' : undefined} />
          <Row k="Vel. definida · distância" v={`${ap.setSpeedKph} km/h · ${ap.followDistance}`} />
          <Row k="Líder" v={ap.leadGapM !== null ? `${ap.leadGapM.toFixed(1)} m · Δv ${(ap.leadRelSpeedMps ?? 0).toFixed(1)} m/s` : '—'} />
          <Row k="TTC" v={ap.timeToCollisionS !== null ? `${ap.timeToCollisionS.toFixed(1)} s` : '—'} tone={ap.fcwActive ? 'bad' : undefined} />
          <Row k="FCW · AEB" v={`${ap.fcwActive ? 'ALERTA' : '–'} · ${ap.aebActive ? 'FREANDO' : '–'}`} tone={ap.aebActive ? 'bad' : undefined} />
          <Row k="Ponto cego E/D" v={`${ap.blindSpotLeft ? '●' : '○'} / ${ap.blindSpotRight ? '●' : '○'}`} tone={ap.blindSpotLeft || ap.blindSpotRight ? 'warn' : undefined} />
          <Row k="Troca de faixa" v={ap.laneChange ? `${ap.laneChange.direction} ${Math.round(ap.laneChange.progress * 100)}%` : '—'} />
          <Row k="Mãos no volante" v={`${ap.handsOnTimerS.toFixed(0)} s · nível ${ap.nagLevel}`} tone={ap.nagLevel > 0 ? 'warn' : undefined} />
          <Row k="Faixa · s · d" v={`${s.world.egoLane} · ${s.world.egoS.toFixed(0)} m · ${s.world.egoD.toFixed(2)} m`} />
        </Section>
        <Section title="Carroceria · luzes · clima">
          <Row k="Travas" v={s.body.locked ? 'travado' : 'destravado'} />
          <Row k="Faróis" v={`${s.lights.headlightMode} · ${s.lights.highBeamOn ? 'alto' : s.lights.lowBeamOn ? 'baixo' : 'desl.'}`} />
          <Row k="Limpador" v={`${s.wipers.mode} → nível ${s.wipers.activeLevel}`} />
          <Row k="Cabine / alvo" v={`${s.climate.cabinTempC.toFixed(1)} / ${s.climate.driverTempC} °C`} />
          <Row k="HVAC" v={`${s.climate.hvacPowerKw.toFixed(2)} kW · ventilador ${s.climate.fanSpeed}`} />
          {TIRE_IDS.map((t) => (
            <Row
              key={t}
              k={`Pneu ${t.replace('front', 'D').replace('rear', 'T').replace('Left', 'E').replace('Right', 'D')}`}
              v={`${s.tires[t].pressurePsi.toFixed(1)} psi · ${s.tires[t].tempC.toFixed(0)} °C`}
              tone={s.tires[t].pressurePsi < 31.5 ? 'bad' : undefined}
            />
          ))}
        </Section>
        <Section title="Ambiente">
          <Row k="Hora · sol" v={`${fmtTime(s.environment.timeOfDayH)} · ${s.environment.sunElevationDeg.toFixed(0)}°`} />
          <Row k="Externa · chuva" v={`${s.environment.outsideTempC.toFixed(1)} °C · ${Math.round(s.environment.rainIntensity * 100)}%`} />
          <Row k="Limite da via" v={`${s.world.speedLimitKph} km/h${s.world.inConstructionZone ? ' · obras' : ''}`} />
          <div className="mt-1 flex flex-wrap gap-1">
            {WEATHER.map(([w, label]) => (
              <Btn key={w} active={s.environment.weather === w} onClick={() => s.setWeather(w)}>
                {label}
              </Btn>
            ))}
            <Btn onClick={() => s.setTimeOfDay(12)}>Dia</Btn>
            <Btn onClick={() => s.setTimeOfDay(21)}>Noite</Btn>
          </div>
        </Section>
        <Section title="Gatilhos de teste">
          <div className="flex flex-wrap gap-1">
            <Btn onClick={() => s.simulatePuncture('frontRight')}>Furo DD</Btn>
            <Btn onClick={() => s.inflateTires()}>Calibrar</Btn>
            <Btn onClick={() => s.setBatterySoc(12)}>SoC 12%</Btn>
            <Btn onClick={() => s.setBatterySoc(95)}>SoC 95%</Btn>
            <Btn onClick={() => s.setSeatbelt(!s.body.driverSeatbelt)}>Cinto</Btn>
            <Btn onClick={() => s.clearCollision()}>Limpar colisão</Btn>
            <Btn onClick={() => s.resetVehicle()}>Reset</Btn>
          </div>
        </Section>
      </div>
    </aside>
  );
}
