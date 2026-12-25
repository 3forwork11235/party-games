/** Синтезированные звуки на Web Audio. Один AudioContext на всё приложение. */
const KEY = 'ram-rumble:muted';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let muted = readMuted();

function readMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export const isMuted = (): boolean => muted;

export function toggleMuted(): boolean {
  muted = !muted;
  try {
    localStorage.setItem(KEY, muted ? '1' : '0');
  } catch {
    /* хранилище недоступно — выбор до перезапуска */
  }
  return muted;
}

/** Создать/разбудить контекст; вызывать из жеста пользователя. */
export function unlockSound(): void {
  const Ctor: typeof AudioContext | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  try {
    ctx ??= new Ctor();
    void ctx.resume();
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
  } catch {
    ctx = null;
  }
}

const ready = (): AudioContext | null => (!muted && ctx?.state === 'running' ? ctx : null);

function envelope(c: AudioContext, vol: number, dur: number, at: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  g.connect(c.destination);
  return g;
}

function tone(
  f0: number,
  f1: number,
  dur: number,
  vol: number,
  type: OscillatorType,
  delay = 0,
): void {
  const c = ready();
  if (!c) return;
  const at = c.currentTime + delay;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  o.connect(envelope(c, vol, dur, at));
  o.start(at);
  o.stop(at + dur + 0.02);
}

function hiss(f0: number, f1: number, dur: number, vol: number): void {
  const c = ready();
  if (!c || !noise) return;
  const at = c.currentTime;
  const s = c.createBufferSource();
  const f = c.createBiquadFilter();
  s.buffer = noise;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(f0, at);
  f.frequency.exponentialRampToValueAtTime(f1, at + dur);
  s.connect(f).connect(envelope(c, vol, dur, at));
  s.start(at);
  s.stop(at + dur);
}

export const sfx = {
  /** Боданье: сила 0..1. */
  hit(power: number): void {
    const v = Math.min(1, Math.max(0.15, power));
    tone(190 + v * 80, 55, 0.14 + v * 0.1, 0.15 + v * 0.4, 'sine');
    hiss(2500, 300, 0.08, 0.05 + v * 0.25);
    if (v > 0.6) tone(700, 320, 0.08, 0.12, 'square');
  },
  dash(): void {
    hiss(400, 3000, 0.18, 0.18);
  },
  throwBall(): void {
    tone(1400, 380, 0.75, 0.08, 'sine');
  },
  splash(): void {
    hiss(4000, 200, 0.6, 0.4);
    tone(320, 60, 0.35, 0.25, 'sine');
  },
  splat(): void {
    hiss(1800, 150, 0.25, 0.4);
  },
  pick(): void {
    tone(520, 540, 0.1, 0.14, 'triangle');
    tone(780, 800, 0.1, 0.14, 'triangle', 0.08);
    tone(1040, 1080, 0.16, 0.14, 'triangle', 0.16);
  },
  /** «Бе-е!»: пила с дрожащим голосом через фильтр. */
  baa(pitch = 1): void {
    const c = ready();
    if (!c) return;
    const at = c.currentTime;
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const depth = c.createGain();
    const f = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(330 * pitch, at);
    o.frequency.linearRampToValueAtTime(260 * pitch, at + 0.55);
    lfo.frequency.value = 11;
    depth.gain.value = 28;
    lfo.connect(depth).connect(o.frequency);
    f.type = 'bandpass';
    f.frequency.value = 900 * pitch;
    f.Q.value = 1.4;
    o.connect(f).connect(envelope(c, 0.28, 0.6, at));
    o.start(at);
    lfo.start(at);
    o.stop(at + 0.62);
    lfo.stop(at + 0.62);
  },
};
