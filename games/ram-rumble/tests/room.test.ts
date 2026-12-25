import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room } from 'colyseus.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RATE_LIMIT } from '@party/core/shared';
import { RamRumbleRoom } from '../server/RamRumbleRoom.js';
import {
  MSG_FRAME,
  MSG_FX,
  MSG_HELLO,
  MSG_INPUT,
  MSG_SETTINGS,
  MSG_SNOWBALL,
  MSG_YOU,
  gameConfig,
  type Frame,
  type Fx,
  type World,
  type YouMessage,
} from '../shared/index.js';

class FastRoom extends RamRumbleRoom {
  protected readonly gameConfig = {
    ...gameConfig,
    countdownMs: 40,
    roundMs: 700,
    roundEndMs: 150,
    adBreakMinMs: 20,
    adBreakMaxMs: 300,
  };
  protected rateLimit = { ...DEFAULT_RATE_LIMIT, capacity: 1000, refillPerSec: 1000 };
  protected botThinkMs = [20, 40] as const;
  get sim(): World | null {
    return this.world;
  }
}

class LongRoom extends FastRoom {
  protected readonly gameConfig = {
    ...gameConfig,
    countdownMs: 40,
    roundMs: 8000,
    roundEndMs: 600,
    adBreakMinMs: 20,
    adBreakMaxMs: 300,
  };
  protected watchMs = 150;
}

interface View {
  phase: string;
  round: number;
  totalRounds: number;
  rounds: number;
  weather: string;
  order: string[];
  alive: string[];
  falls: string[];
  knocks: Map<string, number>;
  lastKnocker: Map<string, string>;
  players: Map<string, { score: number; roundScore: number; connected: boolean }>;
}
type R = Room<unknown>;
const st = (r: R): View => r.state as unknown as View;
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const opts = (id: string): object => ({ playerId: id, nick: id, avatar: '\u{1F436}', lang: 'ru' });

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
        gs.define('long', LongRoom);
      },
    },
    2580,
  );
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function listen<T>(r: R, type: string): T[] {
  const got: T[] = [];
  r.onMessage(type, (m: T) => got.push(m));
  return got;
}

function quiet(r: R): R {
  for (const type of [MSG_FRAME, MSG_FX, MSG_YOU, 'core:toast', 'core:time']) {
    r.onMessage(type, () => undefined);
  }
  return r;
}

async function join(name: string, n: number): Promise<R[]> {
  const first = quiet(await server.sdk.create(name, opts('A')));
  const rooms = [first];
  for (let i = 1; i < n; i++) {
    rooms.push(quiet(await server.sdk.joinById(first.roomId, opts(NAMES[i] as string))));
  }
  await waitFor(() => st(first).players.size === n);
  return rooms;
}

const sim = (r: R): World => (server.getRoomById(r.roomId) as unknown as FastRoom).sim as World;

async function startRound(a: R): Promise<void> {
  a.send('core:start', {});
  await waitFor(() => st(a).phase === 'round' && st(a).order.length > 0);
}

describe('RamRumbleRoom', () => {
  it('человек и боты проходят партию из 3 раундов до results', async () => {
    const [a] = (await join('fast', 1)) as [R];
    a.send('core:addBot', {});
    a.send('core:addBot', {});
    a.send('core:addBot', {});
    a.send(MSG_SETTINGS, { rounds: 3 });
    await waitFor(() => st(a).players.size === 4 && st(a).rounds === 3);
    const frames = listen<Frame>(a, MSG_FRAME);
    a.send('core:start', {});
    const weathers: string[] = [];
    for (let round = 1; round <= 3; round++) {
      await waitFor(() => st(a).phase === 'round' && st(a).round === round);
      expect(st(a).totalRounds).toBe(3);
      weathers.push(st(a).weather);
      await waitFor(() => st(a).phase !== 'round');
      if (round < 3) {
        await waitFor(() => st(a).phase === 'adBreak');
        a.send('core:adDone', {});
      }
    }
    await waitFor(() => st(a).phase === 'results');
    expect(weathers[0]).toBe('normal');
    expect(weathers[1]).not.toBe('normal');
    expect(frames.length).toBeGreaterThan(20);
    // Боты действительно двигаются.
    const first = frames[0]!.p[1]!;
    const moved = frames.some((f) =>
      f.p.some((p) => p[0] === 1 && Math.abs(p[1] - first[1]) > 0.3),
    );
    expect(moved).toBe(true);
    const total = [...st(a).players.values()].reduce((s, p) => s + p.score, 0);
    expect(total).toBeGreaterThan(0);
  }, 15000);

  it('ввод двигает барана; битые сообщения игнорируются', async () => {
    const [a, b] = (await join('long', 2)) as [R, R];
    await startRound(a);
    const before = { ...sim(a).rams[1]! };
    for (const bad of [
      null,
      'x',
      { x: 'a', y: 0, charge: false },
      { x: 1, y: 0 },
      { x: null, y: 0, charge: true },
    ]) {
      b.send(MSG_INPUT, bad);
    }
    b.send(MSG_SNOWBALL, { x: 0, y: 0 });
    b.send(MSG_SNOWBALL, { x: 'no', y: 0 });
    await pause(120);
    expect(sim(a).rams[1]!.x).toBeCloseTo(before.x);
    expect(sim(a).rams[1]!.holding).toBe(false);
    expect(sim(a).balls).toHaveLength(0);
    b.send(MSG_INPUT, { x: 100, y: 0, charge: false });
    await waitFor(() => sim(a).rams[1]!.x > before.x + 0.1);
    expect(sim(a).rams[1]!.ix).toBeCloseTo(1);
  });

  it('падение, очки столкнувшему, снежок чайки и hello', async () => {
    const [a, b, c] = (await join('long', 3)) as [R, R, R];
    await startRound(a);
    const you = listen<YouMessage>(b, MSG_YOU);
    const fx = listen<Fx>(a, MSG_FX);
    const world = sim(a);
    const ramB = world.rams[1]!;
    ramB.lastBy = 2;
    ramB.lastByAt = world.t;
    ramB.x = 50;
    await waitFor(() => st(a).falls.length === 1);
    expect([...st(a).alive]).toEqual(['A', 'C']);
    expect(st(a).lastKnocker.get('B')).toBe('C');
    expect(st(a).knocks.get('C')).toBe(1);
    await waitFor(() => you.length > 0 && fx.some((e) => e.k === 'fall'));
    expect(you.at(-1)?.snowReadyAt).toBeGreaterThan(Date.now() + 1000);

    world.rams[1]!.snowAt = 0;
    b.send(MSG_SNOWBALL, { x: 0, y: 0 });
    await waitFor(() => world.balls.length === 1);
    await waitFor(() => fx.some((e) => e.k === 'splat' && e.a === 1));
    b.send(MSG_HELLO, {});
    const seen = you.length;
    await waitFor(() => you.length > seen);
    expect(you.at(-1)?.round).toBe(1);

    world.rams[2]!.lastByAt = -100;
    world.rams[2]!.x = 50;
    await waitFor(() => st(a).phase === 'roundEnd', 2000);
    expect(['A', 'B', 'C'].map((id) => st(a).players.get(id)?.roundScore)).toEqual([4, 0, 2]);
    void c;
  });

  it('настройки меняет только хост и только из списка', async () => {
    const [a, b] = (await join('fast', 2)) as [R, R];
    b.send(MSG_SETTINGS, { rounds: 7 });
    a.send(MSG_SETTINGS, { rounds: 4 });
    a.send(MSG_SETTINGS, null);
    await pause(80);
    expect(st(a).rounds).toBe(5);
    a.send(MSG_SETTINGS, { rounds: 7 });
    await waitFor(() => st(a).rounds === 7);
  });

  it('отключённый баран стоит без ввода, после возврата всё на месте', async () => {
    const [a, b, c] = (await join('long', 3)) as [R, R, R];
    await startRound(a);
    b.send(MSG_INPUT, { x: 0, y: 0, charge: true });
    await waitFor(() => sim(a).rams[1]!.holding);
    const token = b.reconnectionToken;
    b.connection.close();
    await waitFor(() => st(a).players.get('B')?.connected === false);
    expect(sim(a).rams[1]!.holding).toBe(false);
    expect([...st(a).alive]).toContain('B');
    const back = quiet(await server.sdk.reconnect(token));
    const you = listen<YouMessage>(back, MSG_YOU);
    back.send(MSG_HELLO, {});
    await waitFor(() => you.length === 1);
    expect(you[0]).toEqual({ round: 1, snowReadyAt: 0 });
    void c;
  });

  it('8 игроков в раунде, 9-й получает отказ', async () => {
    const rooms = await join('long', 8);
    const a = rooms[0] as R;
    await expect(server.sdk.joinById(a.roomId, opts('K'))).rejects.toThrow();
    await startRound(a);
    await waitFor(() => st(a).alive.length === 8);
    expect(sim(a).rams).toHaveLength(8);
  });
});
