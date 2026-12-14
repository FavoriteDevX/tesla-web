// Settings tabs (V12 style). All business rules stay in src/sim/commands.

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
          {closures.frunk.open ? 'Close' : 'Open'} frunk
        </PillButton>
        <PillButton active={closures.trunk.open} onClick={() => s.toggleClosure('trunk')}>
          {closures.trunk.open ? 'Close' : 'Open'} trunk
        </PillButton>
        <PillButton active={closures.chargePort.open} onClick={() => s.toggleClosure('chargePort')}>
          Charge port
        </PillButton>
        <PillButton active={s.body.locked} onClick={() => s.toggleLock()}>
          {s.body.locked ? <Lock size={16} /> : <LockOpen size={16} />} {s.body.locked ? 'Locked' : 'Unlocked'}
        </PillButton>
      </div>
      <SectionTitle>Lights</SectionTitle>
      <SettingBlock title="Headlights">
        <Segmented<HeadlightMode>
          value={s.lights.headlightMode}
          onChange={(m) => s.setHeadlightMode(m)}
          options={[
            ['off', 'Off'],
            ['parking', 'Parking'],
            ['on', 'On'],
            ['auto', 'Auto'],
          ]}
        />
      </SettingBlock>
      <SettingRow title="Auto high beam" subtitle="Switches based on vehicles ahead and ambient light">
        <Toggle label="Auto high beam" checked={s.lights.autoHighBeam} onChange={(v) => s.updateLights({ autoHighBeam: v })} />
      </SettingRow>
      <SettingRow title="Fog lights">
        <Toggle label="Fog lights" checked={s.lights.fogLights} onChange={(v) => s.updateLights({ fogLights: v })} />
      </SettingRow>
      <SettingRow title="Ambient lighting">
        <Toggle label="Ambient lighting" checked={s.lights.interiorAmbient} onChange={(v) => s.updateLights({ interiorAmbient: v })} />
      </SettingRow>
      <SectionTitle>Wipers</SectionTitle>
      <SettingBlock title="Windshield wipers" subtitle={`Current level: ${s.wipers.activeLevel}`}>
        <Segmented<WiperMode>
          value={s.wipers.mode}
          onChange={(m) => s.setWiperMode(m)}
          options={[
            ['off', 'Off'],
            ['auto', 'Auto'],
            ['1', 'I'],
            ['2', 'II'],
            ['3', 'III'],
            ['4', 'IIII'],
          ]}
        />
        <div className="mt-2">
          <PillButton onClick={() => s.washWindshield()}>Wash windshield</PillButton>
        </div>
      </SettingBlock>
      <SectionTitle>Windows and mirrors</SectionTitle>
      <SettingRow title="Vent windows">
        <Toggle label="Vent windows" checked={s.body.windowsVented} onChange={(v) => s.updateBody({ windowsVented: v })} />
      </SettingRow>
      <SettingRow title="Child lock">
        <Toggle label="Child lock" checked={s.body.childLock} onChange={(v) => s.updateBody({ childLock: v })} />
      </SettingRow>
      <SectionTitle>Keyboard shortcuts (laptop)</SectionTitle>
      <p className="text-sm leading-relaxed text-ui-muted">
        W/↑ accelerate · S/↓/Space brake · A/D ←/→ steer · E stalk down (D · 1× TACC · 2× Autosteer) · Q stalk up (R / disengage) · P park · N neutral · Z/X turn
        signals · H hazards · L headlights · K wipers · +/− set speed · [ ] follow distance · F frunk · T trunk · C charge port · U lock
      </p>
    </>
  );
}

export function PedalsTab() {
  const st = useCarStore((s) => s.settings);
  const update = useCarStore((s) => s.updateSettings);
  return (
    <>
      <SettingBlock title="Acceleration" subtitle="Chill limits acceleration and power for a smoother drive">
        <Segmented<AccelerationMode> value={st.accelerationMode} onChange={(v) => update({ accelerationMode: v })} options={[['chill', 'Chill'], ['standard', 'Standard'], ['sport', 'Sport']]} />
      </SettingBlock>
      <SettingBlock title="Stopping mode" subtitle="Behavior when releasing the accelerator at low speed">
        <Segmented<StoppingMode> value={st.stoppingMode} onChange={(v) => update({ stoppingMode: v })} options={[['creep', 'Creep'], ['roll', 'Roll'], ['hold', 'Hold']]} />
      </SettingBlock>
      <SettingBlock title="Regenerative braking">
        <Segmented<RegenLevel> value={st.regenLevel} onChange={(v) => update({ regenLevel: v })} options={[['standard', 'Standard'], ['low', 'Low']]} />
      </SettingBlock>
      <SettingBlock title="Steering mode" subtitle="Changes steering effort and response rate">
        <Segmented<SteeringMode> value={st.steeringMode} onChange={(v) => update({ steeringMode: v })} options={[['comfort', 'Comfort'], ['standard', 'Standard'], ['sport', 'Sport']]} />
      </SettingBlock>
      <SettingRow title="Require brake to shift" subtitle="Like the real vehicle: press the brake to shift out of P">
        <Toggle label="Require brake to shift" checked={st.requireBrakeToShift} onChange={(v) => update({ requireBrakeToShift: v })} />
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
    disconnected: 'Disconnected',
    connecting: 'Connecting…',
    charging: 'Charging',
    complete: 'Charging complete',
    stopped: 'Charging stopped',
  };
  return (
    <>
      <div className="rounded-2xl bg-ui-surface-2 p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="tabular text-3xl font-semibold">{Math.round(b.socPercent)}%</div>
            <div className="tabular text-sm text-ui-muted">{Math.round(b.ratedRangeKm)} km rated range</div>
          </div>
          <div className="text-right">
            <div className={`text-sm font-semibold ${c.status === 'charging' ? 'text-ui-green' : ''}`}>{status[c.status]}</div>
            {c.status === 'charging' && (
              <div className="tabular text-xs text-ui-muted">
                {c.powerKw.toFixed(0)} kW · {c.voltageV.toFixed(0)} V · {c.currentA.toFixed(0)} A · {Math.round(c.minutesToLimit)} min to {c.limitPercent}%
              </div>
            )}
            {plugged && <div className="tabular text-xs text-ui-muted">+{c.energyAddedKwh.toFixed(1)} kWh · +{Math.round(c.rangeAddedKm)} km</div>}
          </div>
        </div>
        <div className="relative mt-3 h-3 rounded-full bg-ui-surface-3">
          <div className="absolute inset-y-0 left-0 rounded-full bg-ui-green" style={{ width: `${b.socPercent}%` }} />
          <div className="absolute -top-1 h-5 w-0.5 bg-ui-text" style={{ left: `${c.limitPercent}%` }} title="Charge limit" />
        </div>
      </div>
      <SettingBlock title="Charge limit" subtitle="Daily up to 80–90%; 100% for trips only">
        <Slider label="Charge limit" value={c.limitPercent} min={50} max={100} onChange={(v) => car().setChargeLimit(v)} format={(v) => `${v}%`} accent="#30d158" />
      </SettingBlock>
      <SettingBlock title="AC charge current" subtitle="Applies to wall and mobile chargers">
        <Slider label="AC current" value={c.acCurrentLimitA} min={5} max={VEHICLE_SPEC.onboardChargerMaxA} onChange={(v) => car().setChargeCurrent(v)} format={(v) => `${v} A`} />
      </SettingBlock>
      <SectionTitle>Simulate connection</SectionTitle>
      <div className="flex flex-wrap gap-2">
        <PillButton disabled={plugged} onClick={() => car().plugCharger('supercharger')}>
          <PlugZap size={16} /> DC fast charger
        </PillButton>
        <PillButton disabled={plugged} onClick={() => car().plugCharger('destination')}>
          <PlugZap size={16} /> Wall connector 11.5 kW
        </PillButton>
        <PillButton disabled={plugged} onClick={() => car().plugCharger('mobile')}>
          <PlugZap size={16} /> Mobile 7.4 kW
        </PillButton>
        <PillButton disabled={!plugged} onClick={() => car().setChargingActive(c.status !== 'charging')}>
          <Power size={16} /> {c.status === 'charging' ? 'Stop charging' : 'Start charging'}
        </PillButton>
        <PillButton disabled={!plugged} onClick={() => car().unplugCharger()}>
          <Unplug size={16} /> Unplug
        </PillButton>
      </div>
      <p className="mt-2 flex items-center gap-1 text-xs text-ui-muted">
        <BatteryCharging size={14} /> Battery {b.packTempC.toFixed(0)} °C · {b.thermalMode === 'heating' ? 'heating' : b.thermalMode === 'cooling' ? 'cooling' : 'thermally stable'}
        {b.preconditioning && ' · preconditioning for fast charging'}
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
      <SettingRow title="Autosteer" subtitle="Keeps the vehicle centered in its lane (supervised)">
        <Toggle label="Autosteer" checked={st.autosteerEnabled} onChange={(v) => update({ autosteerEnabled: v })} />
      </SettingRow>
      <SettingRow title="Auto lane change" subtitle="Use the turn signal while Autosteer is active">
        <Toggle label="Auto lane change" checked={st.autoLaneChange} onChange={(v) => update({ autoLaneChange: v })} />
      </SettingRow>
      <SettingRow title="Set speed from the speed limit">
        <Toggle label="Set speed from limit" checked={st.setSpeedFromLimit} onChange={(v) => update({ setSpeedFromLimit: v })} />
      </SettingRow>
      <SettingBlock title="Speed offset" subtitle="Added to the limit when engaging and for the speed warning">
        <Slider label="Speed offset" value={st.speedOffsetKph} min={-10} max={20} onChange={(v) => update({ speedOffsetKph: v })} format={(v) => `${v > 0 ? '+' : ''}${v} km/h`} />
      </SettingBlock>
      <SettingBlock title="Following distance" subtitle="1 = closest · 7 = farthest">
        <Slider label="Following distance" value={ap.followDistance} min={1} max={7} onChange={(v) => car().setFollowDistance(v)} format={(v) => `${v}`} />
      </SettingBlock>
      <SectionTitle>Active safety</SectionTitle>
      <SettingBlock title="Forward collision warning">
        <Segmented<FcwSensitivity> value={st.fcwSensitivity} onChange={(v) => update({ fcwSensitivity: v })} options={[['off', 'Off'], ['late', 'Late'], ['medium', 'Medium'], ['early', 'Early']]} />
      </SettingBlock>
      <SettingRow title="Automatic emergency braking">
        <Toggle label="AEB" checked={st.aebEnabled} onChange={(v) => update({ aebEnabled: v })} />
      </SettingRow>
      <SettingBlock title="Lane departure avoidance">
        <Segmented<LaneAssistMode> value={st.laneAssist} onChange={(v) => update({ laneAssist: v })} options={[['off', 'Off'], ['warning', 'Warning'], ['assist', 'Assist']]} />
      </SettingBlock>
      <SettingBlock title="Speed limit warning">
        <Segmented<SpeedLimitWarning> value={st.speedLimitWarning} onChange={(v) => update({ speedLimitWarning: v })} options={[['off', 'Off'], ['display', 'Display'], ['chime', 'Chime']]} />
      </SettingBlock>
      {ap.autosteerLockedOut && <p className="mt-3 text-sm text-ui-alert">Autosteer unavailable for the rest of this drive (shift into P to re-enable).</p>}
    </>
  );
}

export function DisplayTab() {
  const st = useCarStore((s) => s.settings);
  const update = useCarStore((s) => s.updateSettings);
  const ui = useUiStore();
  return (
    <>
      <SettingBlock title="Appearance" subtitle="Auto switches at sunrise and sunset">
        <Segmented<ThemePreference> value={st.theme} onChange={(v) => update({ theme: v })} options={[['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light']]} />
      </SettingBlock>
      <SettingBlock title="Brightness">
        <Slider label="Brightness" value={ui.brightness} min={20} max={100} onChange={(v) => ui.set({ brightness: v })} format={(v) => `${v}%`} />
      </SettingBlock>
      <SettingBlock title="Distance units">
        <Segmented<'metric' | 'imperial'> value={st.units} onChange={(v) => update({ units: v })} options={[['metric', 'Kilometers'], ['imperial', 'Miles']]} />
      </SettingBlock>
      <SettingRow title="Show battery as range">
        <Toggle label="Show battery as range" checked={ui.batteryAsRange} onChange={(v) => ui.set({ batteryAsRange: v })} />
      </SettingRow>
      <SettingRow title="On-screen virtual wheel" subtitle="Wheel, pedals and turn signals for touch driving">
        <Toggle label="Virtual wheel" checked={ui.showVirtualControls} onChange={(v) => ui.set({ showVirtualControls: v })} />
      </SettingRow>
      <SectionTitle>Paint color</SectionTitle>
      <div className="mt-2 flex flex-wrap gap-3">
        {(Object.keys(PAINT_COLORS) as PaintColor[]).map((c) => (
          <button key={c} type="button" onClick={() => update({ paintColor: c })} className="flex flex-col items-center gap-1" aria-label={PAINT_COLORS[c].label}>
            <span className={`h-12 w-12 rounded-full border-2 ${st.paintColor === c ? 'border-ui-accent' : 'border-ui-border'}`} style={{ background: PAINT_COLORS[c].hex }} />
            <span className="text-[11px] text-ui-muted">{PAINT_COLORS[c].label}</span>
          </button>
        ))}
      </div>
      <SettingBlock title="Interior">
        <Segmented<'black' | 'white'> value={st.interiorColor} onChange={(v) => update({ interiorColor: v })} options={[['black', 'Black'], ['white', 'White']]} />
      </SettingBlock>
    </>
  );
}

export function SafetyTab() {
  const s = useCarStore();
  const update = s.updateSettings;
  return (
    <>
      <SettingRow title="Sentry Mode" subtitle="Monitors the surroundings while parked and locked (draws ~250 W)">
        <Toggle label="Sentry" checked={s.body.sentryMode} onChange={(v) => s.updateBody({ sentryMode: v })} />
      </SettingRow>
      <SettingRow title="Drive-away locking" subtitle="Locks the doors above 8 km/h">
        <Toggle label="Drive-away locking" checked={s.settings.driveAwayLock} onChange={(v) => update({ driveAwayLock: v })} />
      </SettingRow>
      <SettingRow title="Unlock on park">
        <Toggle label="Unlock on park" checked={s.settings.unlockOnPark} onChange={(v) => update({ unlockOnPark: v })} />
      </SettingRow>
      <SettingRow title="Fold mirrors on lock">
        <Toggle label="Fold mirrors on lock" checked={s.settings.autoFoldMirrors} onChange={(v) => update({ autoFoldMirrors: v })} />
      </SettingRow>
      <SettingBlock title="Cabin overheat protection" subtitle="Keeps the cabin below 40 °C while parked">
        <Segmented<OverheatProtection> value={s.climate.overheatProtection} onChange={(v) => s.updateClimate({ overheatProtection: v })} options={[['off', 'Off'], ['noAc', 'No A/C'], ['on', 'On']]} />
      </SettingBlock>
      <SectionTitle>Occupants (simulation)</SectionTitle>
      <SettingRow title="Driver seat belt fastened">
        <Toggle label="Seat belt" checked={s.body.driverSeatbelt} onChange={(v) => s.setSeatbelt(v)} />
      </SettingRow>
      <SettingRow title="Driver in the vehicle" subtitle="Leaving the car turns climate off (except keep modes)">
        <Toggle label="Driver present" checked={s.body.driverPresent} onChange={(v) => s.setDriverPresent(v)} />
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
            Reset
          </button>
        )}
      </div>
      <div className="tabular mt-2 grid grid-cols-3 gap-2 text-sm">
        <div>
          <div className="text-xs text-ui-muted">Distance</div>
          {km.toFixed(1)} km
        </div>
        <div>
          <div className="text-xs text-ui-muted">Energy</div>
          {kwh.toFixed(2)} kWh
        </div>
        <div>
          <div className="text-xs text-ui-muted">Average</div>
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
      <TripCard title="Current drive" km={t.currentDrive.distanceKm} kwh={t.currentDrive.energyKwh} />
      <TripCard title="Since last charge" km={t.sinceCharge.distanceKm} kwh={t.sinceCharge.energyKwh} />
      <TripCard title="Trip A" km={t.tripA.distanceKm} kwh={t.tripA.energyKwh} onReset={() => reset('tripA')} />
      <TripCard title="Trip B" km={t.tripB.distanceKm} kwh={t.tripB.energyKwh} onReset={() => reset('tripB')} />
      <div className="tabular pt-2 text-sm text-ui-muted">Odometer {odo.toFixed(1)} km</div>
    </div>
  );
}
