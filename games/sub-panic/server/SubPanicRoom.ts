import { PartyRoom } from '@party/core/server';
import {
  DEFAULT_TUNING,
  ROUND_OPTIONS,
  RULES,
  gameConfig,
  isLang,
  type Tuning,
} from '../shared/config.js';
import { Dive } from '../shared/dive.js';
import {
  MSG_ACT,
  MSG_FX,
  MSG_HELLO,
  MSG_HOLD,
  MSG_SETTINGS,
  MSG_SHOUT,
  MSG_TAP,
  MSG_YOU,
  type GameClientMessages,
  type ShoutMessage,
  type YouMessage,
} from '../shared/messages.js';
import { divePoints } from '../shared/scoring.js';
import { SubPanicState } from '../shared/state.js';
import { BOT_TIMING, BotBrain, type BotAction, type BotTiming } from './bots.js';
import { NAMES } from './names.js';

export class SubPanicRoom extends PartyRoom<SubPanicState> {
  protected readonly gameConfig = gameConfig;
  protected tuning: Tuning = DEFAULT_TUNING;
  protected botTiming: BotTiming = BOT_TIMING;
  private dive: Dive | null = null;
  private brain: BotBrain | null = null;
  private readonly lastShout = new Map<string, number>();

  protected createState(): SubPanicState {
    return new SubPanicState();
  }

  async onCreate(options?: unknown): Promise<void> {
    await super.onCreate(options);
    this.onGameMessage<unknown>(MSG_SETTINGS, ['lobby'], (id, m) => this.handleSettings(id, m));
    this.onGameMessage<unknown>(MSG_HELLO, ['round'], (id) => this.sendYou(id));
    this.onGameMessage<Partial<GameClientMessages[typeof MSG_ACT]> | null>(
      MSG_ACT,
      ['round'],
      (id, m) => {
        this.dive?.act(id, m?.deviceId, m?.value, this.now());
        this.commit();
      },
    );
    this.onGameMessage<unknown>(MSG_SHOUT, ['round'], (id) => this.shout(id));
    this.onGameMessage<unknown>(MSG_TAP, ['round'], (id) => {
      this.dive?.tap(id, this.now());
      this.publish();
    });
    this.onGameMessage<Partial<GameClientMessages[typeof MSG_HOLD]> | null>(
      MSG_HOLD,
      ['round'],
      (id, m) => {
        if (typeof m?.on !== 'boolean') return;
        this.dive?.hold(id, m.on);
        this.publish();
      },
    );
  }

  onGameStart(): void {
    this.state.totalRounds = this.state.rounds;
    if (!isLang(this.state.lang)) this.state.lang = 'ru';
  }

  onRoundStart(round: number): void {
    const lang = isLang(this.state.lang) ? this.state.lang : 'ru';
    this.lastShout.clear();
    this.state.outcome = '';
    this.state.done.clear();
    this.state.voiced.clear();
    this.brain = new BotBrain(Math.random, this.botTiming);
    this.dive = new Dive({
      dive: round,
      players: this.getPlayers().map((p) => p.id),
      connected: this.connectedIds(),
      bots: (id) => this.isBot(id),
      pool: NAMES[lang],
      rnd: Math.random,
      now: this.now(),
      durationMs: this.config.roundMs,
      tuning: this.tuning,
    });
    this.commit();
  }

  onRoundTick(): void {
    const dive = this.dive;
    if (!dive || !this.brain) return;
    const now = this.now();
    const connected = this.connectedIds();
    dive.sync(connected, now);
    const bots = connected.filter((id) => this.isBot(id));
    for (const action of this.brain.step(now, dive, bots)) this.applyBot(action, now);
    dive.step(now);
    this.commit();
  }

  onRoundEnd(): Record<string, number> {
    const dive = this.dive;
    if (!dive) return {};
    this.publish();
    const outcome = dive.finalOutcome();
    this.state.outcome = outcome;
    this.state.event = '';
    this.state.holding.clear();
    this.dive = null;
    this.brain = null;
    return divePoints(
      dive.points,
      outcome,
      this.getPlayers().map((p) => p.id),
    );
  }

  onGameEnd(): void {
    this.dive = null;
    this.brain = null;
  }

  onPlayerLeave(): void {
    if (!this.dive || this.state.phase !== 'round') return;
    this.dive.sync(this.connectedIds(), this.now());
    this.commit();
  }

  private connectedIds(): string[] {
    return this.getPlayers()
      .filter((p) => p.connected)
      .map((p) => p.id);
  }

  private handleSettings(playerId: string, raw: unknown): void {
    if (playerId !== this.state.hostId || !raw || typeof raw !== 'object') return;
    const { rounds, lang } = raw as Record<string, unknown>;
    if (!(ROUND_OPTIONS as readonly unknown[]).includes(rounds) || !isLang(lang)) return;
    this.state.rounds = rounds as number;
    this.state.lang = lang;
  }

  private applyBot(a: BotAction, now: number): void {
    if (a.type === 'act') this.dive?.act(a.id, a.deviceId, a.value, now);
    else if (a.type === 'shout') this.shout(a.id);
    else if (a.type === 'tap') this.dive?.tap(a.id, now);
    else this.dive?.hold(a.id, true);
  }

  private shout(playerId: string): void {
    const order = this.dive?.order(playerId);
    if (!order) return;
    const now = this.now();
    if (now - (this.lastShout.get(playerId) ?? -Infinity) < RULES.shoutGapMs) return;
    this.lastShout.set(playerId, now);
    const { kind, name, value } = order;
    this.broadcast(MSG_SHOUT, { by: playerId, kind, name, value } satisfies ShoutMessage);
  }

  /** Разослать изменения погружения и досрочно закончить его при исходе. */
  private commit(): void {
    const dive = this.dive;
    if (!dive) return;
    this.publish();
    for (const id of dive.takeDirty()) if (!this.isBot(id)) this.sendYou(id);
    for (const fx of dive.takeFx()) this.broadcast(MSG_FX, fx);
    if (dive.finished()) this.endRound();
  }

  private publish(): void {
    const dive = this.dive;
    if (!dive) return;
    const s = this.state;
    s.hull = Math.round(dive.hull * 10) / 10;
    s.progress = Math.round(dive.progress * 10) / 10;
    const ev = dive.events.active;
    s.event = ev?.type ?? '';
    s.eventEndsAt = ev?.endsAt ?? 0;
    s.eventCount = ev?.count ?? 0;
    s.eventGoal = ev?.goal ?? 0;
    const holding = [...dive.events.holding];
    if (holding.join() !== s.holding.toArray().join()) {
      s.holding.clear();
      s.holding.push(...holding);
    }
    for (const [id, n] of dive.done) if (s.done.get(id) !== n) s.done.set(id, n);
    for (const [id, n] of dive.voiced) if (s.voiced.get(id) !== n) s.voiced.set(id, n);
  }

  private sendYou(playerId: string): void {
    const dive = this.dive;
    if (!dive) return;
    const o = dive.order(playerId);
    const msg: YouMessage = {
      round: this.state.round,
      panel: dive.panel(playerId).map((d) => ({ ...d })),
      order: o
        ? {
            id: o.id,
            kind: o.kind,
            name: o.name,
            value: o.value,
            endsAt: o.endsAt,
            totalMs: o.totalMs,
          }
        : null,
    };
    this.sendToPlayer(playerId, MSG_YOU, msg);
  }
}
