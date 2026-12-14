// Climatização completa: liga/desliga, auto, temperaturas, ventilador, A/C, recirculação,
// desembaçadores, aquecimento dos 5 bancos e do volante, modos manter/cachorro/acampamento.

import { Fan, Power, Snowflake, Wind } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { CLIMATE_MAX_C, CLIMATE_MIN_C } from '@/sim/climate';
import type { KeepClimateMode, SeatId } from '@/types/vehicle';
import { AppWindow } from './AppWindow';
import { PillButton, Segmented, Slider, Toggle } from '../primitives';
import { SeatHeatIcon } from '../icons';
import { temperature } from '../format';

const SEATS: [SeatId, string][] = [
  ['driver', 'Motorista'],
  ['passenger', 'Passageiro'],
  ['rearLeft', 'Tras. esq.'],
  ['rearCenter', 'Tras. centro'],
  ['rearRight', 'Tras. dir.'],
];

export function ClimatePanel() {
  const c = useCarStore((s) => s.climate);
  const units = useCarStore((s) => s.settings.units);
  const outside = useCarStore((s) => s.environment.outsideTempC);
  const update = useCarStore((s) => s.updateClimate);
  const setTemp = useCarStore((s) => s.setCabinTemp);
  const fmt = (t: number) => (t <= CLIMATE_MIN_C ? 'LO' : t >= CLIMATE_MAX_C ? 'HI' : temperature(t, units, 1));
  return (
    <AppWindow title="Climatização" size="lg">
      <div className="no-scrollbar h-full overflow-y-auto px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PillButton active={c.on} onClick={() => update({ on: !c.on })}>
              <Power size={18} /> {c.on ? 'Ligado' : 'Desligado'}
            </PillButton>
            <PillButton active={c.auto} onClick={() => update({ auto: !c.auto })}>
              AUTO
            </PillButton>
            <PillButton active={c.acOn} onClick={() => update({ acOn: !c.acOn })}>
              <Snowflake size={18} /> A/C
            </PillButton>
            <PillButton active={c.recirculate} onClick={() => update({ recirculate: !c.recirculate })}>
              <Wind size={18} /> Recircular
            </PillButton>
          </div>
          <div className="tabular text-sm text-ui-muted">
            Interior {temperature(c.cabinTempC, units, 1)} · Exterior {temperature(outside, units, 1)} · {c.hvacPowerKw.toFixed(1)} kW
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-ui-muted">Motorista</span>
              <span className="tabular font-semibold">{fmt(c.driverTempC)}</span>
            </div>
            <Slider label="Temperatura do motorista" value={c.driverTempC} min={CLIMATE_MIN_C} max={CLIMATE_MAX_C} step={0.5} onChange={(v) => setTemp('driver', v)} accent="#ff6a3d" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-ui-muted">Passageiro {c.sync && '(sincronizado)'}</span>
              <span className="tabular font-semibold">{fmt(c.passengerTempC)}</span>
            </div>
            <Slider label="Temperatura do passageiro" value={c.passengerTempC} min={CLIMATE_MIN_C} max={CLIMATE_MAX_C} step={0.5} onChange={(v) => setTemp('passenger', v)} accent="#ff6a3d" />
          </div>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <Fan size={20} className="text-ui-muted" />
          <div className="flex-1">
            <Slider label="Ventilador" value={c.fanSpeed} min={0} max={10} onChange={(v) => update({ fanSpeed: v, auto: false })} format={(v) => (c.auto ? `AUTO ${v}` : `${v}`)} />
          </div>
          <div className="flex items-center gap-2 text-sm">
            Sincronizar <Toggle label="Sincronizar temperaturas" checked={c.sync} onChange={(v) => update({ sync: v, passengerTempC: v ? c.driverTempC : c.passengerTempC })} />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <PillButton active={c.defrostFront} onClick={() => update({ defrostFront: !c.defrostFront })}>
            Desembaçador dianteiro
          </PillButton>
          <PillButton active={c.defrostRear} onClick={() => update({ defrostRear: !c.defrostRear })}>
            Desembaçador traseiro
          </PillButton>
          <PillButton active={c.steeringWheelHeater} onClick={() => update({ steeringWheelHeater: !c.steeringWheelHeater })}>
            Volante aquecido
          </PillButton>
        </div>

        <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Aquecimento dos bancos</h3>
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

        <h3 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-ui-muted">Manter climatização ao sair</h3>
        <Segmented<KeepClimateMode>
          value={c.keepClimate}
          onChange={(v) => update({ keepClimate: v, on: v !== 'off' ? true : c.on })}
          options={[
            ['off', 'Desligado'],
            ['on', 'Manter'],
            ['dog', 'Modo pet'],
            ['camp', 'Acampamento'],
          ]}
        />
        {c.keepClimate === 'dog' && <p className="mt-2 text-xs text-ui-muted">A tela exibirá que o pet está seguro e a temperatura da cabine.</p>}
      </div>
    </AppWindow>
  );
}
