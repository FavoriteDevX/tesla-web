// Software tab: version, hardware, simulated update and release notes.

import { Download, RefreshCw } from 'lucide-react';
import { SOFTWARE_INFO } from '@/config/software';
import { VEHICLE_SPEC } from '@/config/vehicleSpec';
import { useCarStore } from '@/store/carStore';
import { AVAILABLE_UPDATE, RELEASE_NOTES, useUiStore } from '@/store/uiStore';
import { PillButton, SectionTitle, SettingRow } from '../primitives';

export function SoftwareTab() {
  const ui = useUiStore();
  const gear = useCarStore((s) => s.drive.gear);
  const odo = useCarStore((s) => s.drive.odometerKm);
  const notes = RELEASE_NOTES[ui.softwareVersion] ?? RELEASE_NOTES[SOFTWARE_INFO.version];
  return (
    <>
      <div className="rounded-2xl bg-ui-surface-2 p-5">
        <div className="text-xs uppercase tracking-[0.12em] text-ui-muted">Version</div>
        <div className="tabular mt-1 text-3xl font-semibold">{ui.softwareVersion}</div>
        <div className="mt-1 text-sm text-ui-muted">
          Interface {SOFTWARE_INFO.uiGeneration} · {SOFTWARE_INFO.releaseChannel} channel
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {(ui.updateStatus === 'idle' || ui.updateStatus === 'upToDate') && (
            <PillButton onClick={() => ui.set({ updateStatus: 'checking' })}>
              <RefreshCw size={16} /> Check for updates
            </PillButton>
          )}
          {ui.updateStatus === 'checking' && <span className="text-sm text-ui-muted">Checking…</span>}
          {ui.updateStatus === 'upToDate' && <span className="text-sm text-ui-green">Software is up to date.</span>}
          {ui.updateStatus === 'available' && (
            <PillButton tone="primary" onClick={() => ui.set({ updateStatus: 'downloading', updateProgress: 0 })}>
              <Download size={16} /> Download {AVAILABLE_UPDATE}
            </PillButton>
          )}
          {ui.updateStatus === 'downloading' && (
            <div className="flex min-w-64 items-center gap-3">
              <div className="relative h-2 flex-1 rounded-full bg-ui-surface-3">
                <div className="absolute inset-y-0 left-0 rounded-full bg-ui-accent" style={{ width: `${ui.updateProgress * 100}%` }} />
              </div>
              <span className="tabular text-sm">{Math.round(ui.updateProgress * 100)}%</span>
            </div>
          )}
          {ui.updateStatus === 'ready' && (
            <>
              <PillButton tone="primary" disabled={gear !== 'P'} onClick={() => ui.set({ updateStatus: 'installing', updateProgress: 0 })}>
                Install now
              </PillButton>
              {gear !== 'P' && <span className="text-sm text-ui-muted">Shift into P to install.</span>}
            </>
          )}
        </div>
      </div>
      <SectionTitle>Release notes {ui.softwareVersion}</SectionTitle>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <SectionTitle>Vehicle</SectionTitle>
      <SettingRow title="Model">{VEHICLE_SPEC.modelName}</SettingRow>
      <SettingRow title="VIN">
        <span className="tabular">{SOFTWARE_INFO.vin}</span>
      </SettingRow>
      <SettingRow title="Odometer">
        <span className="tabular">{odo.toFixed(1)} km</span>
      </SettingRow>
      <SettingRow title="Autopilot computer">{SOFTWARE_INFO.autopilotComputer}</SettingRow>
      <SettingRow title="Infotainment">{SOFTWARE_INFO.infotainment}</SettingRow>
      <SettingRow title="Sensors">
        {SOFTWARE_INFO.cameras} cameras · radar: {SOFTWARE_INFO.radar}
      </SettingRow>
      <SettingRow title="Navigation data">{SOFTWARE_INFO.navigationDataVersion}</SettingRow>
    </>
  );
}

/** Full screen during installation (the car is unavailable). */
export function InstallOverlay() {
  const status = useUiStore((s) => s.updateStatus);
  const progress = useUiStore((s) => s.updateProgress);
  if (status !== 'installing') return null;
  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-5 bg-black text-white">
      <div className="text-xl font-semibold">Installing update {AVAILABLE_UPDATE}</div>
      <div className="h-2 w-80 rounded-full bg-white/15">
        <div className="h-2 rounded-full bg-white" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="tabular text-sm text-white/60">{Math.round(progress * 100)}% · do not operate the vehicle</div>
    </div>
  );
}
