import { PartyRoom } from '@party/core/server';
import { ROUND_OPTIONS, WATCH_MS, gameConfig, PHYS } from '../shared/config.js';
import { encodeFrame } from '../shared/frame.js';
import {
  MSG_FRAME,
  MSG_FX,
  MSG_HELLO,
  MSG_INPUT,
  MSG_SETTINGS,
  MSG_SNOWBALL,
  MSG_YOU,
  type Fx,
  type YouMessage,
} from '../shared/messages.js';
import { scoreRound } from '../shared/scoring.js';
import { aliveCount, clearInput, setInput, stepWorld } from '../shared/sim.js';
import { throwSnowball } from '../shared/snow.js';
import { RamRumbleState } from '../shared/state.js';
import { isWeather, nextWeather } from '../shared/weather.js';
import { createWorld, type World } from '../shared/world.js';
import { BotDriver } from './botDriver.js';

const FRAME_MS = 50;
const MAX_DT_MS = 200;

type Payload = Record<string, unknown> | null | undefined;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export class RamRumbleRoom extends PartyRoom<RamRumbleState> {
  protected readonly gameConfig = gameConfig;
  /** Симуляция текущего раунда (null вне раунда). */
  protected world: World | null = null;
  protected watchMs: number = WATCH_MS;
  protected botThinkMs: readonly [number, number] = [100, 200];
  protected botThrowMs: readonly [number, number] = [5000, 8000];
  private loop: { clear(): void } | null = null;
  private lastStep = 0;
  private acc = 0;
  private endAt = 0;
  private driver: BotDriver | null = null;

  protected createState(): RamRumbleState {
    return new RamRumbleState();
  }

  async onCreate(options?: unknown): Promise<void> {
    await super.onCreate(options);
    this.onGameMessage<Payload>(MSG_SETTINGS, ['lobby'], (id, m) => this.handleSettings(id, m));
    this.onGameMessage<Payload>(MSG_INPUT, ['round'], (id, m) => this.handleInput(id, m));
    this.onGameMessage<Payload>(MSG_SNOWBALL, ['round'], (id, m) => this.handleSnowball(id, m));
    this.onGameMessage<Payload>(MSG_HELLO, ['countdown', 'round', 'roundEnd'], (id) =>
      this.sendYou(id),
    );
  }

  onGameStart(): void {
    this.state.totalRounds = this.state.rounds;
    this.state.weather = nextWeather(null, Math.random);
    this.clearRoundState();
  }

  onRoundStart(round: number): void {
    this.stopLoop();
    this.clearRoundState();
    const ids = this.getPlayers().map((p) => p.id);
    const weather = isWeather(this.state.weather) ? this.state.weather : 'normal';
    this.world = createWorld(ids.length, weather, round, Math.random);
    this.state.order.push(...ids);
    this.state.alive.push(...ids);
    const bots = ids.flatMap((id, idx) => (this.isBot(id) ? [{ id, idx }] : []));
    this.driver = new BotDriver(bots, this.botThinkMs, this.botThrowMs, Math.random);
    this.lastStep = this.now();
    this.acc = 0;
    this.endAt = 0;
    this.loop = this.clock.setInterval(() => this.step(), FRAME_MS);
    this.broadcast(MSG_FRAME, encodeFrame(this.world, this.lastStep));
  }

  onRoundEnd(round: number): Record<string, number> {
    this.stopLoop();
    const world = this.world;
    this.world = null;
    if (!world) return {};
    const fallTicks = new Map<string, number>();
    const order = this.state.order.toArray();
    world.rams.forEach((ram, i) => {
      const id = order[i];
      if (id && !ram.alive) fallTicks.set(id, ram.fallTick);
    });
    const knocks = new Map<string, number>();
    this.state.knocks.forEach((n, id) => knocks.set(id, n));
    if (round < this.state.totalRounds) {
      const prev = isWeather(this.state.weather) ? this.state.weather : 'normal';
      this.state.weather = nextWeather(prev, Math.random);
    }
    return scoreRound({ order, fallTicks, knocks });
  }

  onGameEnd(): void {
    this.stopLoop();
    this.world = null;
  }

  onPlayerLeave(playerId: string): void {
    const ram = this.world?.rams[this.state.order.indexOf(playerId)];
    if (ram) clearInput(ram);
  }

  private stopLoop(): void {
    this.loop?.clear();
    this.loop = null;
  }

  private clearRoundState(): void {
    this.state.order.clear();
    this.state.alive.clear();
    this.state.falls.clear();
    this.state.knocks.clear();
    this.state.lastKnocker.clear();
  }

  private step(): void {
    const world = this.world;
    if (!world || this.state.phase !== 'round') return;
    const now = this.now();
    this.acc += Math.min(MAX_DT_MS, Math.max(0, now - this.lastStep)) / 1000;
    this.lastStep = now;
    this.driver?.tick(world, now, {
      input: (id, m) => this.handleInput(id, m),
      snowball: (id, m) => this.handleSnowball(id, m),
    });
    while (this.acc >= PHYS.step) {
      this.acc -= PHYS.step;
      stepWorld(world);
    }
    const events = world.events.splice(0);
    for (const fx of events) this.applyFx(fx);
    this.broadcast(MSG_FRAME, encodeFrame(world, now));
    if (this.endAt === 0 && aliveCount(world) <= 1) this.endAt = now + this.watchMs;
    if (this.endAt > 0 && now >= this.endAt) this.endRound();
  }

  private applyFx(fx: Fx): void {
    if (fx.k === 'fall') this.registerFall(fx.a ?? -1, fx.b ?? -1);
    this.broadcast(MSG_FX, fx);
  }

  private registerFall(victimIdx: number, byIdx: number): void {
    const victim = this.state.order[victimIdx];
    if (!victim) return;
    const at = this.state.alive.indexOf(victim);
    if (at >= 0) this.state.alive.splice(at, 1);
    this.state.falls.push(victim);
    const by = this.state.order[byIdx];
    if (by && by !== victim) {
      this.state.lastKnocker.set(victim, by);
      this.state.knocks.set(by, (this.state.knocks.get(by) ?? 0) + 1);
    }
    this.sendYou(victim);
  }

  private sendYou(playerId: string): void {
    const world = this.world;
    const ram = world?.rams[this.state.order.indexOf(playerId)];
    const msg: YouMessage = {
      round: this.state.round,
      snowReadyAt:
        world && ram && !ram.alive ? Math.round(this.now() + (ram.snowAt - world.t) * 1000) : 0,
    };
    this.sendToPlayer(playerId, MSG_YOU, msg);
  }

  private handleSettings(playerId: string, m: Payload): void {
    if (playerId !== this.state.hostId) return;
    const rounds = m?.rounds;
    if (!(ROUND_OPTIONS as readonly unknown[]).includes(rounds)) return;
    this.state.rounds = rounds as number;
  }

  private handleInput(playerId: string, m: Payload): void {
    const x = m?.x;
    const y = m?.y;
    const charge = m?.charge;
    if (!num(x) || !num(y) || typeof charge !== 'boolean') return;
    const ram = this.world?.rams[this.state.order.indexOf(playerId)];
    if (ram?.alive) setInput(ram, x, y, charge);
  }

  private handleSnowball(playerId: string, m: Payload): void {
    const x = m?.x;
    const y = m?.y;
    if (!this.world || !num(x) || !num(y)) return;
    if (throwSnowball(this.world, this.state.order.indexOf(playerId), x, y)) this.sendYou(playerId);
  }
}
