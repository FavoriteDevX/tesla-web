// Browser app: address bar, start page with shortcuts and a sandboxed iframe.
// Sites that forbid embedding (X-Frame-Options/CSP) can be opened outside the app.

import { useState, type FormEvent } from 'react';
import { ArrowLeft, ExternalLink, House, RotateCw } from 'lucide-react';
import { AppWindow } from './AppWindow';

const SHORTCUTS: [string, string][] = [
  ['Wikipedia', 'https://en.m.wikipedia.org/wiki/Electric_vehicle'],
  ['OpenStreetMap', 'https://www.openstreetmap.org/export/embed.html?bbox=-47.2,-23.0,-46.9,-22.8&layer=mapnik'],
  ['MDN', 'https://developer.mozilla.org/en-US/'],
  ['Weather (wttr.in)', 'https://wttr.in/'],
];

function normalize(input: string): string {
  const t = input.trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(t)) return `https://${t}`;
  return `https://duckduckgo.com/html/?q=${encodeURIComponent(t)}`;
}

export function BrowserApp() {
  const [history, setHistory] = useState<string[]>([]);
  const [address, setAddress] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const current = history[history.length - 1] ?? null;
  const go = (url: string) => {
    if (!url) return;
    setHistory((h) => [...h, url]);
    setAddress(url);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(normalize(address));
  };
  const btn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-ui-surface-2 disabled:opacity-30';
  return (
    <AppWindow title="Browser" size="lg">
      <div className="flex h-full flex-col">
        <form onSubmit={submit} className="flex items-center gap-1 border-b border-ui-border px-3 py-2">
          <button type="button" aria-label="Back" className={btn} disabled={history.length < 2} onClick={() => setHistory((h) => { const n = h.slice(0, -1); setAddress(n[n.length - 1] ?? ''); return n; })}>
            <ArrowLeft size={18} />
          </button>
          <button type="button" aria-label="Reload" className={btn} disabled={!current} onClick={() => setReloadKey((k) => k + 1)}>
            <RotateCw size={18} />
          </button>
          <button type="button" aria-label="Home" className={btn} onClick={() => { setHistory([]); setAddress(''); }}>
            <House size={18} />
          </button>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Search or enter address" aria-label="Address" className="h-11 min-w-0 flex-1 rounded-xl bg-ui-surface-2 px-4 text-sm outline-none" inputMode="url" />
          <a href={current ?? '#'} target="_blank" rel="noreferrer" aria-label="Open outside the app" className={`${btn} ${current ? '' : 'pointer-events-none opacity-30'}`}>
            <ExternalLink size={18} />
          </a>
        </form>
        <div className="relative min-h-0 flex-1">
          {current ? (
            <iframe key={`${current}:${reloadKey}`} src={current} title="Page" className="h-full w-full bg-white" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-6 p-6">
              <div className="text-sm text-ui-muted">Shortcuts</div>
              <div className="grid grid-cols-4 gap-3">
                {SHORTCUTS.map(([label, url]) => (
                  <button key={url} type="button" onClick={() => go(url)} className="flex h-24 w-32 flex-col items-center justify-center gap-2 rounded-2xl bg-ui-surface-2 text-sm hover:bg-ui-surface-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ui-accent text-lg font-semibold text-white">{label[0]}</span>
                    {label}
                  </button>
                ))}
              </div>
              <p className="max-w-md text-center text-xs text-ui-muted">Some sites refuse to be displayed inside other apps. In that case, use the open-outside button.</p>
            </div>
          )}
        </div>
      </div>
    </AppWindow>
  );
}
