/** Штрихи рисунка: проверка, лимиты, отмена. Общее для сервера и клиента. */

export const BOARD = 1000;
export const COLOR_COUNT = 12;
export const ERASER = 11;
export const WIDTH_COUNT = 4;
/** Чисел в одном сообщении штриха (= 120 точек, заведомо меньше 4 КБ). */
export const CHUNK_MAX = 240;
export const MAX_CHUNKS = 600;
export const MAX_NUMBERS = 24000;

/** Кусок линии; `join` — продолжение предыдущего куска. */
export interface Stroke {
  c: number;
  w: number;
  p: number[];
  join?: boolean;
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

export function parseStroke(raw: unknown): Stroke | null {
  if (!raw || typeof raw !== 'object') return null;
  const { c, w, p, join } = raw as Record<string, unknown>;
  if (!isInt(c, 0, COLOR_COUNT - 1) || !isInt(w, 0, WIDTH_COUNT - 1)) return null;
  if (!Array.isArray(p) || p.length < 2 || p.length > CHUNK_MAX || p.length % 2 !== 0) return null;
  if (!p.every((n) => isInt(n, 0, BOARD))) return null;
  return { c, w, p: [...(p as number[])], join: join === true };
}

export class Drawing {
  private list: Stroke[] = [];
  private numbers = 0;

  get chunks(): readonly Stroke[] {
    return this.list;
  }

  get empty(): boolean {
    return this.list.length === 0;
  }

  /** false — превышен лимит, кусок отброшен. */
  add(s: Stroke): boolean {
    if (this.list.length >= MAX_CHUNKS || this.numbers + s.p.length > MAX_NUMBERS) return false;
    this.list.push({ ...s, join: s.join === true && this.list.length > 0 });
    this.numbers += s.p.length;
    return true;
  }

  /** Убирает последнюю линию целиком (со всеми join). */
  undo(): void {
    let s = this.list.pop();
    while (s) {
      this.numbers -= s.p.length;
      if (!s.join) return;
      s = this.list.pop();
    }
  }

  clear(): void {
    this.list = [];
    this.numbers = 0;
  }
}

/** Склеивает куски в цельные линии. */
export function toLines(chunks: readonly Stroke[]): Stroke[] {
  const out: Stroke[] = [];
  for (const s of chunks) {
    const last = out[out.length - 1];
    if (s.join && last) last.p.push(...s.p);
    else out.push({ c: s.c, w: s.w, p: [...s.p] });
  }
  return out;
}

/** Режет длинную линию на куски по CHUNK_MAX чисел. */
export function chunkLine(c: number, w: number, p: readonly number[]): Stroke[] {
  const out: Stroke[] = [];
  for (let i = 0; i < p.length; i += CHUNK_MAX) {
    out.push({ c, w, p: p.slice(i, i + CHUNK_MAX), join: i > 0 });
  }
  return out;
}
