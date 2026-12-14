// Raiz: loop de simulação, teclado, automações (navegação, software, mídia, energia) e layout V12.

import { useEffect } from 'react';
import { AppShell } from './components/ui/layout/AppShell';
import { useMediaSync } from './components/ui/apps/media/useMediaSync';
import { applyDemoScenario, applyUiParams } from './dev/scenarios';
import { useSoftwareUpdater } from './hooks/useSoftwareUpdater';
import { startEnergySampling } from './store/energyStore';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useNavigationAutomation } from './hooks/useNavigationAutomation';
import { useSimulationLoop } from './hooks/useSimulationLoop';

const params = new URLSearchParams(window.location.search);
applyDemoScenario(params.get('demo'));
applyUiParams(params);

export function App() {
  useSimulationLoop();
  useKeyboardControls();
  useNavigationAutomation();
  useSoftwareUpdater();
  useMediaSync();
  useEffect(() => startEnergySampling(), []);
  useEffect(() => {
    // Bloqueia o gesto de zoom do Safari (iPad) sobre a interface.
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', prevent);
    return () => document.removeEventListener('gesturestart', prevent);
  }, []);
  return <AppShell />;
}
