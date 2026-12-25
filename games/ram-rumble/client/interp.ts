import type { BallTuple, Frame, ItemTuple } from '../shared/messages.js';

/** Рисуем с этим отставанием от сервера, чтобы всегда было между чем интерполировать. */
export const RENDER_DELAY_MS = 100;
const KEEP = 40;

export interface RamView {
  idx: number;
  x: number;
  y: number;
  ang: number;
  charge: number;
  flags: number;
  /** Скорость, м/с (для анимации ног и пыли). */
  vx: number;
  vy: number;
}

export interface WorldView {
  r: number;
  w: [number, number];
  rams: RamView[];
  items: ItemTuple[];
  balls: BallTuple[];
  /** Серверное время этого вида. */
  t: number;
}

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export function lerpAngle(a: number, b: number, k: number): number {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
}

export function blend(a: Frame, b: Frame, t: number): WorldView {
  const span = b.t - a.t;
  const k = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 1;
  const prev = new Map(a.p.map((p) => [p[0], p]));
  const rams = b.p.map((q): RamView => {
    const p = prev.get(q[0]) ?? q;
    return {
      idx: q[0],
      x: lerp(p[1], q[1], k),
      y: lerp(p[2], q[2], k),
      ang: lerpAngle(p[3], q[3], k),
      charge: lerp(p[4], q[4], k),
      flags: q[5],
      vx: span > 0 ? ((q[1] - p[1]) * 1000) / span : 0,
      vy: span > 0 ? ((q[2] - p[2]) * 1000) / span : 0,
    };
  });
  return { r: lerp(a.r, b.r, k), w: b.w, rams, items: b.i, balls: b.s, t };
}

/** Буфер кадров и оценка часов сервера по самым быстрым из них. */
export class FrameBuffer {
  private frames: Frame[] = [];
  private offset: number | null = null;

  push(frame: Frame, localNow: number): void {
    const last = this.frames[this.frames.length - 1];
    if (last && frame.t < last.t) return;
    const d = frame.t - localNow;
    if (this.offset === null || d > this.offset || this.offset - d > 1000) this.offset = d;
    else this.offset += (d - this.offset) * 0.02;
    this.frames.push(frame);
    if (this.frames.length > KEEP) this.frames.shift();
  }

  sample(localNow: number): WorldView | null {
    const first = this.frames[0];
    if (!first || this.offset === null) return null;
    const t = localNow + this.offset - RENDER_DELAY_MS;
    while (this.frames.length > 2 && (this.frames[1] as Frame).t <= t) this.frames.shift();
    const a = this.frames[0] as Frame;
    return blend(a, this.frames[1] ?? a, t);
  }
}
