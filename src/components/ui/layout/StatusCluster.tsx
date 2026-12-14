// Topo do painel esquerdo: PRND, bateria, velocidade, Autopilot, limite da via e telltales.

import { BatteryCharging } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { TIRE_IDS, type Gear } from '@/types/vehicle';
import { TPMS_WARNING_PSI } from '@/sim/tires';
import { speedUnit, speedValue } from '../format';
import { FogIcon, HighBeamIcon, HoldIcon, LowBeamIcon, RegenLimitIcon, SeatbeltIcon, SteeringWheelIcon, TpmsIcon } from '../icons';

const GEARS: Gear[] = ['P', 'R', 'N', 'D'];

function BatteryGauge() {
  const soc = useCarStore((s) => s.battery.socPercent);
  const range = useCarStore((s) => s.battery.ratedRangeKm);
  const charging = useCarStore((s) => s.charging.status === 'charging');
  const units = useCarStore((s) => s.settings.units);
  const asRange = useUiStore((s) => s.batteryAsRange);
  const color = soc < 15 ? '#e82127' : charging ? '#30d158' : 'var(--text)';
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-[14px] w-[30px] rounded-[4px] border-[1.5px] border-current opacity-90">
        <div className="absolute inset-[1.5px] rounded-[2px]" style={{ width: `calc(${Math.max(4, soc)}% - 3px)`, background: color }} />
        <div className="absolute -right-[4px] top-1/2 h-[6px] w-[2.5px] -translate-y-1/2 rounded-r-sm bg-current" />
      </div>
      <span className="tabular text-[15px] font-medium">
        {asRange ? `${Math.round(units === 'imperial' ? range / 1.609 : range)} ${units === 'imperial' ? 'mi' : 'km'}` : `${Math.round(soc)}%`}
      </span>
      {charging && <BatteryCharging size={16} className="text-ui-green" />}
    </div>
  );
}

export function StatusCluster() {
  const gear = useCarStore((s) => s.drive.gear);
  const units = useCarStore((s) => s.settings.units);
  const speed = useCarStore((s) => speedValue(s.drive.speedMps, s.settings.units));
  const apMode = useCarStore((s) => s.autopilot.mode);
  const setSpeed = useCarStore((s) => s.autopilot.setSpeedKph);
  const limit = useCarStore((s) => s.world.speedLimitKph);
  const exceeded = useCarStore((s) => s.autopilot.speedLimitExceeded);
  const construction = useCarStore((s) => s.world.inConstructionZone);
  const lowBeam = useCarStore((s) => s.lights.lowBeamOn);
  const highBeam = useCarStore((s) => s.lights.highBeamOn);
  const fog = useCarStore((s) => s.lights.fogLights);
  const hold = useCarStore((s) => s.drive.holdActive && s.drive.gear !== 'P');
  const belt = useCarStore((s) => !s.body.driverSeatbelt);
  const tpms = useCarStore((s) => TIRE_IDS.some((t) => s.tires[t].pressurePsi < TPMS_WARNING_PSI));
  const regen = useCarStore((s) => s.drive.regenLimited && s.drive.gear !== 'P');
  const blinkL = useCarStore((s) => s.lights.blinkerOn && (s.lights.turnSignal === 'left' || s.lights.hazards));
  const blinkR = useCarStore((s) => s.lights.blinkerOn && (s.lights.turnSignal === 'right' || s.lights.hazards));
  const nag = useCarStore((s) => s.autopilot.nagLevel);
  const apColor = apMode === 'autosteer' ? '#2f7bff' : apMode === 'tacc' ? '#7fa6ff' : 'var(--muted)';
  const apAvailable = gear === 'D';

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 px-5 pb-10 pt-4"
      style={{ paddingTop: 'max(16px, env(safe-area-inset-top))', background: 'linear-gradient(to bottom, var(--left-bg) 0%, var(--left-bg) 62%, transparent 100%)' }}
    >
      <div className="flex items-center justify-between">
        <div className="flex gap-3 text-[15px] font-semibold">
          {GEARS.map((g) => (
            <span key={g} className={g === gear ? 'text-ui-text' : 'text-ui-muted/50'}>
              {g}
            </span>
          ))}
        </div>
        <BatteryGauge />
      </div>

      <div className="mt-2 flex items-center justify-center gap-5">
        <svg width="22" height="22" viewBox="0 0 24 24" className={blinkL ? 'text-ui-green' : 'text-ui-muted/25'}>
          <path d="M3 12 11 4v5h10v6H11v5Z" fill="currentColor" />
        </svg>
        <div className="flex flex-col items-center">
          <span className="tabular text-[64px] font-medium leading-none tracking-tight">{speed}</span>
          <span className="mt-1 text-xs font-medium uppercase tracking-widest text-ui-muted">{speedUnit(units)}</span>
        </div>
        <svg width="22" height="22" viewBox="0 0 24 24" className={blinkR ? 'text-ui-green' : 'text-ui-muted/25'}>
          <path d="M21 12 13 4v5H3v6h10v5Z" fill="currentColor" />
        </svg>
      </div>

      <div className="mt-2 flex items-center justify-center gap-4">
        {apAvailable && (
          <div className="flex items-center gap-1.5" style={{ color: apColor }}>
            <SteeringWheelIcon size={24} className={nag > 0 ? 'animate-pulse' : ''} />
            {apMode !== 'off' && <span className="tabular text-sm font-semibold">{setSpeed}</span>}
          </div>
        )}
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-full border-[3.5px] bg-white text-black ${exceeded ? 'border-ui-alert' : construction ? 'border-[#f08a00]' : 'border-[#c8161d]'}`}
          title="Limite de velocidade"
        >
          <span className="tabular text-[15px] font-bold leading-none">{limit}</span>
        </div>
      </div>

      <div className="mt-3 flex min-h-6 items-center justify-center gap-3">
        {lowBeam && !highBeam && <LowBeamIcon className="text-ui-green" />}
        {highBeam && <HighBeamIcon className="text-ui-autosteer" />}
        {fog && <FogIcon className="text-ui-green" />}
        {hold && <HoldIcon className="text-ui-green" />}
        {regen && <RegenLimitIcon className="text-ui-muted" />}
        {tpms && <TpmsIcon className="text-ui-amber" />}
        {belt && <SeatbeltIcon className="text-ui-alert" />}
      </div>
    </div>
  );
}
