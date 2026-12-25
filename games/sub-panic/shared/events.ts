import { RULES, type Tuning } from './config.js';
import { between, octopusGoal, randInt, type Rnd } from './logic.js';

export interface ActiveEvent {
  seq: number;
  type: 'octopus' | 'tilt';
  startedAt: number;
  endsAt: number;
  count: number;
  goal: number;
}

export type StartedEvent = 'octopus' | 'tilt' | 'ink';
const TYPES: readonly StartedEvent[] = ['octopus', 'tilt', 'ink'];

/** Расписание и ход событий погружения (осьминог, крен, чернила). */
export class EventBoard {
  active: ActiveEvent | null = null;
  readonly holding = new Set<string>();
  private nextAt: number;
  private allSince: number | null = null;
  private seq = 0;
  private readonly taps = new Map<string, number[]>();

  constructor(
    start: number,
    private readonly lastStartAt: number,
    private readonly tuning: Tuning,
    private readonly rnd: Rnd,
  ) {
    this.nextAt = start + between(rnd, tuning.eventFirst);
  }

  maybeStart(now: number, connected: number): StartedEvent | null {
    if (this.active || now < this.nextAt || this.nextAt > this.lastStartAt) return null;
    this.nextAt = now + between(this.rnd, this.tuning.eventGap);
    const type = TYPES[randInt(this.rnd, TYPES.length)] as StartedEvent;
    if (type === 'ink') return type;
    this.holding.clear();
    this.taps.clear();
    this.allSince = null;
    this.active = {
      seq: ++this.seq,
      type,
      startedAt: now,
      endsAt: now + this.tuning.eventMs,
      count: 0,
      goal: type === 'octopus' ? octopusGoal(connected) : connected,
    };
    return type;
  }

  /** Тап по осьминогу с лимитом на игрока. */
  tap(id: string, now: number): boolean {
    if (this.active?.type !== 'octopus') return false;
    const recent = (this.taps.get(id) ?? []).filter((t) => now - t < 1000);
    this.taps.set(id, recent);
    if (recent.length >= RULES.tapsPerSec) return false;
    recent.push(now);
    this.active.count++;
    return true;
  }

  hold(id: string, on: boolean): void {
    if (this.active?.type !== 'tilt') return;
    if (on) this.holding.add(id);
    else this.holding.delete(id);
  }

  /** Успех/провал активного события; null — ещё идёт. */
  evaluate(now: number, connected: ReadonlySet<string>): boolean | null {
    const ev = this.active;
    if (!ev) return null;
    let ok: boolean;
    if (ev.type === 'octopus') ok = ev.count >= ev.goal;
    else {
      for (const id of this.holding) if (!connected.has(id)) this.holding.delete(id);
      ev.goal = connected.size;
      ev.count = this.holding.size;
      if (connected.size > 0 && ev.count >= connected.size) this.allSince ??= now;
      else this.allSince = null;
      ok = this.allSince !== null && now - this.allSince >= this.tuning.tiltHoldMs;
    }
    if (!ok && now < ev.endsAt) return null;
    this.active = null;
    this.holding.clear();
    return ok;
  }
}
