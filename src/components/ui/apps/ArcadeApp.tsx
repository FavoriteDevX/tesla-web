// App Arcade: "Desvio", jogo original de reflexo em canvas 2D — troque de faixa para
// desviar de cones e veículos lentos. Disponível só com o carro em P.

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useCarStore } from '@/store/carStore';
import { useUiStore } from '@/store/uiStore';
import { AppWindow } from './AppWindow';

const LANES = 3;

interface Obstacle {
  lane: number;
  y: number;
  kind: 'cone' | 'car';
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, lanePos: number, obstacles: Obstacle[], scroll: number) {
  ctx.fillStyle = '#1e1f23';
  ctx.fillRect(0, 0, w, h);
  const laneW = w / LANES;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([28, 36]);
  ctx.lineDashOffset = -scroll;
  for (let i = 1; i < LANES; i++) {
    ctx.beginPath();
    ctx.moveTo(i * laneW, 0);
    ctx.lineTo(i * laneW, h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const o of obstacles) {
    const cx = (o.lane + 0.5) * laneW;
    if (o.kind === 'cone') {
      ctx.fillStyle = '#ff6a13';
      ctx.beginPath();
      ctx.moveTo(cx, o.y - 26);
      ctx.lineTo(cx + 17, o.y + 18);
      ctx.lineTo(cx - 17, o.y + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 9, o.y - 2, 18, 6);
    } else {
      ctx.fillStyle = '#c9ccd1';
      ctx.beginPath();
      ctx.roundRect(cx - 24, o.y - 42, 48, 84, 12);
      ctx.fill();
      ctx.fillStyle = '#5a5e66';
      ctx.fillRect(cx - 18, o.y - 22, 36, 18);
      ctx.fillStyle = '#ff2a2a';
      ctx.fillRect(cx - 20, o.y + 34, 12, 5);
      ctx.fillRect(cx + 8, o.y + 34, 12, 5);
    }
  }
  const px = (lanePos + 0.5) * laneW;
  const py = h - 70;
  ctx.fillStyle = '#3e6ae1';
  ctx.beginPath();
  ctx.roundRect(px - 24, py - 42, 48, 84, 14);
  ctx.fill();
  ctx.fillStyle = '#0b0c0e';
  ctx.beginPath();
  ctx.roundRect(px - 18, py - 24, 36, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#e8efff';
  ctx.fillRect(px - 20, py - 42, 12, 4);
  ctx.fillRect(px + 8, py - 42, 12, 4);
}

export function ArcadeApp() {
  const parked = useCarStore((s) => s.drive.gear === 'P');
  const highScore = useUiStore((s) => s.arcadeHighScore);
  const set = useUiStore((s) => s.set);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const targetLane = useRef(1);

  const move = (d: number) => {
    targetLane.current = Math.max(0, Math.min(LANES - 1, targetLane.current + d));
  };

  useEffect(() => {
    if (!running) return;
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const rect = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = rect.width * dpr;
    c.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    let lanePos = targetLane.current;
    let obstacles: Obstacle[] = [];
    let speed = 260;
    let scroll = 0;
    let spawn = 0;
    let points = 0;
    let last = performance.now();
    let raf = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1);
    };
    window.addEventListener('keydown', onKey);
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      speed += dt * 9;
      scroll += speed * dt;
      lanePos += (targetLane.current - lanePos) * Math.min(1, dt * 14);
      spawn -= dt;
      if (spawn <= 0) {
        const lane = Math.floor(Math.random() * LANES);
        obstacles.push({ lane, y: -60, kind: Math.random() < 0.6 ? 'cone' : 'car' });
        spawn = Math.max(0.38, 1.1 - speed / 1400);
      }
      obstacles = obstacles.map((o) => ({ ...o, y: o.y + (o.kind === 'car' ? speed * 0.7 : speed) * dt })).filter((o) => o.y < h + 80);
      points += dt * speed * 0.05;
      const py = h - 70;
      const hit = obstacles.some((o) => Math.abs(o.lane - lanePos) < 0.55 && Math.abs(o.y - py) < (o.kind === 'car' ? 70 : 48));
      draw(ctx, w, h, lanePos, obstacles, scroll);
      setScore(Math.floor(points));
      if (hit) {
        setRunning(false);
        setOver(true);
        if (Math.floor(points) > useUiStore.getState().arcadeHighScore) set({ arcadeHighScore: Math.floor(points) });
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [running, set]);

  // Sair de P interrompe o jogo.
  useEffect(() => {
    if (!parked) setRunning(false);
  }, [parked]);

  return (
    <AppWindow title="Arcade — Desvio">
      <div className="flex h-full gap-5 p-5">
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-2xl bg-[#1e1f23]">
          <canvas ref={canvas} className="h-full w-full" onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            move(e.clientX - r.left < r.width / 2 ? -1 : 1);
          }} />
          {!running && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 text-white">
              {!parked ? (
                <div className="px-6 text-center text-sm">Jogos disponíveis apenas com o veículo em P.</div>
              ) : (
                <>
                  {over && <div className="text-lg font-semibold">Fim de jogo · {score} pontos</div>}
                  <button type="button" onClick={() => { targetLane.current = 1; setScore(0); setOver(false); setRunning(true); }} className="flex h-12 items-center gap-2 rounded-xl bg-ui-accent px-6 font-semibold">
                    <Play size={18} /> {over ? 'Jogar de novo' : 'Jogar'}
                  </button>
                  <div className="text-xs opacity-70">← → ou toque nas metades da pista</div>
                </>
              )}
            </div>
          )}
        </div>
        <div className="flex w-40 flex-col gap-3">
          <div className="rounded-2xl bg-ui-surface-2 p-3">
            <div className="text-xs text-ui-muted">Pontos</div>
            <div className="tabular text-2xl font-semibold">{score}</div>
          </div>
          <div className="rounded-2xl bg-ui-surface-2 p-3">
            <div className="text-xs text-ui-muted">Recorde</div>
            <div className="tabular text-2xl font-semibold">{highScore}</div>
          </div>
          <div className="mt-auto flex gap-2">
            <button type="button" aria-label="Faixa à esquerda" onClick={() => move(-1)} className="flex h-14 flex-1 items-center justify-center rounded-xl bg-ui-surface-2">
              <ChevronLeft size={24} />
            </button>
            <button type="button" aria-label="Faixa à direita" onClick={() => move(1)} className="flex h-14 flex-1 items-center justify-center rounded-xl bg-ui-surface-2">
              <ChevronRight size={24} />
            </button>
          </div>
        </div>
      </div>
    </AppWindow>
  );
}
