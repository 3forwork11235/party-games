import { RULES } from '../shared/config.js';
import type { ActiveOrder, Dive } from '../shared/dive.js';
import { between, type Rnd } from '../shared/logic.js';

export interface BotTiming {
  act: readonly [number, number];
  missChance: number;
  missMs: number;
  repeatMs: number;
  tapDelay: readonly [number, number];
  tapMs: number;
  hold: readonly [number, number];
}

export const BOT_TIMING: BotTiming = {
  act: [2500, 6000],
  missChance: 0.08,
  missMs: 4000,
  repeatMs: 5000,
  tapDelay: [1000, 2000],
  tapMs: 340,
  hold: [500, 2000],
};

export type BotAction =
  | { type: 'act'; id: string; deviceId: string; value: number }
  | { type: 'shout'; id: string }
  | { type: 'tap'; id: string }
  | { type: 'hold'; id: string };

/** Мозг всех ботов погружения: по текущему состоянию решает, что сделать сейчас. */
export class BotBrain {
  private readonly acts = new Map<string, number>();
  /** orderId → время следующего крика (Infinity — больше не кричать). */
  private readonly shouts = new Map<string, number>();
  private readonly eventAt = new Map<string, number>();
  private eventSeq = 0;

  constructor(
    private readonly rnd: Rnd,
    private readonly timing: BotTiming = BOT_TIMING,
  ) {}

  step(now: number, dive: Dive, bots: readonly string[]): BotAction[] {
    const isBot = new Set(bots);
    const out: BotAction[] = [];
    for (const order of dive.allOrders()) {
      if (isBot.has(order.from)) this.shout(order, now, out);
      if (isBot.has(order.owner)) this.perform(order, now, dive, out);
    }
    this.react(now, dive, bots, out);
    return out;
  }

  private shout(order: ActiveOrder, now: number, out: BotAction[]): void {
    const at = this.shouts.get(order.id);
    if (at !== undefined && now < at) return;
    this.shouts.set(order.id, at === undefined ? now + this.timing.repeatMs : Infinity);
    out.push({ type: 'shout', id: order.from });
  }

  private perform(order: ActiveOrder, now: number, dive: Dive, out: BotAction[]): void {
    let at = this.acts.get(order.id);
    if (at === undefined) {
      const miss = this.rnd() < this.timing.missChance ? this.timing.missMs : 0;
      at = now + between(this.rnd, this.timing.act) + miss;
      this.acts.set(order.id, at);
    }
    if (now < at || dive.events.active) return;
    this.acts.delete(order.id);
    const device = dive.panel(order.owner).find((d) => d.id === order.deviceId);
    if (!device) return;
    const turns = device.kind === 'crank' ? RULES.crankTaps - device.value : 1;
    const value = device.kind === 'toggle' || device.kind === 'slider' ? order.value : 1;
    for (let i = 0; i < turns; i++) {
      out.push({ type: 'act', id: order.owner, deviceId: device.id, value });
    }
  }

  private react(now: number, dive: Dive, bots: readonly string[], out: BotAction[]): void {
    const ev = dive.events.active;
    if (!ev) return;
    if (ev.seq !== this.eventSeq) {
      this.eventSeq = ev.seq;
      this.eventAt.clear();
      const range = ev.type === 'octopus' ? this.timing.tapDelay : this.timing.hold;
      for (const id of bots) this.eventAt.set(id, now + between(this.rnd, range));
    }
    for (const id of bots) {
      const at = this.eventAt.get(id);
      if (at === undefined || now < at) continue;
      if (ev.type === 'octopus') {
        out.push({ type: 'tap', id });
        this.eventAt.set(id, at + this.timing.tapMs);
      } else {
        out.push({ type: 'hold', id });
        this.eventAt.delete(id);
      }
    }
  }
}
