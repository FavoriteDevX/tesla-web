// Full climate control: on/off, auto, temperatures, fan, A/C, recirculation, defrosters,
// heating for all 5 seats and the steering wheel, keep/dog/camp modes.

import { Fan, Power, Snowflake, Wind } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { CLIMATE_MAX_C, CLIMATE_MIN_C } from '@/sim/climate';
import type { KeepClimateMode, SeatId } from '@/types/vehicle';
import { AppWindow } from './AppWindow';
import { PillButton, Segmented, Slider, Toggle } from '../primitives';
import { SeatHeatIcon } from '../icons';
import { temperature } from '../format';

const SEATS: [SeatId, string][] = [
  ['driver', 'Driver'],
  ['passenger', 'Passenger'],
  ['rearLeft', 'Rear left'],
  ['rearCenter', 'Rear center'],
  ['rearRight', 'Rear right'],
];

export function ClimatePanel() {
  const c = useCarStore((s) => s.climate);
  const units = useCarStore((s) => s.settings.units);
  const outside = useCarStore((s) => s.environment.outsideTempC);
  const update = useCarStore((s) => s.updateClimate);
  const setTemp = useCarStore((s) => s.setCabinTemp);
  const fmt = (t: number) => (t <= CLIMATE_MIN_C ? 'LO' : t >= CLIMATE_MAX_C ? 'HI' : temperature(t, units, 1));
  return (
    <AppWindow title="Climate" size="lg">
      <div className="no-scrollbar h-full overflow-y-auto px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PillButton active={c.on} onClick={() => update({ on: !c.on })}>
              <Power size={18} /> {c.on ? 'On' : 'Off'}
            </PillButton>
            <PillButton active={c.auto} onClick={() => update({ auto: !c.auto })}>
              AUTO
            </PillButton>
            <PillButton active={c.acOn} onClick={() => update({ acOn: !c.acOn })}>
              <Snowflake size={18} /> A/C
            </PillButton>
            <PillButton active={c.recirculate} onClick={() => update({ recirculate: !c.recirculate })}>
              <Wind size={18} /> Recirculate
            </PillButton>
          </div>
          <div className="tabular text-sm text-ui-muted">
            Inside {temperature(c.cabinTempC, units, 1)} · Outside {temperature(outside, units, 1)} · {c.hvacPowerKw.toFixed(1)} kW
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-ui-muted">Driver</span>
              <span className="tabular font-semibold">{fmt(c.driverTempC)}</span>
            </div>
            <Slider label="Driver temperature" value={c.driverTempC} min={CLIMATE_MIN_C} max={CLIMATE_MAX_C} step={0.5} onChange={(v) => setTemp('driver', v)} accent="#ff6a3d" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-ui-muted">Passenger {c.sync && '(synced)'}</span>
              <span className="tabular font-semibold">{fmt(c.passengerTempC)}</span>
            </div>
            <Slider label="Passenger temperature" value={c.passengerTempC} min={CLIMATE_MIN_C} max={CLIMATE_MAX_C} step={0.5} onChange={(v) => setTemp('passenger', v)} accent="#ff6a3d" />
          </div>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <Fan size={20} className="text-ui-muted" />
          <div className="flex-1">
            <Slider label="Fan" value={c.fanSpeed} min={0} max={10} onChange={(v) => update({ fanSpeed: v, auto: false })} format={(v) => (c.auto ? `AUTO ${v}` : `${v}`)} />
          </div>
          <div className="flex items-center gap-2 text-sm">
            Sync <Toggle label="Sync temperatures" checked={c.sync} onChange={(v) => update({ sync: v, passengerTempC: v ? c.driverTempC : c.passengerTempC })} />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <PillButton active={c.defrostFront} onClick={() => update({ defrostFront: !c.defrostFront })}>
            Front defrost
          </PillButton>
          <PillButton active={c.defrostRear} onClick={() => update({ defrostRear: !c.defrostRear })}>
            Rear defrost
          </PillButton>
          <PillButton active={c.steeringWheelHeater} onClick={() => update({ steeringWheelHeater: !c.steeringWheelHeater })}>
            Heated steering wheel
          </PillButton>
        </div>

        <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Seat heaters</h3>
        <div className="grid grid-cols-5 gap-2">
          {SEATS.map(([seat, label]) => (
            <button
              key={seat}
              type="button"
              onClick={() => update({ seatHeaters: { ...c.seatHeaters, [seat]: (c.seatHeaters[seat] + 3) % 4 } })}
              className="flex flex-col items-center gap-1 rounded-2xl bg-ui-surface-2 py-3"
            >
              <SeatHeatIcon size={28} level={c.seatHeaters[seat]} />
              <span className="text-xs">{label}</span>
            </button>
          ))}
        </div>

        <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Keep climate on when leaving</h3>
        <Segmented<KeepClimateMode>
          value={c.keepClimate}
          onChange={(v) => update({ keepClimate: v, on: v !== 'off' ? true : c.on })}
          options={[
            ['off', 'Off'],
            ['on', 'Keep'],
            ['dog', 'Pet mode'],
            ['camp', 'Camp'],
          ]}
        />
        {c.keepClimate === 'dog' && <p className="mt-2 text-xs text-ui-muted">The screen will show that your pet is safe and the cabin temperature.</p>}
      </div>
    </AppWindow>
  );
}
