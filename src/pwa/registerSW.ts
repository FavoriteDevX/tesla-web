// Registro do service worker (Workbox via vite-plugin-pwa). Atualiza automaticamente.

import { registerSW } from 'virtual:pwa-register';

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  registerSW({
    immediate: true,
    onOfflineReady() {
      console.info('[PWA] Pronto para uso offline.');
    },
  });
}
