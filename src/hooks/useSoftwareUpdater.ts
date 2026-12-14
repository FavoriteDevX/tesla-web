// Atualização de software simulada: verificar → disponível → baixar (progresso) → pronta →
// instalar (só em P; tela de instalação) → nova versão + notas da versão.

import { useEffect } from 'react';
import { useCarStore } from '@/store/carStore';
import { AVAILABLE_UPDATE, useUiStore } from '@/store/uiStore';

const DOWNLOAD_S = 12;
const INSTALL_S = 14;

export function useSoftwareUpdater(): void {
  useEffect(() => {
    let checkingFor = 0;
    const timer = window.setInterval(() => {
      const ui = useUiStore.getState();
      const dt = 0.25;
      switch (ui.updateStatus) {
        case 'checking':
          checkingFor += dt;
          if (checkingFor >= 1.5) {
            checkingFor = 0;
            ui.set({ updateStatus: ui.softwareVersion === AVAILABLE_UPDATE ? 'upToDate' : 'available' });
          }
          break;
        case 'downloading': {
          const p = Math.min(1, ui.updateProgress + dt / DOWNLOAD_S);
          ui.set({ updateProgress: p, updateStatus: p >= 1 ? 'ready' : 'downloading' });
          if (p >= 1) useCarStore.getState().notify('SW_ready', 'info', 'Atualização pronta', `Versão ${AVAILABLE_UPDATE} pronta para instalar (veículo em P).`, 6);
          break;
        }
        case 'installing': {
          if (useCarStore.getState().drive.gear !== 'P') {
            ui.set({ updateStatus: 'ready', updateProgress: 1 });
            break;
          }
          const p = Math.min(1, ui.updateProgress + dt / INSTALL_S);
          if (p >= 1) {
            ui.set({ updateStatus: 'idle', updateProgress: 0, softwareVersion: AVAILABLE_UPDATE });
            useCarStore.getState().notify('SW_done', 'info', 'Software atualizado', `Versão ${AVAILABLE_UPDATE} instalada.`, 6);
          } else {
            ui.set({ updateProgress: p });
          }
          break;
        }
        default:
          checkingFor = 0;
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, []);
}
