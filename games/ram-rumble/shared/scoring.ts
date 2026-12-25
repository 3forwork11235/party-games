import { POINTS } from './config.js';

export interface RoundResult {
  /** Все участники раунда. */
  order: readonly string[];
  /** Упавшие → номер тика падения. */
  fallTicks: ReadonlyMap<string, number>;
  knocks: ReadonlyMap<string, number>;
}

/**
 * +1 за каждого, кто упал раньше; +2 единственному последнему (по таймеру или при ничьей — +1
 * каждому из последних); +1 за каждого столкнутого.
 */
export function scoreRound({ order, fallTicks, knocks }: RoundResult): Record<string, number> {
  const tickOf = (id: string): number => fallTicks.get(id) ?? Infinity;
  const lastTick = Math.max(...order.map(tickOf));
  const last = order.filter((id) => tickOf(id) === lastTick);
  const points: Record<string, number> = {};
  for (const id of order) {
    let p = order.filter((o) => tickOf(o) < tickOf(id)).length * POINTS.perOutlived;
    if (last.includes(id)) p += last.length === 1 ? POINTS.lastAlive : POINTS.survivor;
    points[id] = p + (knocks.get(id) ?? 0) * POINTS.knock;
  }
  return points;
}
