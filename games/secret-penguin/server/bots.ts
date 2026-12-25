import { between, pickOf, type Rnd } from '../shared/brain.js';
import type { Round } from '../shared/round.js';
import type { Sim } from '../shared/sim.js';

/** Когда и в кого боты кидают снежки (движение ботов — в симуляции). */
export class BotThrower {
  private readonly nextAt = new Map<string, number>();

  constructor(
    private readonly sim: Sim,
    private readonly round: Round,
    botIds: readonly string[],
    private readonly rnd: Rnd,
  ) {
    for (const id of botIds) {
      this.nextAt.set(id, sim.tuning.warmupMs + between(rnd, sim.tuning.botThrowMs));
    }
  }

  /** Броски, которым пора случиться. */
  due(): { botId: string; target: number }[] {
    const out: { botId: string; target: number }[] = [];
    for (const [botId, at] of this.nextAt) {
      if (this.sim.time < at) continue;
      this.nextAt.set(botId, this.sim.time + between(this.rnd, this.sim.tuning.botThrowMs));
      const target = this.aim(botId);
      if (target !== undefined) out.push({ botId, target });
    }
    return out;
  }

  private aim(botId: string): number | undefined {
    const own = this.round.seats.get(botId)?.penguin;
    const standing = this.sim.penguins
      .map((p, id) => (p.down || id === own ? -1 : id))
      .filter((id) => id >= 0);
    if (this.rnd() < this.sim.tuning.botAimPlayer) {
      const players = standing.filter((id) => this.round.ownerOf(id) !== undefined);
      if (players.length > 0) return pickOf(this.rnd, players);
    }
    return pickOf(this.rnd, standing);
  }
}
