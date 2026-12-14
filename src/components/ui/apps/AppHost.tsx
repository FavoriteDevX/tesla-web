// Renderiza o app aberto (um por vez, como no carro).

import { useUiStore } from '@/store/uiStore';
import { SettingsApp } from '../settings/SettingsApp';
import { ArcadeApp } from './ArcadeApp';
import { BrowserApp } from './BrowserApp';
import { CameraApp } from './CameraApp';
import { ChargersApp } from './ChargersApp';
import { ClimatePanel } from './ClimatePanel';
import { EnergyApp } from './EnergyApp';
import { MediaApp } from './MediaApp';

export function AppHost() {
  const app = useUiStore((s) => s.openApp);
  switch (app) {
    case 'climate':
      return <ClimatePanel />;
    case 'camera':
      return <CameraApp />;
    case 'media':
      return <MediaApp />;
    case 'browser':
      return <BrowserApp />;
    case 'arcade':
      return <ArcadeApp />;
    case 'energy':
      return <EnergyApp />;
    case 'chargers':
      return <ChargersApp />;
    case 'settings':
      return <SettingsApp />;
    case null:
      return null;
  }
}
