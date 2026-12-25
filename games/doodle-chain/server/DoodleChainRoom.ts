import { PartyRoom } from '@party/core/server';
import { maskProfanity, sanitizeAnswer } from '@party/core/shared';
import {
  BOT_DELAYS,
  NEXT_GAP_MS,
  REACTIONS,
  STAGE_MS,
  TEXT_MAX,
  gameConfig,
  isLang,
} from '../shared/config.js';
import { parseStroke } from '../shared/drawing.js';
import { createDeck, isRoundOption, kindOfStep, shuffle } from '../shared/logic.js';
import * as M from '../shared/messages.js';
import { phrasesOf } from '../shared/phrases.js';
import { pageKey, reactionKey, scoreRound } from '../shared/scoring.js';
import { makeScribble } from '../shared/scribbles.js';
import { DoodleChainState } from '../shared/state.js';
import { BotTimers } from './bots.js';
import { RoundData } from './round.js';

type Msg = M.GameClientMessages;
type Range = readonly [number, number];

/**
 * Стадии round: write → draw/guess → … → show, переключаются через restartRound
 * и onRoundTimeout. Содержимое цепочек хранится только в `data`.
 */
export class DoodleChainRoom extends PartyRoom<DoodleChainState> {
  protected readonly gameConfig = gameConfig;
  protected readonly stageMs: { draw: number; guess: number; show: number } = STAGE_MS;
  protected readonly nextGapMs: number = NEXT_GAP_MS;
  protected readonly botDelays: Record<keyof typeof BOT_DELAYS, Range> = BOT_DELAYS;

  private data = new RoundData([]);
  private phrase: () => string = () => '';
  private pageOpenedAt = 0;
  private readonly timers = new BotTimers();
  /** Окончательно вышедшие: в следующие круги не берём. */
  private readonly gone = new Set<string>();

  protected createState(): DoodleChainState {
    return new DoodleChainState();
  }

  async onCreate(options?: unknown): Promise<void> {
    await super.onCreate(options);
    const play = ['round'];
    this.onGameMessage<Msg[typeof M.MSG_SETTINGS]>(M.MSG_SETTINGS, ['lobby'], (id, m) => {
      if (id !== this.state.hostId || !isRoundOption(m?.rounds) || !isLang(m.lang)) return;
      this.state.rounds = m.rounds;
      this.state.lang = m.lang;
    });
    this.onGameMessage(M.MSG_TEXT, play, (id, m: Msg[typeof M.MSG_TEXT]) => this.handleText(id, m));
    this.onGameMessage(M.MSG_STROKE, play, (id, m: unknown) => this.handleStroke(id, m));
    this.onGameMessage(M.MSG_UNDO, play, (id) => {
      if (this.canDraw(id)) this.data.drawingOf(id).undo();
    });
    this.onGameMessage(M.MSG_CLEAR, play, (id) => {
      if (this.canDraw(id)) this.data.drawingOf(id).clear();
    });
    this.onGameMessage(M.MSG_DONE, play, (id, m: Msg[typeof M.MSG_DONE]) => this.handleDone(id, m));
    this.onGameMessage(M.MSG_NEXT, play, (id) => this.handleNext(id));
    this.onGameMessage(M.MSG_REACT, play, (id, m: Msg[typeof M.MSG_REACT]) =>
      this.handleReact(id, m),
    );
    this.onGameMessage(M.MSG_HELLO, ['round', 'roundEnd'], (id) => this.handleHello(id));
  }

  onGameStart(): void {
    this.state.totalRounds = this.state.rounds;
    this.phrase = createDeck(phrasesOf(this.state.lang), Math.random);
  }

  onRoundStart(): void {
    this.timers.clear();
    const ids = this.getPlayers()
      .map((p) => p.id)
      .filter((id) => !this.gone.has(id));
    this.data = new RoundData(shuffle(ids, Math.random));
    const s = this.state;
    s.order.clear();
    s.order.push(...this.data.order);
    s.steps = this.data.steps;
    s.album = s.page = 0;
    s.albumOwner = s.best = '';
    s.reactions.clear();
    this.openStep(0);
  }

  onRoundTimeout(): boolean {
    const stage = this.state.stage;
    if (stage === 'show') return this.turnPage();
    if (stage === '') return false;
    this.closeStep();
    return true;
  }

  onRoundEnd(): Record<string, number> {
    this.timers.clear();
    const { points, best } = scoreRound(this.data.albums, this.state.reactions.keys());
    this.state.best = best.join(',');
    this.state.stage = '';
    this.state.ready.clear();
    return points;
  }

  onGameEnd(): void {
    this.timers.clear();
    this.state.stage = '';
  }

  onPlayerJoin(playerId: string): void {
    this.gone.delete(playerId);
    if (this.state.phase === 'round') this.sendYou(playerId);
  }

  onPlayerLeave(playerId: string, consented: boolean): void {
    if (consented && this.state.phase !== 'lobby') this.gone.add(playerId);
    this.checkAllReady();
  }

  // ---- стадии ----

  private openStep(step: number): void {
    const s = this.state;
    const kind = kindOfStep(step);
    this.timers.clear();
    s.ready.clear();
    s.step = step;
    s.stage = kind;
    if (kind !== 'write') this.restartRound(this.stageMs[kind]);
    for (const id of this.data.order) this.sendYou(id);
    this.scheduleBotStep();
  }

  private closeStep(): void {
    const step = this.state.step;
    this.data.closeStep(step, this.phrase, () => makeScribble(Math.random));
    if (step + 1 < this.data.steps) this.openStep(step + 1);
    else this.openPage(0, 0);
  }

  private openPage(album: number, page: number): void {
    const s = this.state;
    const data = this.data.albums[album]?.[page];
    if (!data) return this.endRound();
    this.timers.clear();
    s.stage = 'show';
    s.ready.clear();
    s.album = album;
    s.page = page;
    s.albumOwner = this.data.order[album] ?? '';
    this.pageOpenedAt = this.now();
    this.restartRound(this.stageMs.show);
    this.broadcast(M.MSG_PAGE, data);
    this.scheduleBotShow(data);
  }

  /** false — альбомы кончились, раунд завершает база. */
  private turnPage(): boolean {
    const { album, page } = this.state;
    if (page + 1 < this.data.steps) this.openPage(album, page + 1);
    else if (album + 1 < this.data.albums.length) this.openPage(album + 1, 0);
    else return false;
    return true;
  }

  private checkAllReady(): void {
    const stage = this.state.stage;
    if (this.state.phase !== 'round' || stage === '' || stage === 'show') return;
    const waiting = this.getPlayers().filter((p) => p.connected && this.data.order.includes(p.id));
    if (waiting.length > 0 && waiting.every((p) => this.state.ready.includes(p.id))) {
      this.closeStep();
    }
  }

  // ---- обработчики ----

  private setReady(playerId: string, on: boolean): void {
    const at = this.state.ready.indexOf(playerId);
    if (on && at < 0) this.state.ready.push(playerId);
    else if (!on && at >= 0) this.state.ready.splice(at, 1);
    if (on) this.checkAllReady();
  }

  private handleText(playerId: string, msg: Msg[typeof M.MSG_TEXT]): void {
    const stage = this.state.stage;
    if (stage !== 'write' && stage !== 'guess') return;
    if (!this.data.order.includes(playerId) || typeof msg?.text !== 'string') return;
    const clean = sanitizeAnswer(msg.text, TEXT_MAX);
    const text = clean === null ? '' : maskProfanity(clean);
    this.data.texts.set(playerId, text);
    this.setReady(playerId, msg.done === true && text !== '');
  }

  private canDraw(playerId: string): boolean {
    return (
      this.state.stage === 'draw' &&
      this.data.order.includes(playerId) &&
      !this.state.ready.includes(playerId)
    );
  }

  private handleStroke(playerId: string, msg: unknown): void {
    if (!this.canDraw(playerId)) return;
    const stroke = parseStroke(msg);
    if (stroke) this.data.drawingOf(playerId).add(stroke);
  }

  private handleDone(playerId: string, msg: Msg[typeof M.MSG_DONE]): void {
    if (this.state.stage !== 'draw' || !this.data.order.includes(playerId)) return;
    if (typeof msg?.on === 'boolean') this.setReady(playerId, msg.on);
  }

  private handleNext(playerId: string): void {
    const s = this.state;
    if (s.stage !== 'show' || (playerId !== s.albumOwner && playerId !== s.hostId)) return;
    if (this.now() - this.pageOpenedAt < this.nextGapMs) return;
    if (!this.turnPage()) this.endRound();
  }

  private handleReact(playerId: string, msg: Msg[typeof M.MSG_REACT]): void {
    const s = this.state;
    const { page, r } = msg ?? {};
    if (s.stage !== 'show' || page !== s.page) return;
    if (!Number.isInteger(r) || r < 0 || r >= REACTIONS.length) return;
    const author = this.data.albums[s.album]?.[s.page]?.author;
    if (!author || author === playerId) return;
    s.reactions.set(reactionKey(s.album, s.page, playerId), r);
  }

  private handleHello(playerId: string): void {
    const s = this.state;
    if (s.phase === 'roundEnd') {
      const best = new Set(s.best.split(','));
      for (const p of this.data.albums.flat()) {
        if (best.has(pageKey(p.album, p.page))) this.sendToPlayer(playerId, M.MSG_PAGE, p);
      }
      return;
    }
    this.sendYou(playerId);
    if (s.stage === 'show') {
      const pages = this.data.albums[s.album]?.slice(0, s.page + 1) ?? [];
      const msg: M.AlbumMessage = { album: s.album, pages };
      this.sendToPlayer(playerId, M.MSG_ALBUM, msg);
    }
  }

  private sendYou(playerId: string): void {
    const s = this.state;
    if (s.stage === '' || s.stage === 'show') return;
    const done = s.ready.includes(playerId);
    const msg = this.data.youFor(playerId, s.step, s.round, done);
    if (msg) this.sendToPlayer(playerId, M.MSG_YOU, msg);
  }

  // ---- боты ----

  private botIds(): string[] {
    return this.data.order.filter((id) => this.isBot(id) && this.state.players.has(id));
  }

  private scheduleBotStep(): void {
    const stage = this.state.stage;
    for (const id of this.botIds()) {
      if (stage === 'draw') {
        this.timers.later(this.clock, this.botDelays.draw, () => {
          for (const s of makeScribble(Math.random)) this.handleStroke(id, s);
          this.handleDone(id, { on: true });
        });
      } else {
        this.timers.later(this.clock, this.botDelays.text, () =>
          this.handleText(id, { text: this.phrase(), done: true }),
        );
      }
    }
  }

  private scheduleBotShow(page: M.PageMessage): void {
    for (const id of this.botIds()) {
      if (id !== page.author && Math.random() < 0.5) {
        this.timers.later(this.clock, this.botDelays.react, () =>
          this.handleReact(id, {
            page: page.page,
            r: Math.floor(Math.random() * REACTIONS.length),
          }),
        );
      }
      if (id === this.state.albumOwner)
        this.timers.later(this.clock, this.botDelays.flip, () => this.handleNext(id));
    }
  }
}
