import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room } from 'colyseus.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RATE_LIMIT } from '@party/core/shared';
import { SecretPenguinRoom } from '../server/SecretPenguinRoom.js';
import { gameConfig, MSG_FX, MSG_SETTINGS, TUNING, type FxMessage } from '../shared/index.js';

const fast = {
  ...gameConfig,
  countdownMs: 40,
  roundEndMs: 80,
  adBreakMinMs: 20,
  adBreakMaxMs: 300,
};
const limit = { ...DEFAULT_RATE_LIMIT, capacity: 1000, refillPerSec: 1000 };

class BotRoom extends SecretPenguinRoom {
  protected readonly gameConfig = { ...fast, roundMs: 700 };
  protected rateLimit = limit;
  protected tuning = {
    ...TUNING,
    warmupMs: 100,
    throwGapMs: 50,
    botThrowMs: [50, 150] as const,
    musicGapMs: [200, 300] as const,
    freezeMs: 100,
  };
}

/** Быстрый мир: боты успевают собрать все 4 рыбы. */
class FishRoom extends SecretPenguinRoom {
  protected readonly gameConfig = { ...fast, roundMs: 15000, roundEndMs: 2000 };
  protected rateLimit = limit;
  protected tuning = {
    ...TUNING,
    speed: 60,
    fishMs: 50,
    pauseMs: [20, 40] as const,
    holePauseMs: [100, 150] as const,
    botHolePauseMs: [100, 150] as const,
    botHoleChance: 1,
    botThrowMs: [1e9, 1e9] as const,
    musicGapMs: [1e9, 1e9] as const,
  };
}

interface View {
  phase: string;
  round: number;
  fishTotal: Map<string, number>;
  players: Map<string, unknown>;
}
type R = Room<unknown>;
const st = (r: R): View => r.state as unknown as View;
const opts = (id: string): object => ({ playerId: id, nick: id, avatar: '\u{1F436}', lang: 'ru' });

async function waitFor(pred: () => boolean, timeoutMs = 6000): Promise<void> {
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
    await new Promise((r) => setTimeout(r, 10));
  }
}

let server: ColyseusTestServer;
beforeAll(async () => {
  server = await boot(
    {
      initializeGameServer: (gs) => {
        gs.define('bots', BotRoom);
        gs.define('fish', FishRoom);
      },
    },
    2583,
  );
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

async function withBots(name: string, bots: number): Promise<{ a: R; fx: FxMessage[] }> {
  const a = await server.sdk.create(name, opts('A'));
  const fx: FxMessage[] = [];
  a.onMessage(MSG_FX, (m: FxMessage) => fx.push(m));
  a.onMessage('secret-penguin:frame', () => undefined);
  a.onMessage('secret-penguin:you', () => undefined);
  await waitFor(() => st(a).players.size === 1);
  for (let i = 0; i < bots; i++) a.send('core:addBot', {});
  await waitFor(() => st(a).players.size === 1 + bots);
  return { a, fx };
}

describe('SecretPenguinRoom: боты', () => {
  it('человек + 3 бота проходят партию до results, боты кидают снежки', async () => {
    const { a, fx } = await withBots('bots', 3);
    a.send(MSG_SETTINGS, { rounds: 3 });
    a.send('core:start', {});
    for (let round = 1; round <= 3; round++) {
      await waitFor(() => st(a).phase === 'round' && st(a).round === round);
      await waitFor(() => st(a).phase !== 'round');
      if (round < 3) {
        await waitFor(() => st(a).phase === 'adBreak');
        a.send('core:adDone', {});
      }
    }
    await waitFor(() => st(a).phase === 'results');
    expect(fx.some((f) => f.k === 'miss' || f.k === 'catch')).toBe(true);
  }, 30000);

  it('бот собирает 4 рыбы — раунд кончается досрочно', async () => {
    const { a, fx } = await withBots('fish', 1);
    a.send('core:start', {});
    await waitFor(() => st(a).phase === 'round');
    await waitFor(() => st(a).phase === 'roundEnd' && st(a).fishTotal.size === 2, 12000);
    expect([...st(a).fishTotal.values()]).toContain(4);
    expect(fx.filter((f) => f.k === 'fish').length).toBeGreaterThanOrEqual(4);
  }, 20000);
});
