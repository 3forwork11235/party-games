import { botSnowTarget, botThink, createBrain, type BotBrain } from '../shared/bots.js';
import type { World } from '../shared/world.js';

export interface BotActions {
  input(id: string, m: Record<string, unknown>): void;
  snowball(id: string, m: Record<string, unknown>): void;
}

interface Bot {
  id: string;
  idx: number;
  brain: BotBrain;
  thinkAt: number;
  throwAt: number;
}

/** Расписание решений ботов; ходы идут через те же обработчики, что у людей. */
export class BotDriver {
  private readonly bots: Bot[];

  constructor(
    ids: readonly { id: string; idx: number }[],
    private readonly thinkMs: readonly [number, number],
    private readonly throwMs: readonly [number, number],
    private readonly rnd: () => number,
  ) {
    this.bots = ids.map((b) => ({ ...b, brain: createBrain(), thinkAt: 0, throwAt: 0 }));
  }

  private delay([min, max]: readonly [number, number]): number {
    return min + this.rnd() * (max - min);
  }

  tick(world: World, now: number, act: BotActions): void {
    for (const bot of this.bots) {
      const ram = world.rams[bot.idx];
      if (!ram) continue;
      if (ram.alive) {
        if (now < bot.thinkAt) continue;
        bot.thinkAt = now + this.delay(this.thinkMs);
        act.input(bot.id, { ...botThink(world, bot.idx, bot.brain, this.rnd) });
      } else if (bot.throwAt === 0) {
        bot.throwAt = now + this.delay(this.throwMs);
      } else if (now >= bot.throwAt && world.t >= ram.snowAt) {
        bot.throwAt = now + this.delay(this.throwMs);
        const target = botSnowTarget(world, this.rnd);
        if (target) act.snowball(bot.id, target);
      }
    }
  }
}
