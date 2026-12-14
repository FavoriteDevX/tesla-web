// Aba Software: versão, hardware, atualização simulada e notas da versão.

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
        <div className="text-xs uppercase tracking-[0.12em] text-ui-muted">Versão</div>
        <div className="tabular mt-1 text-3xl font-semibold">{ui.softwareVersion}</div>
        <div className="mt-1 text-sm text-ui-muted">
          Interface {SOFTWARE_INFO.uiGeneration} · canal {SOFTWARE_INFO.releaseChannel}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {(ui.updateStatus === 'idle' || ui.updateStatus === 'upToDate') && (
            <PillButton onClick={() => ui.set({ updateStatus: 'checking' })}>
              <RefreshCw size={16} /> Verificar atualizações
            </PillButton>
          )}
          {ui.updateStatus === 'checking' && <span className="text-sm text-ui-muted">Verificando…</span>}
          {ui.updateStatus === 'upToDate' && <span className="text-sm text-ui-green">O software está atualizado.</span>}
          {ui.updateStatus === 'available' && (
            <PillButton tone="primary" onClick={() => ui.set({ updateStatus: 'downloading', updateProgress: 0 })}>
              <Download size={16} /> Baixar {AVAILABLE_UPDATE}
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
                Instalar agora
              </PillButton>
              {gear !== 'P' && <span className="text-sm text-ui-muted">Engate P para instalar.</span>}
            </>
          )}
        </div>
      </div>
      <SectionTitle>Notas da versão {ui.softwareVersion}</SectionTitle>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <SectionTitle>Veículo</SectionTitle>
      <SettingRow title="Modelo">{VEHICLE_SPEC.modelName}</SettingRow>
      <SettingRow title="VIN">
        <span className="tabular">{SOFTWARE_INFO.vin}</span>
      </SettingRow>
      <SettingRow title="Odômetro">
        <span className="tabular">{odo.toFixed(1)} km</span>
      </SettingRow>
      <SettingRow title="Computador de condução">{SOFTWARE_INFO.autopilotComputer}</SettingRow>
      <SettingRow title="Central multimídia">{SOFTWARE_INFO.infotainment}</SettingRow>
      <SettingRow title="Sensores">
        {SOFTWARE_INFO.cameras} câmeras · {SOFTWARE_INFO.radar}
      </SettingRow>
      <SettingRow title="Dados de navegação">{SOFTWARE_INFO.navigationDataVersion}</SettingRow>
    </>
  );
}

/** Tela cheia durante a instalação (o carro fica indisponível). */
export function InstallOverlay() {
  const status = useUiStore((s) => s.updateStatus);
  const progress = useUiStore((s) => s.updateProgress);
  if (status !== 'installing') return null;
  return (
    <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-5 bg-black text-white">
      <div className="text-xl font-semibold">Instalando atualização {AVAILABLE_UPDATE}</div>
      <div className="h-2 w-80 rounded-full bg-white/15">
        <div className="h-2 rounded-full bg-white" style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="tabular text-sm text-white/60">{Math.round(progress * 100)}% · não opere o veículo</div>
    </div>
  );
}
