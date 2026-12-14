// Configurações: lista de abas à esquerda e conteúdo à direita (estilo V12).

import { BatteryCharging, Car, Download, Gauge, Monitor, Route, ShieldCheck, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { useUiStore, type SettingsTab } from '@/store/uiStore';
import { AppWindow } from '../apps/AppWindow';
import { SteeringWheelIcon } from '../icons';
import { AutopilotTab, ChargingTab, ControlsTab, DisplayTab, PedalsTab, SafetyTab, TripsTab } from './tabs';
import { SoftwareTab } from './SoftwareTab';
import { TelemetryPanel } from './TelemetryPanel';

const TABS: [SettingsTab, string, ReactNode][] = [
  ['controls', 'Controles', <Car key="c" size={20} />],
  ['pedals', 'Pedais e Direção', <Gauge key="p" size={20} />],
  ['charging', 'Carregamento', <BatteryCharging key="b" size={20} />],
  ['autopilot', 'Autopilot', <SteeringWheelIcon key="a" size={20} />],
  ['display', 'Tela', <Monitor key="d" size={20} />],
  ['safety', 'Segurança', <ShieldCheck key="s" size={20} />],
  ['trips', 'Viagens', <Route key="t" size={20} />],
  ['software', 'Software', <Download key="w" size={20} />],
  ['service', 'Serviço', <Wrench key="v" size={20} />],
];

function Content({ tab }: { tab: SettingsTab }) {
  switch (tab) {
    case 'controls':
      return <ControlsTab />;
    case 'pedals':
      return <PedalsTab />;
    case 'charging':
      return <ChargingTab />;
    case 'autopilot':
      return <AutopilotTab />;
    case 'display':
      return <DisplayTab />;
    case 'safety':
      return <SafetyTab />;
    case 'trips':
      return <TripsTab />;
    case 'software':
      return <SoftwareTab />;
    case 'service':
      return <TelemetryPanel />;
  }
}

export function SettingsApp() {
  const tab = useUiStore((s) => s.settingsTab);
  const set = useUiStore((s) => s.set);
  const label = TABS.find(([t]) => t === tab)?.[1] ?? '';
  return (
    <AppWindow title="Configurações" size="full">
      <div className="flex h-full">
        <nav className="no-scrollbar w-56 shrink-0 overflow-y-auto border-r border-ui-border p-2" aria-label="Seções">
          {TABS.map(([t, name, icon]) => (
            <button
              key={t}
              type="button"
              onClick={() => set({ settingsTab: t })}
              className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] ${tab === t ? 'bg-ui-surface-2 font-semibold' : 'text-ui-text/85 hover:bg-ui-surface-2'}`}
            >
              {icon}
              {name}
            </button>
          ))}
        </nav>
        <div className="no-scrollbar min-w-0 flex-1 overflow-y-auto px-6 py-5">
          <h3 className="mb-3 text-xl font-semibold">{label}</h3>
          <Content tab={tab} />
        </div>
      </div>
    </AppWindow>
  );
}
