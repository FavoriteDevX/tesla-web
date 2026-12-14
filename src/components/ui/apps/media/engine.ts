// Motor de música generativa (WebAudio): estações com progressões, baixo, pad, arpejo e
// bateria sintetizados em tempo real — funciona offline, sem arquivos de áudio.
// Agendador com antecipação (lookahead) para tempo estável.

import { createRng, type Rng } from '@/sim/random';

export interface Station {
  name: string;
  genre: string;
  bpm: number;
  /** Nota MIDI da tônica. */
  root: number;
  scale: number[];
  /** Graus da escala para cada compasso (4 compassos). */
  progression: number[];
  colors: [string, string];
  drums: boolean;
  arpWave: OscillatorType;
}

export const STATIONS: Station[] = [
  { name: 'Rodovia Noturna', genre: 'Synthwave', bpm: 98, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], progression: [0, 5, 3, 4], colors: ['#ff3cac', '#2b86c5'], drums: true, arpWave: 'sawtooth' },
  { name: 'Garoa', genre: 'Lo-fi', bpm: 76, root: 50, scale: [0, 2, 4, 5, 7, 9, 11], progression: [1, 4, 0, 5], colors: ['#f6d365', '#7f6b52'], drums: true, arpWave: 'triangle' },
  { name: 'Horizonte', genre: 'Ambiente', bpm: 62, root: 48, scale: [0, 2, 4, 7, 9], progression: [0, 3, 4, 2], colors: ['#43e97b', '#38f9d7'], drums: false, arpWave: 'sine' },
  { name: 'Pista Livre', genre: 'Eletrônica', bpm: 122, root: 41, scale: [0, 2, 3, 5, 7, 8, 10], progression: [0, 0, 5, 6], colors: ['#8e2de2', '#4a00e0'], drums: true, arpWave: 'square' },
];

export const TRACK_TITLES = [
  ['Faixa da Esquerda', 'Neon no Retrovisor', 'Pedágio 2049', 'Regen Total'],
  ['Para-brisa', 'Café na Parada', 'Limpador Intermitente', 'Asfalto Molhado'],
  ['Serra ao Amanhecer', 'Campo Aberto', 'Céu de Vidro', 'Silêncio Elétrico'],
  ['Zero a Cem', 'Torque Instantâneo', 'Ultrapassagem', 'Linha de Chegada'],
];

export const TRACK_LENGTH_S = 150;

const midiToHz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class MusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  private station: Station = STATIONS[0];
  private rng: Rng = createRng(1);
  private arpPattern: number[] = [];
  private startedAt = 0;
  private volume = 0.5;
  playing = false;

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      this.comp = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.comp.connect(this.master).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.ctx;
  }

  setVolume(level0to11: number, muted: boolean): void {
    this.volume = muted ? 0 : Math.pow(level0to11 / 11, 2) * 0.55;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  play(stationIndex: number, trackIndex: number): void {
    const ctx = this.ensure();
    void ctx.resume();
    this.station = STATIONS[stationIndex % STATIONS.length];
    this.rng = createRng(stationIndex * 101 + trackIndex * 7919 + 1);
    this.arpPattern = Array.from({ length: 16 }, () => Math.floor(this.rng() * 5));
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.08;
    this.startedAt = ctx.currentTime;
    this.playing = true;
    if (this.timer === null) this.timer = window.setInterval(() => this.schedule(), 25);
  }

  pause(): void {
    this.playing = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.suspend();
  }

  /** Segundos decorridos na faixa atual. */
  position(): number {
    return this.ctx && this.playing ? this.ctx.currentTime - this.startedAt : 0;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;
    const sixteenth = 60 / this.station.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime, sixteenth);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  private chordNotes(bar: number): number[] {
    const st = this.station;
    const degree = st.progression[bar % st.progression.length];
    const pick = (d: number) => {
      const len = st.scale.length;
      const octave = Math.floor(d / len);
      return st.root + 12 + st.scale[((d % len) + len) % len] + octave * 12;
    };
    return [pick(degree), pick(degree + 2), pick(degree + 4), pick(degree + 6)];
  }

  private playStep(step: number, t: number, sixteenth: number): void {
    const st = this.station;
    const bar = Math.floor(step / 16);
    const inBar = step % 16;
    const chord = this.chordNotes(bar);
    if (inBar === 0) this.pad(chord, t, sixteenth * 16);
    if (inBar % 4 === 0 || (st.bpm > 110 && inBar % 2 === 0)) this.bass(chord[0] - 24, t, sixteenth * (st.bpm > 110 ? 2 : 3.5));
    if (st.genre !== 'Ambiente' || inBar % 2 === 0) {
      const idx = this.arpPattern[inBar];
      if (idx < 4 && (inBar % 2 === 0 || this.rng() > 0.45)) this.pluck(chord[idx] + 12, t, sixteenth * 1.6, st.arpWave);
    }
    if (st.drums) {
      if (inBar % 4 === 0) this.kick(t);
      if (inBar % 8 === 4) this.snare(t);
      if (inBar % 2 === 0 || st.bpm > 110) this.hat(t, inBar % 4 === 2 ? 0.07 : 0.035);
    }
  }

  private envGain(t: number, attack: number, peak: number, decay: number): GainNode {
    const ctx = this.ctx as AudioContext;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.comp as DynamicsCompressorNode);
    return g;
  }

  private pad(notes: number[], t: number, dur: number): void {
    const ctx = this.ctx as AudioContext;
    const g = this.envGain(t, dur * 0.25, 0.05, dur * 0.85);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    filter.connect(g);
    for (const n of notes) {
      for (const detune of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midiToHz(n);
        o.detune.value = detune;
        o.connect(filter);
        o.start(t);
        o.stop(t + dur * 1.15);
      }
    }
  }

  private bass(note: number, t: number, dur: number): void {
    const ctx = this.ctx as AudioContext;
    const g = this.envGain(t, 0.01, 0.22, dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(180, t + dur);
    f.connect(g);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = midiToHz(note);
    o.connect(f);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private pluck(note: number, t: number, dur: number, wave: OscillatorType): void {
    const ctx = this.ctx as AudioContext;
    const g = this.envGain(t, 0.005, wave === 'square' ? 0.035 : 0.06, dur);
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.value = midiToHz(note);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(t: number): void {
    const ctx = this.ctx as AudioContext;
    const g = this.envGain(t, 0.003, 0.5, 0.28);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.32);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, peak: number, decay: number): void {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.envGain(t, 0.002, peak, decay);
    src.connect(f).connect(g);
    src.start(t, this.rng() * 0.5);
    src.stop(t + decay + 0.05);
  }

  private snare(t: number): void {
    this.noiseHit(t, 'bandpass', 1800, 0.16, 0.18);
  }

  private hat(t: number, peak: number): void {
    this.noiseHit(t, 'highpass', 7000, peak, 0.05);
  }
}

export const musicEngine = new MusicEngine();

/** Capa gerada (degradê + formas) como data URL — sem imagens externas. */
export function coverArt(stationIndex: number, trackIndex: number, size = 240): string {
  const st = STATIONS[stationIndex % STATIONS.length];
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, st.colors[0]);
  g.addColorStop(1, st.colors[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const rng = createRng(stationIndex * 31 + trackIndex * 17 + 3);
  for (let i = 0; i < 7; i++) {
    ctx.globalAlpha = 0.12 + rng() * 0.25;
    ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#000000';
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 10 + rng() * size * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c.toDataURL('image/png');
}
