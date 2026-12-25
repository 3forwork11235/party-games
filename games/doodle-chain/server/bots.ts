/** Таймеры ходов ботов: снимаются при каждой смене стадии и страницы. */
import { between } from '../shared/logic.js';

type Range = readonly [number, number];
interface Clock {
  setTimeout(fn: () => void, ms: number): { clear(): void };
}

export class BotTimers {
  private list: { clear(): void }[] = [];

  later(clock: Clock, range: Range, fn: () => void): void {
    this.list.push(clock.setTimeout(fn, between(range, Math.random)));
  }

  clear(): void {
    for (const t of this.list) t.clear();
    this.list = [];
  }
}
