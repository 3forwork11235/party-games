import type { Rnd } from './brain.js';
import { HOLES } from './config.js';
import { scorePlayer } from './scoring.js';
import { holeAt, type Sim } from './sim.js';

export interface Seat {
  penguin: number;
  fish: Set<number>;
  balls: number;
  lastThrowAt: number;
  caughtBy: string | null;
  catches: number;
}

export type ThrowResult = { kind: 'miss'; id: number } | { kind: 'catch'; id: number; who: string };

/** Правила одного раунда: кто каким пингвином играет, рыбы, снежки, поимки. */
export class Round {
  readonly seats = new Map<string, Seat>();
  private readonly owners = new Map<number, string>();

  constructor(
    private readonly sim: Sim,
    playerIds: readonly string[],
    rnd: Rnd,
  ) {
    const free = sim.penguins.map((_, i) => i);
    for (const id of playerIds) {
      const i = Math.min(free.length - 1, Math.floor(rnd() * free.length));
      const [penguin] = free.splice(i, 1);
      if (penguin === undefined) break;
      this.owners.set(penguin, id);
      this.seats.set(id, {
        penguin,
        fish: new Set(),
        balls: sim.tuning.balls,
        lastThrowAt: Number.NEGATIVE_INFINITY,
        caughtBy: null,
        catches: 0,
      });
    }
  }

  ownerOf(penguin: number): string | undefined {
    return this.owners.get(penguin);
  }

  /** Бросок снежка; null — бросок не принят (снежок не потрачен). */
  throwAt(by: string, target: number): ThrowResult | null {
    const seat = this.seats.get(by);
    const bird = this.sim.penguins[target];
    if (!seat || !bird || bird.down || target === seat.penguin || seat.balls <= 0) return null;
    const { time, tuning } = this.sim;
    if (time < tuning.warmupMs || time - seat.lastThrowAt < tuning.throwGapMs) return null;
    seat.balls--;
    seat.lastThrowAt = time;
    this.sim.knockDown(target);
    const who = this.owners.get(target);
    const victim = who === undefined ? undefined : this.seats.get(who);
    if (who === undefined || !victim) return { kind: 'miss', id: target };
    victim.caughtBy = by;
    seat.catches++;
    return { kind: 'catch', id: target, who };
  }

  /** Выдаёт рыбу тем, кто достоял в лунке; eligible — кому вообще можно. */
  collectFish(eligible: (playerId: string) => boolean): { playerId: string; hole: number }[] {
    const got: { playerId: string; hole: number }[] = [];
    for (const [playerId, seat] of this.seats) {
      if (seat.caughtBy !== null || !eligible(playerId)) continue;
      if (this.sim.stillMs(seat.penguin) < this.sim.tuning.fishMs) continue;
      const bird = this.sim.penguins[seat.penguin];
      const hole = bird ? holeAt(bird) : -1;
      if (hole < 0 || seat.fish.has(hole)) continue;
      seat.fish.add(hole);
      got.push({ playerId, hole });
    }
    return got;
  }

  /** Конец по условиям: все 4 рыбы у кого-то или остался не больше одного непойманного. */
  isOver(connected: readonly string[]): boolean {
    for (const s of this.seats.values()) if (s.fish.size >= HOLES.length) return true;
    return connected.filter((id) => this.seats.get(id)?.caughtBy === null).length <= 1;
  }

  scores(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [id, s] of this.seats) {
      out[id] = scorePlayer({ fish: s.fish.size, catches: s.catches, caught: s.caughtBy !== null });
    }
    return out;
  }
}
