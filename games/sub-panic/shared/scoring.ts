import { RULES } from './config.js';
import type { Outcome } from './types.js';

/** +1 хозяину пульта и +1 автору чужой команды; своя на своём пульте — +1 всего. */
export function creditOrder(points: Map<string, number>, commander: string, owner: string): void {
  points.set(owner, (points.get(owner) ?? 0) + 1);
  if (commander !== owner) points.set(commander, (points.get(commander) ?? 0) + 1);
}

/** Очки погружения: заслуги плюс бонус всем за успех. */
export function divePoints(
  points: ReadonlyMap<string, number>,
  outcome: Outcome,
  playerIds: readonly string[],
): Record<string, number> {
  const out: Record<string, number> = {};
  const bonus = outcome === 'win' ? RULES.winBonus : 0;
  for (const id of playerIds) out[id] = (points.get(id) ?? 0) + bonus;
  return out;
}

/** Исход по состоянию на конец погружения (таймер). */
export function outcomeOf(progress: number, hull: number): Exclude<Outcome, ''> {
  if (hull <= 0) return 'sunk';
  return progress >= RULES.surviveProgress ? 'win' : 'late';
}
