import { PartyRoom } from '@party/core/server';
import { botDecide, botDelay, botNerve } from '../shared/bots.js';
import {
  BOT_DELAY_MS,
  ROUND_OPTIONS,
  TIMINGS,
  gameConfig,
  isAction,
  type Action,
  type Timings,
} from '../shared/config.js';
import {
  averageTreatLeft,
  buildDeck,
  danger,
  encodeCard,
  heardNoises,
  shuffle,
  type Card,
  type Gone,
} from '../shared/deck.js';
import {
  applyTreat,
  applyWake,
  bankAll,
  newKitchen,
  resolveStep,
  type Kitchen,
  type Loot,
} from '../shared/kitchen.js';
import {
  MSG_CHOOSE,
  MSG_HELLO,
  MSG_SETTINGS,
  MSG_YOU,
  type GameClientMessages,
  type YouMessage,
} from '../shared/messages.js';
import { FridgeRaidState } from '../shared/state.js';
import { syncList, syncMap } from './sync.js';

export class FridgeRaidRoom extends PartyRoom<FridgeRaidState> {
  protected readonly gameConfig = gameConfig;
  /** Длительности стадий и задержка ботов (переопределяются в тестах). */
  protected timings: Timings = TIMINGS;
  protected botDelayRange: readonly [number, number] = BOT_DELAY_MS;

  /** Порядок колоды и решения до вскрытия живут только здесь. */
  private deck: Card[] = [];
  private kitchen: Kitchen = newKitchen([]);
  private readonly choices = new Map<string, Action>();
  private readonly nerves = new Map<string, number>();
  private timers: { clear(): void }[] = [];
  private hurried = false;

  protected createState(): FridgeRaidState {
    return new FridgeRaidState();
  }

  async onCreate(options?: unknown): Promise<void> {
    await super.onCreate(options);
    this.onGameMessage<GameClientMessages[typeof MSG_SETTINGS]>(MSG_SETTINGS, ['lobby'], (id, m) =>
      this.handleSettings(id, m),
    );
    this.onGameMessage<GameClientMessages[typeof MSG_CHOOSE]>(MSG_CHOOSE, ['round'], (id, m) =>
      this.handleChoose(id, m?.action),
    );
    this.onGameMessage(MSG_HELLO, ['round', 'roundEnd'], (id) => this.sendYou(id));
  }

  /** Колода ночи в порядке вытягивания с конца. */
  protected makeDeck(gone: Gone): Card[] {
    return shuffle(buildDeck(gone), Math.random);
  }

  onGameStart(): void {
    this.state.totalRounds = this.state.rounds;
    this.state.gone.clear();
    this.state.grabUsed.clear();
    this.nerves.clear();
    this.resetNight([]);
  }

  onRoundStart(): void {
    this.resetNight(
      this.getPlayers()
        .filter((p) => p.connected)
        .map((p) => p.id),
    );
    this.deck = this.makeDeck(this.state.gone);
    this.startDraw();
  }

  onRoundTimeout(): boolean {
    if (this.state.stage === 'draw') {
      if (this.state.woke) return false;
      this.startDecide();
    } else if (this.state.stage === 'decide') {
      this.reveal();
    } else {
      if (this.kitchen.inside.length === 0 || this.deck.length === 0) return false;
      this.startDraw();
      this.restartRound(this.timings.draw);
    }
    return true;
  }

  onRoundEnd(): Record<string, number> {
    this.clearStageTimers();
    bankAll(this.kitchen);
    this.state.actions.clear();
    this.state.chosen.clear();
    this.publishKitchen();
    return Object.fromEntries(this.kitchen.banked);
  }

  onGameEnd(): void {
    this.clearStageTimers();
  }

  onPlayerLeave(): void {
    if (this.state.phase === 'round' && this.state.stage === 'decide') this.checkAllChosen();
  }

  private resetNight(ids: string[]): void {
    this.clearStageTimers();
    this.kitchen = newKitchen(ids);
    this.choices.clear();
    this.state.stage = 'draw';
    this.state.step = 0;
    this.state.woke = '';
    this.state.cards.clear();
    this.state.chosen.clear();
    this.state.actions.clear();
    this.state.loot.clear();
    this.publishKitchen();
  }

  private publishKitchen(): void {
    const k = this.kitchen;
    syncList(this.state.inside, k.inside);
    syncMap(this.state.bags, k.bags);
    syncMap(this.state.banked, k.banked);
    this.state.crumbs = k.crumbs;
    this.state.cakeOnTable = k.cake;
  }

  private later(ms: number, fn: () => void): void {
    this.timers.push(this.clock.setTimeout(fn, ms));
  }

  private clearStageTimers(): void {
    for (const t of this.timers) t.clear();
    this.timers = [];
  }

  private startDraw(): void {
    this.clearStageTimers();
    this.choices.clear();
    this.state.chosen.clear();
    this.state.actions.clear();
    this.state.loot.clear();
    this.state.stage = 'draw';
    this.state.step += 1;
    this.later(this.timings.intrigue, () => this.openCard());
  }

  private openCard(): void {
    if (this.state.phase !== 'round' || this.state.stage !== 'draw') return;
    const card = this.deck.pop();
    if (!card) return;
    const heard = heardNoises([...this.state.cards]);
    this.state.cards.push(encodeCard(card));
    let loot: Loot = new Map();
    if (card.kind === 'treat') loot = applyTreat(this.kitchen, card.value);
    else if (card.kind === 'cake') this.kitchen.cake = true;
    else if ((heard.get(card.noise) ?? 0) > 0) {
      loot = applyWake(this.kitchen);
      this.state.woke = card.noise;
      this.state.gone.set(card.noise, (this.state.gone.get(card.noise) ?? 0) + 1);
      this.restartRound(this.timings.woke);
    }
    syncMap(this.state.loot, loot);
    this.publishKitchen();
  }

  private startDecide(): void {
    this.clearStageTimers();
    this.hurried = false;
    this.state.loot.clear();
    this.state.stage = 'decide';
    this.restartRound(this.timings.decide);
    this.scheduleBots();
    this.checkAllChosen();
  }

  private scheduleBots(): void {
    const { round, step } = this.state;
    for (const id of this.kitchen.inside.filter((x) => this.isBot(x))) {
      this.later(botDelay(Math.random, this.botDelayRange), () => {
        if (this.state.round === round && this.state.step === step) {
          this.handleChoose(id, this.botAction(id));
        }
      });
    }
  }

  private botAction(id: string): Action {
    let nerve = this.nerves.get(id);
    if (nerve === undefined) this.nerves.set(id, (nerve = botNerve(Math.random)));
    const cards = [...this.state.cards];
    const inside = this.kitchen.inside.length;
    return botDecide(
      {
        bag: this.kitchen.bags.get(id) ?? 0,
        inside,
        danger: danger(cards, this.state.gone),
        share: averageTreatLeft(cards) / Math.max(1, inside),
        cake: this.kitchen.cake,
        grabUsed: this.state.grabUsed.includes(id),
        nerve,
      },
      Math.random,
    );
  }

  private handleChoose(playerId: string, action: unknown): void {
    if (this.state.phase !== 'round' || this.state.stage !== 'decide') return;
    if (!isAction(action) || !this.kitchen.inside.includes(playerId)) return;
    if (action === 'grab' && this.state.grabUsed.includes(playerId)) return;
    this.choices.set(playerId, action);
    if (!this.state.chosen.includes(playerId)) this.state.chosen.push(playerId);
    this.sendYou(playerId);
    this.checkAllChosen();
  }

  /** Все подключённые на кухне решили — ускоряем вскрытие. */
  private checkAllChosen(): void {
    if (this.hurried) return;
    const waiting = this.kitchen.inside.some(
      (id) => this.state.players.get(id)?.connected && !this.choices.has(id),
    );
    if (waiting) return;
    this.hurried = true;
    if (this.state.phaseEndsAt - this.now() > this.timings.early) {
      this.restartRound(this.timings.early);
    }
  }

  private reveal(): void {
    this.clearStageTimers();
    const actions = new Map<string, Action>();
    for (const id of this.kitchen.inside) {
      const gone = !this.state.players.get(id)?.connected;
      actions.set(id, gone ? 'leave' : (this.choices.get(id) ?? 'stay'));
    }
    for (const [id, a] of actions) {
      if (a === 'grab') this.state.grabUsed.push(id);
    }
    const loot = resolveStep(this.kitchen, actions);
    this.state.stage = 'reveal';
    for (const [id, a] of actions) this.state.actions.set(id, a);
    syncMap(this.state.loot, loot);
    this.publishKitchen();
    this.restartRound(this.timings.reveal);
  }

  private sendYou(playerId: string): void {
    const msg: YouMessage = {
      round: this.state.round,
      step: this.state.step,
      action: this.choices.get(playerId) ?? '',
    };
    this.sendToPlayer(playerId, MSG_YOU, msg);
  }

  private handleSettings(playerId: string, msg: GameClientMessages[typeof MSG_SETTINGS]): void {
    if (playerId !== this.state.hostId) return;
    const rounds: unknown = msg?.rounds;
    if (!(ROUND_OPTIONS as readonly unknown[]).includes(rounds)) return;
    this.state.rounds = rounds as number;
  }
}
