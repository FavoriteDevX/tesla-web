// Service worker registration (Workbox via vite-plugin-pwa). Updates automatically.

import { registerSW } from 'virtual:pwa-register';

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  registerSW({
    immediate: true,
    onOfflineReady() {
      console.info('[PWA] Ready to work offline.');
    },
  });
}
