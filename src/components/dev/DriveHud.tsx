// HUD mínimo da Fase 2 (substituído pelo painel esquerdo V12 na Fase 3):
// marcha, velocidade, estado do Autopilot, bateria, limite da via e indicadores.

import { BatteryCharging, Gauge, Lightbulb, ShieldAlert, Snowflake } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { mpsToKph } from '@/sim/math';
import type { Gear } from '@/types/vehicle';

const GEARS: Gear[] = ['P', 'R', 'N', 'D'];

function SteeringIcon({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M3.5 10.5h6.3M14.2 10.5h6.3M12 14.2V21" />
    </svg>
  );
}

export function DriveHud() {
  const gear = useCarStore((s) => s.drive.gear);
  const kph = useCarStore((s) => Math.round(Math.abs(mpsToKph(s.drive.speedMps))));
  const soc = useCarStore((s) => Math.round(s.battery.socPercent));
  const range = useCarStore((s) => Math.round(s.battery.ratedRangeKm));
  const apMode = useCarStore((s) => s.autopilot.mode);
  const setSpeed = useCarStore((s) => s.autopilot.setSpeedKph);
  const limit = useCarStore((s) => s.world.speedLimitKph);
  const exceeded = useCarStore((s) => s.autopilot.speedLimitExceeded);
  const lowBeam = useCarStore((s) => s.lights.lowBeamOn);
  const highBeam = useCarStore((s) => s.lights.highBeamOn);
  const hold = useCarStore((s) => s.drive.holdActive);
  const blinkL = useCarStore((s) => s.lights.blinkerOn && (s.lights.turnSignal === 'left' || s.lights.hazards));
  const blinkR = useCarStore((s) => s.lights.blinkerOn && (s.lights.turnSignal === 'right' || s.lights.hazards));
  const charging = useCarStore((s) => s.charging.status === 'charging');
  const regenLimited = useCarStore((s) => s.drive.regenLimited && s.drive.gear !== 'P');
  const powerKw = useCarStore((s) => Math.round(s.battery.packPowerKw));
  const fcw = useCarStore((s) => s.autopilot.fcwActive || s.autopilot.aebActive);
  const apColor = apMode === 'autosteer' ? '#2f7bff' : apMode === 'tacc' ? '#8fb3ff' : '#5a5a5e';

  return (
    <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-3" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="panel flex items-center gap-5 rounded-2xl px-5 py-3">
        <div className="flex flex-col gap-1">
          {GEARS.map((g) => (
            <span key={g} className={`text-center text-sm font-semibold leading-none ${g === gear ? 'text-ui-text' : 'text-ui-muted/50'}`}>
              {g}
            </span>
          ))}
        </div>
        <div className="flex flex-col items-center">
          <span className="tabular text-6xl font-medium leading-none tracking-tight">{kph}</span>
          <span className="mt-1 text-xs text-ui-muted">km/h</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <SteeringIcon color={apColor} />
          {apMode !== 'off' && <span className="tabular text-xs font-semibold" style={{ color: apColor }}>{setSpeed}</span>}
        </div>
        <div className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border-[3px] bg-white text-black ${exceeded ? 'border-ui-alert' : 'border-[#d0161d]'}`}>
          <span className="tabular text-base font-bold leading-none">{limit}</span>
        </div>
      </div>
      <div className="panel flex items-center gap-3 rounded-2xl px-4 py-2 text-sm">
        <span className={`text-lg ${blinkL ? 'text-ui-green' : 'text-ui-muted/30'}`}>◀</span>
        <div className="flex items-center gap-2">
          <div className="relative h-3 w-12 rounded-sm border border-ui-muted/60">
            <div className="absolute inset-y-0 left-0 rounded-[1px]" style={{ width: `${soc}%`, background: soc < 15 ? '#e82127' : charging ? '#30d158' : '#f5f5f7' }} />
          </div>
          <span className="tabular font-medium">{soc}%</span>
          <span className="tabular text-ui-muted">{range} km</span>
          {charging && <BatteryCharging size={16} className="text-ui-green" />}
        </div>
        <span className="tabular text-ui-muted">
          <Gauge size={14} className="mr-1 inline" />
          {powerKw} kW
        </span>
        {(lowBeam || highBeam) && <Lightbulb size={16} className={highBeam ? 'text-ui-autosteer' : 'text-ui-green'} />}
        {hold && <span className="rounded border border-ui-green px-1 text-xs font-bold text-ui-green">H</span>}
        {regenLimited && <Snowflake size={16} className="text-ui-autosteer" />}
        {fcw && <ShieldAlert size={16} className="text-ui-alert" />}
        <span className={`text-lg ${blinkR ? 'text-ui-green' : 'text-ui-muted/30'}`}>▶</span>
      </div>
    </div>
  );
}
