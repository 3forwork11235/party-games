import {
  HOLE_RADIUS,
  HOLES,
  MAX_POS,
  MIN_POS,
  type Point,
  type Range,
  type Tuning,
} from './config.js';

export type Rnd = () => number;

export const between = (rnd: Rnd, [a, b]: Range): number => a + rnd() * (b - a);
export const clampPos = (v: number): number => Math.min(MAX_POS, Math.max(MIN_POS, v));
export const pickOf = <T>(rnd: Rnd, list: readonly T[]): T | undefined =>
  list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];

export interface Trip {
  x: number;
  y: number;
  /** Сколько стоять после прихода, мс. */
  pauseMs: number;
}

/** Случайная точка на расстоянии из dist от from, по возможности внутри поля. */
function around(rnd: Rnd, from: Point, dist: Range): Point {
  let p = from;
  for (let i = 0; i < 8; i++) {
    const a = rnd() * Math.PI * 2;
    const d = between(rnd, dist);
    p = { x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d };
    if (p.x === clampPos(p.x) && p.y === clampPos(p.y)) return p;
  }
  return { x: clampPos(p.x), y: clampPos(p.y) };
}

function nearPoint(rnd: Rnd, center: Point, radius: number): Point {
  const a = rnd() * Math.PI * 2;
  const d = Math.sqrt(rnd()) * radius;
  return { x: clampPos(center.x + Math.cos(a) * d), y: clampPos(center.y + Math.sin(a) * d) };
}

/** Поход болванчика: 55% — куда-то, 30% — к лунке, 15% — короткий шажок. */
export function dummyTrip(rnd: Rnd, from: Point, t: Tuning): Trip {
  const roll = rnd();
  if (roll < 0.55) return { ...around(rnd, from, [1.5, 6]), pauseMs: between(rnd, t.pauseMs) };
  if (roll < 0.85) {
    const hole = pickOf(rnd, HOLES) as Point;
    return { ...nearPoint(rnd, hole, HOLE_RADIUS * 1.3), pauseMs: between(rnd, t.holePauseMs) };
  }
  return { ...around(rnd, from, [0.2, 0.8]), pauseMs: between(rnd, t.pauseMs) };
}

/** Поход бота: часто к лунке, где ещё нет его рыбы. */
export function botTrip(rnd: Rnd, from: Point, have: ReadonlySet<number>, t: Tuning): Trip {
  const missing = HOLES.filter((_, i) => !have.has(i));
  if (missing.length > 0 && rnd() < t.botHoleChance) {
    const hole = pickOf(rnd, missing) as Point;
    return { ...nearPoint(rnd, hole, HOLE_RADIUS * 0.75), pauseMs: between(rnd, t.botHolePauseMs) };
  }
  return dummyTrip(rnd, from, t);
}
