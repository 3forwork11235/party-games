import { MAX_POS, MIN_POS } from '../shared/config.js';
import type { Pos } from './interp.js';

/** Видимый квадрат мира: поле 12×12 плюс поля под «головы» пингвинов. */
export const VIEW = { x0: -0.6, y0: -1, size: 13.2 } as const;
/** Центр тела над точкой ног, в единицах мира. */
export const BODY_DY = 0.6;
/** Насколько далеко прицел «липнет» к пингвину. */
export const SNAP = 1.3;

/** Точка касания (px внутри холста размером size) → координаты мира. */
export function toWorld(px: number, py: number, size: number): Pos {
  return { x: VIEW.x0 + (px / size) * VIEW.size, y: VIEW.y0 + (py / size) * VIEW.size };
}

export function clampToField(p: Pos): Pos {
  const c = (v: number): number => Math.min(MAX_POS, Math.max(MIN_POS, v));
  return { x: c(p.x), y: c(p.y) };
}

/** Ближайший к касанию пингвин (по центру тела), которого можно сбить. */
export function pickTarget(
  at: Pos,
  birds: readonly Pos[],
  skip: (id: number) => boolean,
  maxDist = SNAP,
): number | null {
  let best: number | null = null;
  let dist = maxDist;
  birds.forEach((b, id) => {
    if (skip(id)) return;
    const d = Math.hypot(at.x - b.x, at.y - (b.y - BODY_DY));
    if (d <= dist) {
      dist = d;
      best = id;
    }
  });
  return best;
}
