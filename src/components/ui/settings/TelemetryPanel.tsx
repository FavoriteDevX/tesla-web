// Service mode: raw telemetry for every subsystem + test triggers
// (Settings → Service).

import type { ReactNode } from 'react';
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
  ['clear', 'Sunny'],
  ['cloudy', 'Cloudy'],
  ['rain', 'Rain'],
  ['storm', 'Storm'],
];

const fmtTime = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

export function TelemetryPanel() {
  const s = useCarStore();
  const d = s.drive;
  const b = s.battery;
  const ap = s.autopilot;
  const c = s.charging;
  const kph = mpsToKph(d.speedMps);

  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-[12.5px]">
        <Section title="Dynamics">
          <Row k="Gear" v={d.gear} />
          <Row k="Speed" v={`${kph.toFixed(1)} km/h`} />
          <Row k="Acceleration" v={`${d.accelerationMps2.toFixed(2)} m/s²`} />
          <Row k="Lateral accel." v={`${d.lateralAccelerationMps2.toFixed(2)} m/s²`} />
          <Row k="Accel./brake pedal" v={`${Math.round(d.throttle * 100)}% / ${Math.round(d.brake * 100)}%`} />
          <Row k="Wheel / road wheel" v={`${d.steeringWheelDeg.toFixed(0)}° / ${d.roadWheelDeg.toFixed(1)}°`} />
          <Row k="Motor" v={`${d.motorPowerKw.toFixed(0)} kW · ${Math.round(d.motorRpm)} rpm`} tone={d.motorPowerKw < -1 ? 'ok' : undefined} />
          <Row k="Traction / regen / friction" v={`${(d.tractionForceN / 1000).toFixed(1)} / ${(d.regenForceN / 1000).toFixed(1)} / ${(d.frictionBrakeForceN / 1000).toFixed(1)} kN`} />
          <Row k="Hold · Creep · TC" v={`${d.holdActive ? 'H' : '–'} · ${d.creepActive ? 'C' : '–'} · ${d.tractionControlActive ? 'TC' : '–'}`} />
          <Row k="Odometer" v={`${d.odometerKm.toFixed(1)} km`} />
        </Section>
        <Section title="Battery and energy">
          <Row k="SoC" v={`${b.socPercent.toFixed(2)} %`} tone={b.socPercent < 15 ? 'bad' : undefined} />
          <Row k="Energy" v={`${b.energyKwh.toFixed(2)} / ${b.usableCapacityKwh} kWh`} />
          <Row k="Pack" v={`${b.packVoltageV.toFixed(0)} V · ${b.packCurrentA.toFixed(0)} A`} />
          <Row k="Power" v={`${b.packPowerKw.toFixed(1)} kW`} tone={b.packPowerKw < 0 ? 'ok' : undefined} />
          <Row k="Temperature" v={`${b.packTempC.toFixed(1)} °C · ${b.thermalMode}`} />
          <Row k="Regen / discharge limit" v={`${b.regenLimitKw.toFixed(0)} / ${b.dischargeLimitKw.toFixed(0)} kW`} tone={d.regenLimited ? 'warn' : undefined} />
          <Row k="Rated range" v={`${b.ratedRangeKm.toFixed(0)} km`} />
          <Row k="Projected range" v={`${b.projectedRangeKm.toFixed(0)} km`} />
          <Row k="Consumption inst. / avg." v={`${b.instantConsumptionWhKm.toFixed(0)} / ${b.avgConsumptionWhKm.toFixed(0)} Wh/km`} />
          <Row k="Auxiliary" v={`${b.auxPowerKw.toFixed(2)} kW`} />
        </Section>
        <Section title="Charging">
          <Row k="Status" v={c.cable ? `${c.status} · ${c.cable}` : 'disconnected'} tone={c.status === 'charging' ? 'ok' : undefined} />
          <Row k="Power" v={`${c.powerKw.toFixed(1)} kW · ${c.voltageV.toFixed(0)} V · ${c.currentA.toFixed(0)} A`} />
          <Row k="Added" v={`${c.energyAddedKwh.toFixed(2)} kWh · +${c.rangeAddedKm.toFixed(0)} km`} />
          <Row k="To limit" v={c.status === 'charging' ? `${Math.round(c.minutesToLimit)} min (${c.limitPercent}%)` : `${c.limitPercent}%`} />
          <Row k="Port LED" v={c.portLed} />
          <div className="mt-1 flex flex-wrap gap-1">
            <Btn onClick={() => s.plugCharger('supercharger')}>Supercharger</Btn>
            <Btn onClick={() => s.plugCharger('destination')}>AC 11 kW</Btn>
            <Btn onClick={() => s.unplugCharger()}>Unplug</Btn>
          </div>
        </Section>
        <Section title="Autopilot">
          <Row k="Mode" v={ap.mode} tone={ap.mode === 'autosteer' ? 'blue' : undefined} />
          <Row k="Set speed · distance" v={`${ap.setSpeedKph} km/h · ${ap.followDistance}`} />
          <Row k="Lead" v={ap.leadGapM !== null ? `${ap.leadGapM.toFixed(1)} m · Δv ${(ap.leadRelSpeedMps ?? 0).toFixed(1)} m/s` : '—'} />
          <Row k="TTC" v={ap.timeToCollisionS !== null ? `${ap.timeToCollisionS.toFixed(1)} s` : '—'} tone={ap.fcwActive ? 'bad' : undefined} />
          <Row k="FCW · AEB" v={`${ap.fcwActive ? 'WARNING' : '–'} · ${ap.aebActive ? 'BRAKING' : '–'}`} tone={ap.aebActive ? 'bad' : undefined} />
          <Row k="Blind spot L/R" v={`${ap.blindSpotLeft ? '●' : '○'} / ${ap.blindSpotRight ? '●' : '○'}`} tone={ap.blindSpotLeft || ap.blindSpotRight ? 'warn' : undefined} />
          <Row k="Lane change" v={ap.laneChange ? `${ap.laneChange.direction} ${Math.round(ap.laneChange.progress * 100)}%` : '—'} />
          <Row k="Hands on wheel" v={`${ap.handsOnTimerS.toFixed(0)} s · level ${ap.nagLevel}`} tone={ap.nagLevel > 0 ? 'warn' : undefined} />
          <Row k="Lane · s · d" v={`${s.world.egoLane} · ${s.world.egoS.toFixed(0)} m · ${s.world.egoD.toFixed(2)} m`} />
        </Section>
        <Section title="Body · lights · climate">
          <Row k="Locks" v={s.body.locked ? 'locked' : 'unlocked'} />
          <Row k="Headlights" v={`${s.lights.headlightMode} · ${s.lights.highBeamOn ? 'high' : s.lights.lowBeamOn ? 'low' : 'off'}`} />
          <Row k="Wipers" v={`${s.wipers.mode} → level ${s.wipers.activeLevel}`} />
          <Row k="Cabin / target" v={`${s.climate.cabinTempC.toFixed(1)} / ${s.climate.driverTempC} °C`} />
          <Row k="HVAC" v={`${s.climate.hvacPowerKw.toFixed(2)} kW · fan ${s.climate.fanSpeed}`} />
          {TIRE_IDS.map((t) => (
            <Row
              key={t}
              k={`Tire ${t.replace('front', 'F').replace('rear', 'R').replace('Left', 'L').replace('Right', 'R')}`}
              v={`${s.tires[t].pressurePsi.toFixed(1)} psi · ${s.tires[t].tempC.toFixed(0)} °C`}
              tone={s.tires[t].pressurePsi < 31.5 ? 'bad' : undefined}
            />
          ))}
        </Section>
        <Section title="Environment">
          <Row k="Time · sun" v={`${fmtTime(s.environment.timeOfDayH)} · ${s.environment.sunElevationDeg.toFixed(0)}°`} />
          <Row k="Outside · rain" v={`${s.environment.outsideTempC.toFixed(1)} °C · ${Math.round(s.environment.rainIntensity * 100)}%`} />
          <Row k="Speed limit" v={`${s.world.speedLimitKph} km/h${s.world.inConstructionZone ? ' · work zone' : ''}`} />
          <div className="mt-1 flex flex-wrap gap-1">
            {WEATHER.map(([w, label]) => (
              <Btn key={w} active={s.environment.weather === w} onClick={() => s.setWeather(w)}>
                {label}
              </Btn>
            ))}
            <Btn onClick={() => s.setTimeOfDay(12)}>Day</Btn>
            <Btn onClick={() => s.setTimeOfDay(21)}>Night</Btn>
            {[1, 60, 600].map((x) => (
              <Btn key={x} active={s.environment.timeScale === x} onClick={() => s.setTimeScale(x)}>
                Clock {x}×
              </Btn>
            ))}
            {[0, 0.3, 0.6, 1].map((d) => (
              <Btn key={d} active={Math.abs(s.environment.trafficDensity - d) < 0.01} onClick={() => s.setTrafficDensity(d)}>
                Traffic {Math.round(d * 100)}%
              </Btn>
            ))}
          </div>
        </Section>
        <Section title="Test triggers">
          <div className="flex flex-wrap gap-1">
            <Btn onClick={() => s.simulatePuncture('frontRight')}>Puncture FR</Btn>
            <Btn onClick={() => s.inflateTires()}>Inflate tires</Btn>
            <Btn onClick={() => s.setBatterySoc(12)}>SoC 12%</Btn>
            <Btn onClick={() => s.setBatterySoc(95)}>SoC 95%</Btn>
            <Btn onClick={() => s.setSeatbelt(!s.body.driverSeatbelt)}>Seat belt</Btn>
            <Btn onClick={() => s.clearCollision()}>Clear collision</Btn>
            <Btn onClick={() => s.resetVehicle()}>Reset</Btn>
          </div>
        </Section>
    </div>
  );
}
