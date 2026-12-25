import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room } from 'colyseus.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RATE_LIMIT } from '@party/core/shared';
import { BOT_TIMING } from '../server/bots.js';
import { SubPanicRoom } from '../server/SubPanicRoom.js';
import {
  DEFAULT_TUNING,
  MSG_ACT,
  MSG_HELLO,
  MSG_SETTINGS,
  MSG_SHOUT,
  MSG_YOU,
  gameConfig,
  type ShoutMessage,
  type YouMessage,
} from '../shared/index.js';

const FAST = {
  ...gameConfig,
  countdownMs: 40,
  roundMs: 1500,
  roundEndMs: 120,
  adBreakMinMs: 20,
  adBreakMaxMs: 300,
};

class FastRoom extends SubPanicRoom {
  protected readonly gameConfig = FAST;
  protected rateLimit = { ...DEFAULT_RATE_LIMIT, capacity: 1000, refillPerSec: 1000 };
  protected tuning = { ...DEFAULT_TUNING, nextOrderMs: 50 };
  protected botTiming = { ...BOT_TIMING, act: [50, 150] as const, missChance: 0 };
}

class SlowRoom extends FastRoom {
  protected readonly gameConfig = { ...FAST, roundMs: 6000 };
}

interface View {
  phase: string;
  round: number;
  totalRounds: number;
  rounds: number;
  lang: string;
  hull: number;
  progress: number;
  outcome: string;
  players: Map<string, { score: number; roundScore: number; connected: boolean }>;
}
type R = Room<unknown>;
const st = (r: R): View => r.state as unknown as View;
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const opts = (id: string): object => ({ playerId: id, nick: id, avatar: '\u{1F436}', lang: 'ru' });

async function waitFor(pred: () => boolean, timeoutMs = 4000): Promise<void> {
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
    2584,
  );
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

async function join(name: string, n: number): Promise<R[]> {
  const first = await server.sdk.create(name, opts('A'));
  const rooms = [first];
  for (let i = 1; i < n; i++) {
    rooms.push(await server.sdk.joinById(first.roomId, opts(NAMES[i] as string)));
  }
  await waitFor(() => st(first).players.size === n);
  return rooms;
}

function listen<T>(r: R, type: string): T[] {
  const got: T[] = [];
  r.onMessage(type, (m: T) => got.push(m));
  return got;
}

const latest = <T>(list: T[]): T => list[list.length - 1] as T;

describe('SubPanicRoom', () => {
  it('человек + 2 бота проходят 3 погружения до results', async () => {
    const [a] = (await join('fast', 1)) as [R];
    const you = listen<YouMessage>(a, MSG_YOU);
    const shouts = listen<ShoutMessage>(a, MSG_SHOUT);
    // Человек выполняет то, что кричат боты про его пульт: иначе все команды могут выпасть ему.
    a.onMessage(MSG_SHOUT, (m: ShoutMessage) => {
      const mine = latest(you)?.panel.find((d) => d.name === m.name);
      if (!mine) return;
      const taps = m.kind === 'crank' ? 5 : 1;
      for (let i = 0; i < taps; i++) a.send(MSG_ACT, { deviceId: mine.id, value: m.value });
    });
    a.send('core:addBot', {});
    a.send('core:addBot', {});
    await waitFor(() => st(a).players.size === 3);
    a.send(MSG_SETTINGS, { rounds: 3, lang: 'en' });
    await waitFor(() => st(a).rounds === 3 && st(a).lang === 'en');
    a.send('core:start', {});
    for (let round = 1; round <= 3; round++) {
      await waitFor(() => st(a).phase === 'round' && st(a).round === round);
      await waitFor(() => latest(you)?.round === round);
      expect(st(a).totalRounds).toBe(3);
      expect(latest(you).panel).toHaveLength(round <= 2 ? 4 : 5);
      await waitFor(() => st(a).phase === 'roundEnd', 5000);
      expect(['win', 'late', 'sunk']).toContain(st(a).outcome);
      expect(st(a).progress).toBeGreaterThan(0);
      if (round < 3) {
        await waitFor(() => st(a).phase === 'adBreak');
        a.send('core:adDone', {});
      }
    }
    await waitFor(() => st(a).phase === 'results');
    expect(shouts.some((s) => s.by.startsWith('bot:'))).toBe(true);
  }, 25000);

  it('команда выполняется хозяином прибора; команды и пульты не в state; крик раз в 3 с', async () => {
    const [a, b] = (await join('slow', 2)) as [R, R];
    const yous = [listen<YouMessage>(a, MSG_YOU), listen<YouMessage>(b, MSG_YOU)] as const;
    const shouts = listen<ShoutMessage>(b, MSG_SHOUT);
    a.send(MSG_SETTINGS, { rounds: 3, lang: 'en' });
    await waitFor(() => st(a).rounds === 3);
    a.send('core:start', {});
    await waitFor(() => latest(yous[0])?.order != null && latest(yous[1])?.order != null);
    const order = latest(yous[0]).order!;
    expect(JSON.stringify(a.state)).not.toContain(order.name);

    a.send(MSG_SHOUT, {});
    a.send(MSG_SHOUT, {});
    await waitFor(() => shouts.length === 1);
    await pause(60);
    expect(shouts).toEqual([{ by: 'A', kind: order.kind, name: order.name, value: order.value }]);

    const owner = latest(yous[0]).panel.some((d) => d.name === order.name) ? 0 : 1;
    const device = latest(yous[owner]).panel.find((d) => d.name === order.name)!;
    const value = order.kind === 'toggle' || order.kind === 'slider' ? order.value : 1;
    for (let i = 0; i < (order.kind === 'crank' ? 5 : 1); i++) {
      [a, b][owner]!.send(MSG_ACT, { deviceId: device.id, value });
    }
    await waitFor(() => st(a).progress > 0);
    expect(st(a).progress).toBeCloseTo(6.3, 1);
  }, 15000);

  it('битые и чужие payload игнорируются, настройки — только хост; hello после переподключения', async () => {
    // три игрока: при одном подключённом ядро завершает партию
    const [a, b] = (await join('slow', 3)) as [R, R, R];
    b.send(MSG_SETTINGS, { rounds: 7, lang: 'en' });
    a.send(MSG_SETTINGS, { rounds: 4, lang: 'en' });
    a.send(MSG_SETTINGS, { rounds: 7, lang: 'de' });
    a.send(MSG_SETTINGS, null);
    await pause(100);
    expect(st(a).rounds).toBe(5);
    expect(st(a).lang).toBe('');
    const you = listen<YouMessage>(b, MSG_YOU);
    a.send('core:start', {});
    await waitFor(() => latest(you)?.panel.length === 4);
    expect(st(a).lang).toBe('ru');
    const foreign = latest(you).panel[0]!;
    a.send(MSG_ACT, { deviceId: foreign.id, value: 1 });
    a.send(MSG_ACT, null);
    a.send(MSG_ACT, { deviceId: 5, value: 'x' });
    a.send('sub-panic:hold', null);
    b.send(MSG_ACT, { deviceId: foreign.id, value: 99 });
    await pause(150);
    expect(st(a).hull).toBe(100);
    const panel = JSON.stringify(latest(you).panel.map((d) => d.id));

    const token = b.reconnectionToken;
    await b.leave(false);
    await waitFor(() => st(a).players.get('B')?.connected === false);
    const back = await server.sdk.reconnect(token);
    const again = listen<YouMessage>(back, MSG_YOU);
    await waitFor(() => st(a).players.get('B')?.connected === true);
    back.send(MSG_HELLO, {});
    await waitFor(() => again.length > 0);
    expect(JSON.stringify(latest(again).panel.map((d) => d.id))).toBe(panel);
  }, 15000);

  it('8 игроков входят, 9-й получает отказ', async () => {
    const rooms = await join('fast', 8);
    await expect(server.sdk.joinById((rooms[0] as R).roomId, opts('K'))).rejects.toThrow();
  });
});
