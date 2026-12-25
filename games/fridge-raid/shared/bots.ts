import { BOT_DELAY_MS, type Action } from './config.js';

/** Характер бота на партию: 0.6 — трус, 1.6 — отчаянный. */
export function botNerve(rnd: () => number): number {
  return 0.6 + rnd();
}

export const GRAB_CHANCE = 0.2;
/** Пока опасность мала, никто не уходит — хватать некого. */
export const GRAB_MIN_DANGER = 0.2;
export const CAKE_LEAVE_CHANCE = 0.35;

export interface BotView {
  bag: number;
  inside: number;
  danger: number;
  /** Ожидаемая доля от следующей вкусняшки. */
  share: number;
  cake: boolean;
  grabUsed: boolean;
  nerve: number;
}

export function botDecide(v: BotView, rnd: () => number): Action {
  const worthGrab = !v.grabUsed && v.bag < 6 && v.inside >= 3 && v.danger >= GRAB_MIN_DANGER;
  if (worthGrab && rnd() < GRAB_CHANCE) return 'grab';
  if (v.cake && rnd() < CAKE_LEAVE_CHANCE) return 'leave';
  return v.danger * v.bag > (1 - v.danger) * v.share * v.nerve ? 'leave' : 'stay';
}

/** Задержка решения бота, мс. */
export function botDelay(
  rnd: () => number,
  range: readonly [number, number] = BOT_DELAY_MS,
): number {
  return Math.round(range[0] + rnd() * (range[1] - range[0]));
}
