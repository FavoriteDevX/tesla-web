// Layout V12: painel esquerdo 35% (veículo) | painel direito 65% (mapa e apps) + dock fixo.

import { useEffect } from 'react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { resolveTheme } from '@/theme/sceneTheme';
import { Dock } from '../dock/Dock';
import { InstallOverlay } from '../settings/SoftwareTab';
import { LeftPanel } from './LeftPanel';
import { RightPanel } from './RightPanel';

export function AppShell() {
  const pref = useCarStore((s) => s.settings.theme);
  const isDark = useCarStore((s) => s.environment.isDark);
  const brightness = useUiStore((s) => s.brightness);
  const theme = resolveTheme(pref, isDark);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#f2f2f2');
  }, [theme]);

  return (
    <main className="flex h-full w-full flex-col bg-ui-bg text-ui-text">
      <div className="flex min-h-0 flex-1">
        <div className="h-full w-[35%] min-w-[300px] border-r border-ui-border">
          <LeftPanel />
        </div>
        <div className="h-full min-w-0 flex-1">
          <RightPanel theme={theme} />
        </div>
      </div>
      <Dock />
      <InstallOverlay />
      {brightness < 100 && <div className="screen-dimmer" style={{ opacity: (100 - brightness) / 100 * 0.6 }} />}
    </main>
  );
}
