import type { ColyseusTestServer } from '@colyseus/testing';
import type { Room } from 'colyseus.js';
import { DEFAULT_RATE_LIMIT } from '@party/core/shared';
import { FridgeRaidRoom } from '../server/FridgeRaidRoom.js';
import { encodeCard, gameConfig, type Card, type Timings } from '../shared/index.js';

export class FastRoom extends FridgeRaidRoom {
  protected readonly gameConfig = {
    ...gameConfig,
    countdownMs: 30,
    roundMs: 120,
    roundEndMs: 100,
    adBreakMinMs: 20,
    adBreakMaxMs: 300,
  };
  protected rateLimit = { ...DEFAULT_RATE_LIMIT, capacity: 1000, refillPerSec: 1000 };
  protected timings: Timings = {
    intrigue: 30,
    draw: 120,
    decide: 2000,
    reveal: 120,
    woke: 120,
    early: 60,
  };
  protected botDelayRange = [10, 40] as const;
}

/** Колода по порядку: treat 7, кот, торт, кот (бабушка), дальше вкусняшки. */
export const RIGGED: Card[] = [
  { kind: 'treat', value: 7 },
  { kind: 'noise', noise: 'cat' },
  { kind: 'cake' },
  { kind: 'noise', noise: 'cat' },
  { kind: 'treat', value: 5 },
];
export const RIGGED_CODES = RIGGED.map(encodeCard);

export class RiggedRoom extends FastRoom {
  protected override makeDeck(): Card[] {
    return [...RIGGED].reverse();
  }
}

export interface View {
  phase: string;
  round: number;
  totalRounds: number;
  rounds: number;
  stage: string;
  step: number;
  hostId: string;
  cards: string[];
  gone: Map<string, number>;
  inside: string[];
  bags: Map<string, number>;
  banked: Map<string, number>;
  crumbs: number;
  cakeOnTable: boolean;
  chosen: string[];
  actions: Map<string, string>;
  loot: Map<string, number>;
  grabUsed: string[];
  woke: string;
  players: Map<string, { score: number; roundScore: number; connected: boolean }>;
}

export type R = Room<unknown>;
export const st = (r: R): View => r.state as unknown as View;
export const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const opts = (id: string): object => ({
  playerId: id,
  nick: id,
  avatar: '\u{1F436}',
  lang: 'ru',
});

export async function waitFor(pred: () => boolean, timeoutMs = 4000): Promise<void> {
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
    await pause(5);
  }
}

export async function join(server: ColyseusTestServer, name: string, n: number): Promise<R[]> {
  const first = await server.sdk.create(name, opts('A'));
  const rooms: R[] = [first];
  for (let i = 1; i < n; i++) {
    rooms.push(await server.sdk.joinById(first.roomId, opts('ABCDEFGHIJ'[i] as string)));
  }
  await waitFor(() => st(first).players.size === n);
  for (const r of rooms) {
    r.onMessage('*', () => undefined);
  }
  return rooms;
}

export const at = (r: R, stage: string, step: number): Promise<void> =>
  waitFor(() => st(r).phase === 'round' && st(r).stage === stage && st(r).step === step);
