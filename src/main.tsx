import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import { App } from './App';
import { registerServiceWorker } from './pwa/registerSW';

registerServiceWorker();

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root ausente');
// No StrictMode: the double effect mount in dev conflicts with the React roots created
// by drei <Html> (3D buttons) in React 19. Production is not affected.
createRoot(root).render(<App />);

// Debug/E2E access to the store in development only.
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
