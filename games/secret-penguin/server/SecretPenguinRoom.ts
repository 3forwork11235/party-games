import { PartyRoom } from '@party/core/server';
import { gameConfig, ROUND_OPTIONS, TUNING, type Tuning } from '../shared/config.js';
import {
  MSG_FRAME,
  MSG_FX,
  MSG_HELLO,
  MSG_MOVE,
  MSG_SETTINGS,
  MSG_STOP,
  MSG_THROW,
  MSG_YOU,
  type FrameMessage,
  type FxMessage,
  type GameClientMessages,
  type YouMessage,
} from '../shared/messages.js';
import { Round, type Seat } from '../shared/round.js';
import { Sim, type Control } from '../shared/sim.js';
import { SecretPenguinState } from '../shared/state.js';
import { BotThrower } from './bots.js';

const TICK_MS = 50;
const MAX_DT_MS = 200;
const FRAME_MS = 100;

const round2 = (v: number): number => Math.round(v * 100) / 100;

export class SecretPenguinRoom extends PartyRoom<SecretPenguinState> {
  protected readonly gameConfig = gameConfig;
  /** Переопределяется в тестах. */
  protected tuning: Tuning = TUNING;
  protected rnd: () => number = Math.random;
  /** Приватно: кто каким пингвином играет, чьи рыбы. */
  protected sim: Sim | null = null;
  protected round: Round | null = null;
  private thrower: BotThrower | null = null;
  private timer: { clear(): void } | null = null;
  private lastTick = 0;
  private frameAcc = 0;

  protected createState(): SecretPenguinState {
    return new SecretPenguinState();
  }

  async onCreate(options?: unknown): Promise<void> {
    await super.onCreate(options);
    this.onGameMessage<unknown>(MSG_SETTINGS, ['lobby'], (id, m) => this.handleSettings(id, m));
    this.onGameMessage<unknown>(MSG_HELLO, ['round', 'roundEnd'], (id) => this.sendYou(id));
    this.onGameMessage<unknown>(MSG_MOVE, ['round'], (id, m) => this.handleMove(id, m));
    this.onGameMessage<unknown>(MSG_STOP, ['round'], (id) => this.handleStop(id));
    this.onGameMessage<unknown>(MSG_THROW, ['round'], (id, m) => this.handleThrow(id, m));
  }

  onGameStart(): void {
    this.state.totalRounds = this.state.rounds;
    this.clearRound();
  }

  onRoundStart(): void {
    this.clearRound();
    const ids = this.getPlayers().map((p) => p.id);
    this.sim = new Sim(this.rnd, this.tuning);
    this.round = new Round(this.sim, ids, this.rnd);
    const bots = ids.filter((id) => this.isBot(id));
    this.thrower = new BotThrower(this.sim, this.round, bots, this.rnd);
    for (const id of ids) {
      this.state.balls.set(id, this.tuning.balls);
      this.sendYou(id);
    }
    this.lastTick = this.now();
    this.frameAcc = 0;
    this.sendFrame();
    this.timer = this.clock.setInterval(() => this.step(), TICK_MS);
  }

  onRoundEnd(): Record<string, number> {
    this.stopTimer();
    this.state.freezeUntil = 0;
    const round = this.round;
    if (!round) return {};
    for (const [id, seat] of round.seats) {
      this.state.fishTotal.set(id, seat.fish.size);
      this.state.reveal.set(id, seat.penguin);
    }
    return round.scores();
  }

  onGameEnd(): void {
    this.stopTimer();
  }

  onPlayerLeave(): void {
    if (this.state.phase === 'round') this.checkOver();
  }

  private stopTimer(): void {
    this.timer?.clear();
    this.timer = null;
  }

  private clearRound(): void {
    this.stopTimer();
    this.sim = null;
    this.round = null;
    this.thrower = null;
    this.state.balls.clear();
    this.state.caught.clear();
    this.state.down.clear();
    this.state.freezeUntil = 0;
    this.state.fishTotal.clear();
    this.state.reveal.clear();
    this.state.catches.clear();
  }

  private control(penguin: number): Control {
    const owner = this.round?.ownerOf(penguin);
    if (owner === undefined) return { kind: 'dummy' };
    if (this.isBot(owner)) {
      return { kind: 'bot', fish: (this.round?.seats.get(owner) as Seat).fish };
    }
    // Отключённый игрок ведёт себя как болванчик.
    return { kind: this.state.players.get(owner)?.connected ? 'manual' : 'dummy' };
  }

  private step(): void {
    const { sim, round, thrower } = this;
    if (!sim || !round || !thrower || this.state.phase !== 'round') return;
    const now = this.now();
    const dt = Math.min(MAX_DT_MS, Math.max(0, now - this.lastTick));
    this.lastTick = now;
    for (let left = dt; left > 0; left -= TICK_MS) {
      const wasFrozen = sim.frozen;
      sim.step(Math.min(TICK_MS, left), (id) => this.control(id));
      if (sim.frozen && !wasFrozen) this.state.freezeUntil = now + this.tuning.freezeMs;
    }
    if (!sim.frozen) this.state.freezeUntil = 0;
    const active = (id: string): boolean => this.state.players.get(id)?.connected === true;
    for (const { playerId, hole } of round.collectFish(active)) {
      this.broadcast(MSG_FX, { k: 'fish', hole } satisfies FxMessage);
      this.sendYou(playerId);
    }
    for (const { botId, target } of thrower.due()) {
      if (this.state.phase === 'round') this.handleThrow(botId, { id: target });
    }
    this.frameAcc += dt;
    if (this.frameAcc >= FRAME_MS) {
      this.frameAcc %= FRAME_MS;
      this.sendFrame();
    }
    this.checkOver();
  }

  private sendFrame(): void {
    if (!this.sim) return;
    const frame: FrameMessage = {
      t: this.now(),
      p: this.sim.penguins.map((b, id) => [id, round2(b.x), round2(b.y)]),
    };
    this.broadcast(MSG_FRAME, frame);
  }

  private checkOver(): void {
    if (this.state.phase !== 'round' || !this.round) return;
    const connected = this.getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);
    if (this.round.isOver(connected)) this.endRound();
  }

  private handleSettings(playerId: string, msg: unknown): void {
    if (playerId !== this.state.hostId) return;
    const rounds = (msg as Partial<GameClientMessages[typeof MSG_SETTINGS]> | null)?.rounds;
    if (!(ROUND_OPTIONS as readonly unknown[]).includes(rounds)) return;
    this.state.rounds = rounds as number;
  }

  /** Пингвин игрока, которым он ещё может управлять. */
  private liveSeat(playerId: string): Seat | null {
    const seat = this.round?.seats.get(playerId);
    return seat && seat.caughtBy === null ? seat : null;
  }

  private handleMove(playerId: string, msg: unknown): void {
    const seat = this.liveSeat(playerId);
    const m = msg as Partial<GameClientMessages[typeof MSG_MOVE]> | null;
    const x = m?.x;
    const y = m?.y;
    if (!seat || typeof x !== 'number' || typeof y !== 'number') return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    this.sim?.moveTo(seat.penguin, x, y);
  }

  private handleStop(playerId: string): void {
    const seat = this.liveSeat(playerId);
    if (seat) this.sim?.stop(seat.penguin);
  }

  private handleThrow(playerId: string, msg: unknown): void {
    const target = (msg as Partial<GameClientMessages[typeof MSG_THROW]> | null)?.id;
    if (!this.round || typeof target !== 'number' || !Number.isInteger(target)) return;
    const res = this.round.throwAt(playerId, target);
    if (!res) return;
    this.state.balls.set(playerId, this.round.seats.get(playerId)?.balls ?? 0);
    this.state.down.push(res.id);
    if (res.kind === 'miss') {
      this.broadcast(MSG_FX, { k: 'miss', by: playerId, id: res.id } satisfies FxMessage);
    } else {
      this.state.caught.push(res.who);
      this.state.reveal.set(res.who, res.id);
      this.state.catches.set(res.who, playerId);
      const fx: FxMessage = { k: 'catch', by: playerId, who: res.who, id: res.id };
      this.broadcast(MSG_FX, fx);
      this.sendYou(res.who);
    }
    this.sendYou(playerId);
    this.checkOver();
  }

  private sendYou(playerId: string): void {
    const seat = this.round?.seats.get(playerId);
    if (!seat) return;
    const msg: YouMessage = {
      round: this.state.round,
      id: seat.penguin,
      fish: [...seat.fish],
      balls: seat.balls,
      caught: seat.caughtBy !== null,
    };
    this.sendToPlayer(playerId, MSG_YOU, msg);
  }
}
