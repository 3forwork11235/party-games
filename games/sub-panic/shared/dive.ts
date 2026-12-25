import { RULES, type Tuning } from './config.js';
import { EventBoard } from './events.js';
import {
  buildPanels,
  hullPenalty,
  inkCount,
  isValidValue,
  orderMs,
  orderValue,
  progressStep,
  randInt,
  shuffle,
  type NamePool,
  type Rnd,
} from './logic.js';
import type { FxMessage } from './messages.js';
import { creditOrder, outcomeOf } from './scoring.js';
import type { Device, Order, Outcome } from './types.js';

export interface ActiveOrder extends Order {
  /** Кому выдана (кричит). */
  from: string;
  /** Чей пульт. */
  owner: string;
  deviceId: string;
}

export interface DiveOptions {
  dive: number;
  players: readonly string[];
  connected: readonly string[];
  /** Боты: им не достаются чернила. */
  bots: (id: string) => boolean;
  pool: NamePool;
  rnd: Rnd;
  now: number;
  durationMs: number;
  tuning: Tuning;
}

/** Одно погружение: пульты, команды, корпус и глубина. Без Colyseus, время — параметром. */
export class Dive {
  hull = 100;
  progress = 0;
  readonly events: EventBoard;
  readonly done = new Map<string, number>();
  readonly voiced = new Map<string, number>();
  readonly points = new Map<string, number>();
  private readonly panels: Map<string, Device[]>;
  private readonly orders = new Map<string, ActiveOrder>();
  private readonly due = new Map<string, number>();
  private readonly lastUseless = new Map<string, number>();
  private connected = new Set<string>();
  private readonly dirty = new Set<string>();
  private fx: FxMessage[] = [];
  private orderSeq = 0;

  constructor(private readonly o: DiveOptions) {
    this.panels = buildPanels(o.players, o.dive, o.pool, o.rnd);
    this.events = new EventBoard(
      o.now,
      o.now + o.durationMs - o.tuning.eventTailMs,
      o.tuning,
      o.rnd,
    );
    this.connected = new Set(o.connected.filter((id) => this.panels.has(id)));
    for (const id of this.panels.keys()) this.dirty.add(id);
    for (const id of this.connected) this.due.set(id, o.now);
    this.issueDue(o.now);
  }

  panel(id: string): readonly Device[] {
    return this.panels.get(id) ?? [];
  }

  order(id: string): ActiveOrder | null {
    return this.orders.get(id) ?? null;
  }

  allOrders(): ActiveOrder[] {
    return [...this.orders.values()];
  }

  takeDirty(): string[] {
    const out = [...this.dirty];
    this.dirty.clear();
    return out;
  }

  takeFx(): FxMessage[] {
    const out = this.fx;
    this.fx = [];
    return out;
  }

  /** Досрочный исход или null. */
  finished(): Exclude<Outcome, ''> | null {
    if (this.hull <= 0) return 'sunk';
    return this.progress >= 100 ? 'win' : null;
  }

  finalOutcome(): Exclude<Outcome, ''> {
    return this.finished() ?? outcomeOf(this.progress, this.hull);
  }

  act(id: string, deviceId: unknown, value: unknown, now: number): void {
    if (this.finished() || !this.connected.has(id)) return;
    const device = this.panels.get(id)?.find((d) => d.id === deviceId);
    if (!device || !isValidValue(device.kind, value)) return;
    const order = this.allOrders().find((x) => x.deviceId === device.id);
    this.dirty.add(id);
    if (device.kind === 'button') {
      if (order) this.complete(order, now);
      else this.useless(id, now);
    } else if (device.kind === 'crank') {
      device.value = (device.value + 1) % RULES.crankTaps;
      if (device.value !== 0) return;
      if (order) this.complete(order, now);
      else this.useless(id, now);
    } else {
      device.value = value;
      if (order && order.value === value) this.complete(order, now);
    }
  }

  tap(id: string, now: number): void {
    if (this.connected.has(id)) this.events.tap(id, now);
  }

  hold(id: string, on: boolean): void {
    if (this.connected.has(id)) this.events.hold(id, on);
  }

  /** Учесть обрывы и возвращения: команды отключившихся и на их пульты снимаются без штрафа. */
  sync(ids: readonly string[], now: number): void {
    const next = new Set(ids.filter((id) => this.panels.has(id)));
    for (const id of this.connected) {
      if (next.has(id)) continue;
      this.due.delete(id);
      this.orders.delete(id);
      for (const order of this.allOrders()) {
        if (order.owner === id) this.drop(order, now);
      }
    }
    for (const id of next) {
      if (this.connected.has(id)) continue;
      this.due.set(id, now + this.o.tuning.nextOrderMs);
      this.dirty.add(id);
    }
    this.connected = next;
  }

  step(now: number): void {
    if (this.finished()) return;
    if (this.events.active) {
      this.resolveEvent(now);
      return;
    }
    const started = this.events.maybeStart(now, this.connected.size);
    if (started === 'ink') this.spillInk();
    else if (started) {
      this.shiftOrders(this.o.tuning.eventMs);
      return;
    }
    for (const order of this.allOrders()) {
      if (order.endsAt > now) continue;
      this.damage(hullPenalty(this.connected.size));
      this.fx.push({ k: 'fail', id: order.from, why: 'expired' });
      this.drop(order, now);
    }
    this.issueDue(now);
  }

  private resolveEvent(now: number): void {
    const ev = this.events.active;
    if (!ev) return;
    const left = Math.max(0, ev.endsAt - now);
    const ok = this.events.evaluate(now, this.connected);
    if (ok === null) return;
    this.shiftOrders(-left);
    if (!ok) this.damage(RULES.eventPenalty);
    this.fx.push({ k: 'event', ok });
  }

  /** Таймеры команд стоят, пока идёт событие. */
  private shiftOrders(ms: number): void {
    for (const order of this.orders.values()) {
      order.endsAt += ms;
      this.dirty.add(order.from);
    }
  }

  private spillInk(): void {
    const humans = [...this.connected].filter((id) => !this.o.bots(id));
    if (humans.length === 0) return;
    const ids = shuffle(humans, this.o.rnd).slice(0, inkCount(humans.length));
    this.fx.push({ k: 'ink', ids });
  }

  private damage(n: number): void {
    this.hull = Math.max(0, this.hull - n);
  }

  private useless(id: string, now: number): void {
    if (now - (this.lastUseless.get(id) ?? -Infinity) < RULES.uselessGapMs) return;
    this.lastUseless.set(id, now);
    this.damage(RULES.uselessPenalty);
    this.fx.push({ k: 'fail', id, why: 'useless' });
  }

  private drop(order: ActiveOrder, now: number): void {
    this.orders.delete(order.from);
    this.due.set(order.from, now + this.o.tuning.nextOrderMs);
    this.dirty.add(order.from);
  }

  private complete(order: ActiveOrder, now: number): void {
    this.drop(order, now);
    this.progress = Math.min(100, this.progress + progressStep(this.connected.size));
    if (this.progress > 100 - 1e-6) this.progress = 100;
    this.done.set(order.owner, (this.done.get(order.owner) ?? 0) + 1);
    this.voiced.set(order.from, (this.voiced.get(order.from) ?? 0) + 1);
    creditOrder(this.points, order.from, order.owner);
    this.fx.push({ k: 'ok', by: order.owner, for: order.from });
  }

  private issueDue(now: number): void {
    for (const [id, at] of this.due) {
      if (at > now) continue;
      const order = this.makeOrder(id, now);
      if (!order) {
        this.due.set(id, now + this.o.tuning.nextOrderMs);
        continue;
      }
      this.due.delete(id);
      this.orders.set(id, order);
      this.dirty.add(id);
    }
  }

  private makeOrder(from: string, now: number): ActiveOrder | null {
    const busy = new Set(this.allOrders().map((x) => x.deviceId));
    const own: [string, Device][] = [];
    const foreign: [string, Device][] = [];
    for (const owner of this.connected) {
      for (const d of this.panel(owner)) {
        if (!busy.has(d.id)) (owner === from ? own : foreign).push([owner, d]);
      }
    }
    const wantForeign = this.o.rnd() < RULES.foreignChance;
    const first = wantForeign ? foreign : own;
    const pool = first.length > 0 ? first : wantForeign ? own : foreign;
    const pick = pool[randInt(this.o.rnd, pool.length)];
    if (!pick) return null;
    const [owner, device] = pick;
    const totalMs = orderMs(this.o.dive);
    return {
      id: `o${this.o.dive}-${++this.orderSeq}`,
      from,
      owner,
      deviceId: device.id,
      kind: device.kind,
      name: device.name,
      value: orderValue(device, this.o.rnd),
      endsAt: now + totalMs,
      totalMs,
    };
  }
}
