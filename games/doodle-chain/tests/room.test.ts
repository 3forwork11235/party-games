import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room } from 'colyseus.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RATE_LIMIT } from '@party/core/shared';
import { DoodleChainRoom } from '../server/DoodleChainRoom.js';
import * as M from '../shared/messages.js';
import { gameConfig } from '../shared/index.js';

const rates = { ...DEFAULT_RATE_LIMIT, capacity: 1000, refillPerSec: 1000 };
const base = { ...gameConfig, countdownMs: 40, adBreakMinMs: 20, adBreakMaxMs: 200 };

/** Короткие стадии и быстрые боты: всё идёт по таймерам. */
class FastRoom extends DoodleChainRoom {
  protected readonly gameConfig = { ...base, roundMs: 300, roundEndMs: 500 };
  protected readonly stageMs = { draw: 300, guess: 300, show: 120 };
  protected readonly nextGapMs = 20;
  protected readonly botDelays = {
    text: [20, 40],
    draw: [20, 40],
    react: [10, 20],
    flip: [60, 60],
  } as Record<'text' | 'draw' | 'react' | 'flip', readonly [number, number]>;
  protected rateLimit = rates;
}

/** Длинные стадии: переходы только по событиям. */
class SlowRoom extends DoodleChainRoom {
  protected readonly gameConfig = { ...base, roundMs: 8000, roundEndMs: 2000 };
  protected readonly stageMs = { draw: 8000, guess: 8000, show: 8000 };
  protected readonly nextGapMs = 100;
  protected rateLimit = rates;
}

interface View {
  phase: string;
  stage: string;
  step: number;
  steps: number;
  round: number;
  totalRounds: number;
  rounds: number;
  lang: string;
  order: string[];
  ready: string[];
  album: number;
  page: number;
  albumOwner: string;
  reactions: Map<string, number>;
  best: string;
  players: Map<string, { score: number; roundScore: number; connected: boolean }>;
}

interface Seat {
  id: string;
  room: Room<unknown>;
  you: M.YouMessage[];
  pages: M.PageMessage[];
  albums: M.AlbumMessage[];
}

const st = (s: Seat): View => s.room.state as unknown as View;
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const opts = (id: string): object => ({ playerId: id, nick: id, avatar: '🐶', lang: 'ru' });

async function waitFor(pred: () => boolean, timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  for (;;) {
    let ok = false;
    try {
      ok = pred();
    } catch {
      /* состояние ещё не пришло */
    }
    if (ok) return;
    if (Date.now() - start > timeoutMs) throw new Error('waitFor timeout');
    await pause(10);
  }
}

let server: ColyseusTestServer;
beforeAll(async () => {
  server = await boot(
    {
      initializeGameServer: (gs) => {
        gs.define('fast', FastRoom);
        gs.define('slow', SlowRoom);
      },
    },
    2588,
  );
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

function seat(id: string, room: Room<unknown>): Seat {
  const s: Seat = { id, room, you: [], pages: [], albums: [] };
  room.onMessage(M.MSG_YOU, (m: M.YouMessage) => s.you.push(m));
  room.onMessage(M.MSG_PAGE, (m: M.PageMessage) => s.pages.push(m));
  room.onMessage(M.MSG_ALBUM, (m: M.AlbumMessage) => s.albums.push(m));
  room.onMessage('*', () => {});
  return s;
}

async function join(name: string, n: number): Promise<Seat[]> {
  const first = seat('A', await server.sdk.create(name, opts('A')));
  const seats = [first];
  for (let i = 1; i < n; i++) {
    const id = 'ABCDEFGH'[i] as string;
    seats.push(seat(id, await server.sdk.joinById(first.room.roomId, opts(id))));
  }
  await waitFor(() => st(first).players.size === n);
  return seats;
}

const youAt = (s: Seat, step: number): M.YouMessage | undefined =>
  s.you.filter((y) => y.step === step).at(-1);
const send = (s: Seat, type: string, payload: unknown = {}): void => s.room.send(type, payload);
const stroke = { c: 2, w: 1, p: [10, 10, 50, 50] };

async function toStep(a: Seat, stage: string, step: number): Promise<void> {
  await waitFor(() => st(a).stage === stage && st(a).step === step);
}

describe('DoodleChainRoom', () => {
  it('партия 3 игроков: скрытые данные адресно, досрочные переходы, реакции, очки', async () => {
    const seats = await join('slow', 3);
    const [a, b, c] = seats as [Seat, Seat, Seat];
    send(a, 'core:start');
    await toStep(a, 'write', 0);
    await waitFor(() => seats.every((s) => youAt(s, 0)));
    expect(st(a).steps).toBe(3);
    for (const s of seats) send(s, M.MSG_TEXT, { text: `фраза ${s.id}`, done: true });

    await toStep(a, 'draw', 1);
    await waitFor(() => seats.every((s) => youAt(s, 1)));
    const prompts = seats.map((s) => youAt(s, 1)?.prompt);
    expect(new Set(prompts).size).toBe(3);
    seats.forEach((s) => expect(youAt(s, 1)?.prompt).not.toBe(`фраза ${s.id}`));
    expect(JSON.stringify(a.room.state)).not.toContain('фраза');
    expect(a.pages).toHaveLength(0);

    // чужие и битые payload
    send(a, M.MSG_TEXT, { text: 'не та стадия', done: true });
    send(a, M.MSG_STROKE, { c: 99, w: 0, p: [1, 1] });
    send(a, M.MSG_STROKE, null);
    send(a, M.MSG_NEXT);
    send(a, M.MSG_DONE, { on: 'yes' });
    send(a, M.MSG_STROKE, stroke);
    send(a, M.MSG_STROKE, { ...stroke, join: true });
    send(a, M.MSG_UNDO);
    send(a, M.MSG_STROKE, stroke);
    send(a, M.MSG_DONE, { on: true });
    await waitFor(() => st(a).ready.length === 1);
    send(a, M.MSG_CLEAR);
    send(a, M.MSG_HELLO);
    await waitFor(() => a.you.filter((y) => y.step === 1).length === 2);
    expect(youAt(a, 1)?.mine).toMatchObject({ done: true, strokes: [{ c: 2 }] });
    expect(st(a).stage).toBe('draw');
    send(b, M.MSG_DONE, { on: true });
    send(c, M.MSG_DONE, { on: true });

    await toStep(a, 'guess', 2);
    await waitFor(() => seats.every((s) => youAt(s, 2)));
    seats.forEach((s) => expect(youAt(s, 2)?.drawing?.length).toBeGreaterThan(0));
    // угадывающий A «чинит телефон» в своей цепочке
    const order = [...st(a).order];
    const chainOfA = (order.indexOf('A') - 2 + 3) % 3;
    const original = `фраза ${order[chainOfA]}`;
    send(a, M.MSG_TEXT, { text: original.toUpperCase(), done: true });
    send(b, M.MSG_TEXT, { text: 'мимо', done: true });
    send(c, M.MSG_TEXT, { text: 'мимо', done: true });

    await waitFor(() => st(a).stage === 'show' && seats.every((s) => s.pages.length === 1));
    expect(st(a).albumOwner).toBe(order[0]);
    const author = a.pages[0]?.author as string;
    const other = seats.find((s) => s.id !== author) as Seat;
    const self = seats.find((s) => s.id === author) as Seat;
    send(self, M.MSG_REACT, { page: 0, r: 0 });
    send(other, M.MSG_REACT, { page: 1, r: 0 });
    send(other, M.MSG_REACT, { page: 0, r: 4 });
    send(other, M.MSG_REACT, { page: 0, r: 0 });
    send(other, M.MSG_REACT, { page: 0, r: 2 });
    await waitFor(() => st(a).reactions.get(`0/0/${other.id}`) === 2);
    expect(st(a).reactions.size).toBe(1);

    send(other, M.MSG_HELLO);
    await waitFor(() => other.albums.length === 1);
    expect(other.albums[0]?.pages).toHaveLength(1);

    // «Дальше»: не раньше паузы и только хозяин или хост
    const outsider = seats.find((s) => s.id !== order[0] && s.id !== 'A') as Seat;
    await pause(150);
    send(outsider, M.MSG_NEXT);
    await pause(60);
    expect(st(a).page).toBe(0);
    for (let i = 1; i <= 9; i++) {
      await pause(130);
      send(a, M.MSG_NEXT);
      if (i < 9) await waitFor(() => st(a).album * 3 + st(a).page === i);
    }
    await waitFor(() => st(a).phase === 'roundEnd');
    expect(st(a).best).toBe('0/0');
    expect(a.pages).toHaveLength(9);
    // реакция 1 + лучшая 2 автору; +3 всем авторам восстановленного альбома
    expect(st(a).players.get(author)?.roundScore).toBe(6);
    for (const id of order.filter((x) => x !== author)) {
      expect(st(a).players.get(id)?.roundScore).toBe(3);
    }
    const before = c.pages.length;
    send(c, M.MSG_HELLO);
    await waitFor(() => c.pages.length === before + 1);
  }, 20000);

  it('черновик попадает в альбом по таймеру, пустое заменяется заглушкой', async () => {
    const seats = await join('fast', 3);
    const [a] = seats as [Seat];
    send(a, 'core:start');
    await toStep(a, 'write', 0);
    send(a, M.MSG_TEXT, { text: 'мой черновик', done: false });
    await waitFor(() => st(a).phase === 'roundEnd', 8000);
    const phrases = a.pages.filter((p) => p.page === 0);
    expect(phrases).toHaveLength(3);
    expect(phrases.find((p) => p.author === 'A')?.text).toBe('мой черновик');
    for (const p of a.pages) {
      if (p.kind === 'draw') expect(p.strokes?.length).toBeGreaterThan(0);
      else expect(p.text).toBeTruthy();
    }
  }, 15000);

  it('человек с двумя ботами проходит партию из 2 кругов до results', async () => {
    const [a] = (await join('fast', 1)) as [Seat];
    send(a, M.MSG_SETTINGS, { rounds: 2, lang: 'en' });
    send(a, 'core:addBot');
    send(a, 'core:addBot');
    await waitFor(() => st(a).players.size === 3 && st(a).rounds === 2);
    send(a, 'core:start');
    for (let round = 1; round <= 2; round++) {
      await waitFor(() => st(a).phase === 'round' && st(a).round === round, 8000);
      expect(st(a).totalRounds).toBe(2);
      send(a, M.MSG_TEXT, { text: 'hello', done: true });
      await toStep(a, 'draw', 1);
      send(a, M.MSG_DONE, { on: true });
      await waitFor(() => st(a).stage === 'guess');
      send(a, M.MSG_TEXT, { text: 'a thing', done: true });
      await waitFor(() => st(a).phase !== 'round', 8000);
      if (round < 2) {
        await waitFor(() => st(a).phase === 'adBreak');
        send(a, 'core:adDone');
      }
    }
    await waitFor(() => st(a).phase === 'results');
    expect(a.pages).toHaveLength(18);
  }, 30000);

  it('settings: только хост и только допустимые значения', async () => {
    const [a, b] = (await join('slow', 3)) as [Seat, Seat];
    send(b, M.MSG_SETTINGS, { rounds: 3, lang: 'en' });
    send(a, M.MSG_SETTINGS, { rounds: 4, lang: 'en' });
    send(a, M.MSG_SETTINGS, { rounds: 2, lang: 'de' });
    await pause(80);
    expect([st(a).rounds, st(a).lang]).toEqual([1, 'ru']);
    send(a, M.MSG_SETTINGS, { rounds: 3, lang: 'kk' });
    await waitFor(() => st(a).rounds === 3 && st(a).lang === 'kk');
  });

  it('переподключение возвращает черновик; выход не подвешивает стадию', async () => {
    const seats = await join('slow', 4);
    const [a, b, c, d] = seats as [Seat, Seat, Seat, Seat];
    send(a, 'core:start');
    await toStep(a, 'write', 0);
    send(b, M.MSG_TEXT, { text: 'из черновика', done: false });
    await pause(60);
    const again = seat('B', await server.sdk.joinById(a.room.roomId, opts('B')));
    send(again, M.MSG_HELLO);
    await waitFor(() => youAt(again, 0)?.mine.text === 'из черновика');
    send(a, M.MSG_TEXT, { text: 'раз', done: true });
    send(again, M.MSG_TEXT, { text: 'два', done: true });
    send(c, M.MSG_TEXT, { text: 'три', done: true });
    await waitFor(() => st(a).ready.length === 3);
    expect(st(a).stage).toBe('write');
    await d.room.leave(true);
    await toStep(a, 'draw', 1);
  });

  it('8 игроков входят, 9-й получает отказ; цепочка 6', async () => {
    const seats = await join('slow', 8);
    const [a] = seats as [Seat];
    await expect(server.sdk.joinById(a.room.roomId, opts('K'))).rejects.toThrow();
    send(a, 'core:start');
    await toStep(a, 'write', 0);
    expect(st(a).steps).toBe(6);
    expect(st(a).order).toHaveLength(8);
  });
});
