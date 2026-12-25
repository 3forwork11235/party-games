import type { FrameMessage } from '../shared/messages.js';

/** Задержка показа: всегда есть два кадра, между которыми можно интерполировать. */
export const DELAY_MS = 130;
const KEEP = 12;

export interface Pos {
  x: number;
  y: number;
}

/**
 * Буфер кадров. Смещение часов оценивается по самим кадрам (минимальная задержка доставки),
 * поэтому джиттер сети не дёргает картинку.
 */
export class FrameBuffer {
  private frames: FrameMessage[] = [];
  private offset = Number.POSITIVE_INFINITY;

  push(frame: FrameMessage, localNow: number): void {
    const last = this.frames.at(-1);
    if (last && frame.t <= last.t) {
      if (last.t - frame.t < 1000) return;
      this.frames = [];
      this.offset = Number.POSITIVE_INFINITY;
    }
    // Медленный дрейф вверх, чтобы пережить ухудшение связи.
    this.offset = Math.min(this.offset + 2, localNow - frame.t);
    this.frames.push(frame);
    if (this.frames.length > KEEP) this.frames.shift();
  }

  get empty(): boolean {
    return this.frames.length === 0;
  }

  /** Позиции по id пингвина на момент localNow (с задержкой). */
  sample(localNow: number): Pos[] {
    const t = localNow - this.offset - DELAY_MS;
    let prev = this.frames[0];
    let next = prev;
    for (const f of this.frames) {
      next = f;
      if (f.t >= t) break;
      prev = f;
    }
    if (!prev || !next) return [];
    const span = next.t - prev.t;
    const k = span > 0 ? Math.min(1, Math.max(0, (t - prev.t) / span)) : 1;
    const out: Pos[] = [];
    for (const [id, x, y] of next.p) {
      const a = prev.p[id];
      out[id] = a ? { x: a[1] + (x - a[1]) * k, y: a[2] + (y - a[2]) * k } : { x, y };
    }
    return out;
  }
}
