import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import { App } from './App';
import { registerServiceWorker } from './pwa/registerSW';

registerServiceWorker();

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root ausente');
// Sem StrictMode: o duplo mount de efeitos em dev conflita com as raízes React criadas
// pelo <Html> do drei (botões 3D) no React 19. Produção não é afetada.
createRoot(root).render(<App />);

// Acesso de depuração/E2E à store apenas em desenvolvimento.
if (import.meta.env.DEV) {
  void import('./store/carStore').then(({ useCarStore }) => {
    window.__car = useCarStore;
  });
}

declare global {
  interface Window {
    __car?: typeof import('./store/carStore').useCarStore;
    __scene?: import('three').Scene;
  }
}
