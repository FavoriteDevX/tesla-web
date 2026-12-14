// Abas de Configurações (estilo V12). Toda regra de negócio continua em src/sim/commands.

import { BatteryCharging, Lock, LockOpen, PlugZap, Power, Unplug } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { PAINT_COLORS, VEHICLE_SPEC } from '@/config/vehicleSpec';
import type {
  AccelerationMode,
  FcwSensitivity,
  HeadlightMode,
  LaneAssistMode,
  OverheatProtection,
  PaintColor,
  RegenLevel,
  SpeedLimitWarning,
  SteeringMode,
  StoppingMode,
  ThemePreference,
  WiperMode,
} from '@/types/vehicle';
import { PillButton, SectionTitle, Segmented, SettingBlock, SettingRow, Slider, Toggle } from '../primitives';

export function ControlsTab() {
  const s = useCarStore();
  const closures = s.body.closures;
  return (
    <>
      <div className="grid grid-cols-4 gap-2">
        <PillButton active={closures.frunk.open} onClick={() => s.toggleClosure('frunk')}>
          {closures.frunk.open ? 'Fechar' : 'Abrir'} frunk
        </PillButton>
        <PillButton active={closures.trunk.open} onClick={() => s.toggleClosure('trunk')}>
          {closures.trunk.open ? 'Fechar' : 'Abrir'} porta-malas
        </PillButton>
        <PillButton active={closures.chargePort.open} onClick={() => s.toggleClosure('chargePort')}>
          Porta de carga
        </PillButton>
        <PillButton active={s.body.locked} onClick={() => s.toggleLock()}>
          {s.body.locked ? <Lock size={16} /> : <LockOpen size={16} />} {s.body.locked ? 'Travado' : 'Destravado'}
        </PillButton>
      </div>
      <SectionTitle>Luzes</SectionTitle>
      <SettingBlock title="Faróis">
        <Segmented<HeadlightMode>
          value={s.lights.headlightMode}
          onChange={(m) => s.setHeadlightMode(m)}
          options={[
            ['off', 'Desligado'],
            ['parking', 'Posição'],
            ['on', 'Ligado'],
            ['auto', 'Auto'],
          ]}
        />
      </SettingBlock>
      <SettingRow title="Farol alto automático" subtitle="Alterna conforme veículos à frente e luminosidade">
        <Toggle label="Farol alto automático" checked={s.lights.autoHighBeam} onChange={(v) => s.updateLights({ autoHighBeam: v })} />
      </SettingRow>
      <SettingRow title="Faróis de neblina">
        <Toggle label="Neblina" checked={s.lights.fogLights} onChange={(v) => s.updateLights({ fogLights: v })} />
      </SettingRow>
      <SettingRow title="Iluminação ambiente">
        <Toggle label="Iluminação ambiente" checked={s.lights.interiorAmbient} onChange={(v) => s.updateLights({ interiorAmbient: v })} />
      </SettingRow>
      <SectionTitle>Limpadores</SectionTitle>
      <SettingBlock title="Limpadores do para-brisa" subtitle={`Nível atual: ${s.wipers.activeLevel}`}>
        <Segmented<WiperMode>
          value={s.wipers.mode}
          onChange={(m) => s.setWiperMode(m)}
          options={[
            ['off', 'Desl.'],
            ['auto', 'Auto'],
            ['1', 'I'],
            ['2', 'II'],
            ['3', 'III'],
            ['4', 'IIII'],
          ]}
        />
        <div className="mt-2">
          <PillButton onClick={() => s.washWindshield()}>Lavar para-brisa</PillButton>
        </div>
      </SettingBlock>
      <SectionTitle>Vidros e espelhos</SectionTitle>
      <SettingRow title="Ventilar janelas">
        <Toggle label="Ventilar" checked={s.body.windowsVented} onChange={(v) => s.updateBody({ windowsVented: v })} />
      </SettingRow>
      <SettingRow title="Bloqueio infantil">
        <Toggle label="Bloqueio infantil" checked={s.body.childLock} onChange={(v) => s.updateBody({ childLock: v })} />
      </SettingRow>
      <SectionTitle>Atalhos de teclado (laptop)</SectionTitle>
      <p className="text-sm leading-relaxed text-ui-muted">
        W/↑ acelerar · S/↓/Espaço frear · A/D ←/→ volante · E stalk baixo (D · 1× TACC · 2× Autosteer) · Q stalk cima (R / desengata) · P park · N neutro · Z/X setas · H
        pisca-alerta · L faróis · K limpador · +/− velocidade · [ ] distância · F frunk · T porta-malas · C porta de carga · U trava
      </p>
    </>
  );
}

export function PedalsTab() {
  const st = useCarStore((s) => s.settings);
  const update = useCarStore((s) => s.updateSettings);
  return (
    <>
      <SettingBlock title="Aceleração" subtitle="Chill limita aceleração e potência para uma condução mais suave">
        <Segmented<AccelerationMode> value={st.accelerationMode} onChange={(v) => update({ accelerationMode: v })} options={[['chill', 'Chill'], ['standard', 'Padrão'], ['sport', 'Sport']]} />
      </SettingBlock>
      <SettingBlock title="Modo de parada" subtitle="Comportamento ao soltar o acelerador em baixa velocidade">
        <Segmented<StoppingMode> value={st.stoppingMode} onChange={(v) => update({ stoppingMode: v })} options={[['creep', 'Arrasto'], ['roll', 'Rolar'], ['hold', 'Manter']]} />
      </SettingBlock>
      <SettingBlock title="Frenagem regenerativa">
        <Segmented<RegenLevel> value={st.regenLevel} onChange={(v) => update({ regenLevel: v })} options={[['standard', 'Padrão'], ['low', 'Baixa']]} />
      </SettingBlock>
      <SettingBlock title="Modo de direção" subtitle="Altera o esforço e a taxa de resposta do volante">
        <Segmented<SteeringMode> value={st.steeringMode} onChange={(v) => update({ steeringMode: v })} options={[['comfort', 'Conforto'], ['standard', 'Padrão'], ['sport', 'Sport']]} />
      </SettingBlock>
      <SettingRow title="Exigir freio para mudar de marcha" subtitle="Como no veículo real: pise no freio para sair de P">
        <Toggle label="Exigir freio" checked={st.requireBrakeToShift} onChange={(v) => update({ requireBrakeToShift: v })} />
      </SettingRow>
    </>
  );
}

export function ChargingTab() {
  const c = useCarStore((s) => s.charging);
  const b = useCarStore((s) => s.battery);
  const car = useCarStore.getState;
  const plugged = c.cable !== null;
  const status: Record<typeof c.status, string> = {
    disconnected: 'Desconectado',
    connecting: 'Conectando…',
    charging: 'Carregando',
    complete: 'Carga concluída',
    stopped: 'Carga interrompida',
  };
  return (
    <>
      <div className="rounded-2xl bg-ui-surface-2 p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="tabular text-3xl font-semibold">{Math.round(b.socPercent)}%</div>
            <div className="tabular text-sm text-ui-muted">{Math.round(b.ratedRangeKm)} km de autonomia nominal</div>
          </div>
          <div className="text-right">
            <div className={`text-sm font-semibold ${c.status === 'charging' ? 'text-ui-green' : ''}`}>{status[c.status]}</div>
            {c.status === 'charging' && (
              <div className="tabular text-xs text-ui-muted">
                {c.powerKw.toFixed(0)} kW · {c.voltageV.toFixed(0)} V · {c.currentA.toFixed(0)} A · {Math.round(c.minutesToLimit)} min até {c.limitPercent}%
              </div>
            )}
            {plugged && <div className="tabular text-xs text-ui-muted">+{c.energyAddedKwh.toFixed(1)} kWh · +{Math.round(c.rangeAddedKm)} km</div>}
          </div>
        </div>
        <div className="relative mt-3 h-3 rounded-full bg-ui-surface-3">
          <div className="absolute inset-y-0 left-0 rounded-full bg-ui-green" style={{ width: `${b.socPercent}%` }} />
          <div className="absolute -top-1 h-5 w-0.5 bg-ui-text" style={{ left: `${c.limitPercent}%` }} title="Limite de carga" />
        </div>
      </div>
      <SettingBlock title="Limite de carga" subtitle="Diário até 80–90%; 100% apenas para viagens">
        <Slider label="Limite de carga" value={c.limitPercent} min={50} max={100} onChange={(v) => car().setChargeLimit(v)} format={(v) => `${v}%`} accent="#30d158" />
      </SettingBlock>
      <SettingBlock title="Corrente de carga AC" subtitle="Aplica-se a carregadores de parede e portátil">
        <Slider label="Corrente AC" value={c.acCurrentLimitA} min={5} max={VEHICLE_SPEC.onboardChargerMaxA} onChange={(v) => car().setChargeCurrent(v)} format={(v) => `${v} A`} />
      </SettingBlock>
      <SectionTitle>Simular conexão</SectionTitle>
      <div className="flex flex-wrap gap-2">
        <PillButton disabled={plugged} onClick={() => car().plugCharger('supercharger')}>
          <PlugZap size={16} /> Carregador rápido DC
        </PillButton>
        <PillButton disabled={plugged} onClick={() => car().plugCharger('destination')}>
          <PlugZap size={16} /> Wall connector 11,5 kW
        </PillButton>
        <PillButton disabled={plugged} onClick={() => car().plugCharger('mobile')}>
          <PlugZap size={16} /> Portátil 7,4 kW
        </PillButton>
        <PillButton disabled={!plugged} onClick={() => car().setChargingActive(c.status !== 'charging')}>
          <Power size={16} /> {c.status === 'charging' ? 'Parar carga' : 'Iniciar carga'}
        </PillButton>
        <PillButton disabled={!plugged} onClick={() => car().unplugCharger()}>
          <Unplug size={16} /> Desconectar
        </PillButton>
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-ui-muted">
        <BatteryCharging size={14} /> Bateria {b.packTempC.toFixed(0)} °C · {b.thermalMode === 'heating' ? 'aquecendo' : b.thermalMode === 'cooling' ? 'resfriando' : 'térmica estável'}
        {b.preconditioning && ' · pré-condicionando para carga rápida'}
      </p>
    </>
  );
}

export function AutopilotTab() {
  const st = useCarStore((s) => s.settings);
  const update = useCarStore((s) => s.updateSettings);
  const ap = useCarStore((s) => s.autopilot);
  const car = useCarStore.getState;
  return (
    <>
      <SettingRow title="Autosteer" subtitle="Mantém o veículo centralizado na faixa (supervisionado)">
        <Toggle label="Autosteer" checked={st.autosteerEnabled} onChange={(v) => update({ autosteerEnabled: v })} />
      </SettingRow>
      <SettingRow title="Troca de faixa automática" subtitle="Acione a seta com o Autosteer ativo">
        <Toggle label="Troca de faixa automática" checked={st.autoLaneChange} onChange={(v) => update({ autoLaneChange: v })} />
      </SettingRow>
      <SettingRow title="Velocidade definida pelo limite da via">
        <Toggle label="Velocidade pelo limite" checked={st.setSpeedFromLimit} onChange={(v) => update({ setSpeedFromLimit: v })} />
      </SettingRow>
      <SettingBlock title="Desvio da velocidade" subtitle="Somado ao limite ao engatar e no aviso de velocidade">
        <Slider label="Desvio" value={st.speedOffsetKph} min={-10} max={20} onChange={(v) => update({ speedOffsetKph: v })} format={(v) => `${v > 0 ? '+' : ''}${v} km/h`} />
      </SettingBlock>
      <SettingBlock title="Distância de seguimento" subtitle="1 = mais próxima · 7 = mais distante">
        <Slider label="Distância" value={ap.followDistance} min={1} max={7} onChange={(v) => car().setFollowDistance(v)} format={(v) => `${v}`} />
      </SettingBlock>
      <SectionTitle>Segurança ativa</SectionTitle>
      <SettingBlock title="Alerta de colisão frontal">
        <Segmented<FcwSensitivity> value={st.fcwSensitivity} onChange={(v) => update({ fcwSensitivity: v })} options={[['off', 'Desl.'], ['late', 'Tarde'], ['medium', 'Médio'], ['early', 'Cedo']]} />
      </SettingBlock>
      <SettingRow title="Frenagem automática de emergência">
        <Toggle label="AEB" checked={st.aebEnabled} onChange={(v) => update({ aebEnabled: v })} />
      </SettingRow>
      <SettingBlock title="Assistência de permanência em faixa">
        <Segmented<LaneAssistMode> value={st.laneAssist} onChange={(v) => update({ laneAssist: v })} options={[['off', 'Desl.'], ['warning', 'Aviso'], ['assist', 'Assistência']]} />
      </SettingBlock>
      <SettingBlock title="Aviso de limite de velocidade">
        <Segmented<SpeedLimitWarning> value={st.speedLimitWarning} onChange={(v) => update({ speedLimitWarning: v })} options={[['off', 'Desl.'], ['display', 'Visual'], ['chime', 'Sonoro']]} />
      </SettingBlock>
      {ap.autosteerLockedOut && <p className="mt-3 text-sm text-ui-alert">Autosteer indisponível no restante desta viagem (engate P para reabilitar).</p>}
    </>
  );
}

export function DisplayTab() {
  const st = useCarStore((s) => s.settings);
  const update = useCarStore((s) => s.updateSettings);
  const ui = useUiStore();
  return (
    <>
      <SettingBlock title="Aparência" subtitle="Auto alterna pelo nascer e pôr do sol">
        <Segmented<ThemePreference> value={st.theme} onChange={(v) => update({ theme: v })} options={[['auto', 'Auto'], ['dark', 'Escuro'], ['light', 'Claro']]} />
      </SettingBlock>
      <SettingBlock title="Brilho">
        <Slider label="Brilho" value={ui.brightness} min={20} max={100} onChange={(v) => ui.set({ brightness: v })} format={(v) => `${v}%`} />
      </SettingBlock>
      <SettingBlock title="Unidades de distância">
        <Segmented<'metric' | 'imperial'> value={st.units} onChange={(v) => update({ units: v })} options={[['metric', 'Quilômetros'], ['imperial', 'Milhas']]} />
      </SettingBlock>
      <SettingRow title="Exibir bateria como autonomia">
        <Toggle label="Bateria como autonomia" checked={ui.batteryAsRange} onChange={(v) => ui.set({ batteryAsRange: v })} />
      </SettingRow>
      <SettingRow title="Volante virtual na tela" subtitle="Volante, pedais e setas para dirigir pelo toque">
        <Toggle label="Volante virtual" checked={ui.showVirtualControls} onChange={(v) => ui.set({ showVirtualControls: v })} />
      </SettingRow>
      <SectionTitle>Cor da pintura</SectionTitle>
      <div className="mt-2 flex flex-wrap gap-3">
        {(Object.keys(PAINT_COLORS) as PaintColor[]).map((c) => (
          <button key={c} type="button" onClick={() => update({ paintColor: c })} className="flex flex-col items-center gap-1" aria-label={PAINT_COLORS[c].label}>
            <span className={`h-12 w-12 rounded-full border-2 ${st.paintColor === c ? 'border-ui-accent' : 'border-ui-border'}`} style={{ background: PAINT_COLORS[c].hex }} />
            <span className="text-[11px] text-ui-muted">{PAINT_COLORS[c].label}</span>
          </button>
        ))}
      </div>
      <SettingBlock title="Interior">
        <Segmented<'black' | 'white'> value={st.interiorColor} onChange={(v) => update({ interiorColor: v })} options={[['black', 'Preto'], ['white', 'Branco']]} />
      </SettingBlock>
    </>
  );
}

export function SafetyTab() {
  const s = useCarStore();
  const update = s.updateSettings;
  return (
    <>
      <SettingRow title="Modo Sentry" subtitle="Monitora o entorno com o carro estacionado e travado (consome ~250 W)">
        <Toggle label="Sentry" checked={s.body.sentryMode} onChange={(v) => s.updateBody({ sentryMode: v })} />
      </SettingRow>
      <SettingRow title="Travar ao sair dirigindo" subtitle="Trava as portas acima de 8 km/h">
        <Toggle label="Travar ao sair" checked={s.settings.driveAwayLock} onChange={(v) => update({ driveAwayLock: v })} />
      </SettingRow>
      <SettingRow title="Destravar ao engatar P">
        <Toggle label="Destravar em P" checked={s.settings.unlockOnPark} onChange={(v) => update({ unlockOnPark: v })} />
      </SettingRow>
      <SettingRow title="Rebater espelhos ao travar">
        <Toggle label="Rebater espelhos" checked={s.settings.autoFoldMirrors} onChange={(v) => update({ autoFoldMirrors: v })} />
      </SettingRow>
      <SettingBlock title="Proteção contra superaquecimento da cabine" subtitle="Mantém a cabine abaixo de 40 °C com o carro estacionado">
        <Segmented<OverheatProtection> value={s.climate.overheatProtection} onChange={(v) => s.updateClimate({ overheatProtection: v })} options={[['off', 'Desl.'], ['noAc', 'Sem A/C'], ['on', 'Ligado']]} />
      </SettingBlock>
      <SectionTitle>Ocupantes (simulação)</SectionTitle>
      <SettingRow title="Cinto do motorista afivelado">
        <Toggle label="Cinto" checked={s.body.driverSeatbelt} onChange={(v) => s.setSeatbelt(v)} />
      </SettingRow>
      <SettingRow title="Motorista no veículo" subtitle="Sair do carro desliga a climatização (exceto modos de manter)">
        <Toggle label="Motorista presente" checked={s.body.driverPresent} onChange={(v) => s.setDriverPresent(v)} />
      </SettingRow>
    </>
  );
}

function TripCard({ title, km, kwh, onReset }: { title: string; km: number; kwh: number; onReset?: () => void }) {
  return (
    <div className="rounded-2xl bg-ui-surface-2 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{title}</span>
        {onReset && (
          <button type="button" onClick={onReset} className="min-h-9 rounded-lg px-3 text-xs text-ui-accent hover:bg-ui-surface-3">
            Zerar
          </button>
        )}
      </div>
      <div className="tabular mt-2 grid grid-cols-3 gap-2 text-sm">
        <div>
          <div className="text-xs text-ui-muted">Distância</div>
          {km.toFixed(1)} km
        </div>
        <div>
          <div className="text-xs text-ui-muted">Energia</div>
          {kwh.toFixed(2)} kWh
        </div>
        <div>
          <div className="text-xs text-ui-muted">Média</div>
          {km > 0.05 ? Math.round((kwh * 1000) / km) : '—'} Wh/km
        </div>
      </div>
    </div>
  );
}

export function TripsTab() {
  const t = useCarStore((s) => s.trip);
  const odo = useCarStore((s) => s.drive.odometerKm);
  const reset = useCarStore((s) => s.resetTrip);
  return (
    <div className="space-y-3">
      <TripCard title="Viagem atual" km={t.currentDrive.distanceKm} kwh={t.currentDrive.energyKwh} />
      <TripCard title="Desde a última carga" km={t.sinceCharge.distanceKm} kwh={t.sinceCharge.energyKwh} />
      <TripCard title="Viagem A" km={t.tripA.distanceKm} kwh={t.tripA.energyKwh} onReset={() => reset('tripA')} />
      <TripCard title="Viagem B" km={t.tripB.distanceKm} kwh={t.tripB.energyKwh} onReset={() => reset('tripB')} />
      <div className="tabular pt-2 text-sm text-ui-muted">Odômetro {odo.toFixed(1)} km</div>
    </div>
  );
}
