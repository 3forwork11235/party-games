/** Текущая линия под пальцем: прореживание точек и нарезка на куски. */
import { BOARD, CHUNK_MAX, type Stroke } from '../shared/drawing.js';

export const MIN_STEP = 4;

const clamp = (v: number): number => Math.max(0, Math.min(BOARD, Math.round(v)));

export class Pen {
  /** Все точки текущей линии (для отрисовки). */
  points: number[] = [];
  private sent = 0;

  constructor(
    public c = 0,
    public w = 1,
  ) {}

  get active(): boolean {
    return this.points.length > 0;
  }

  /** Сколько чисел ещё не отдано куском. */
  get pending(): number {
    return this.points.length - this.sent;
  }

  begin(x: number, y: number): void {
    this.points = [clamp(x), clamp(y)];
    this.sent = 0;
  }

  /** false — точка слишком близко к предыдущей. */
  move(x: number, y: number): boolean {
    const n = this.points.length;
    if (n === 0) return false;
    const nx = clamp(x);
    const ny = clamp(y);
    const dx = nx - (this.points[n - 2] as number);
    const dy = ny - (this.points[n - 1] as number);
    if (dx * dx + dy * dy < MIN_STEP * MIN_STEP) return false;
    this.points.push(nx, ny);
    return true;
  }

  /** Следующий кусок (≤ CHUNK_MAX чисел) или null. */
  cut(): Stroke | null {
    if (this.pending === 0) return null;
    const p = this.points.slice(this.sent, this.sent + CHUNK_MAX);
    const chunk = { c: this.c, w: this.w, p, join: this.sent > 0 };
    this.sent += p.length;
    return chunk;
  }

  /** Отдаёт остаток линии и заканчивает её. */
  end(): Stroke[] {
    const out: Stroke[] = [];
    for (let s = this.cut(); s; s = this.cut()) out.push(s);
    this.points = [];
    this.sent = 0;
    return out;
  }
}
