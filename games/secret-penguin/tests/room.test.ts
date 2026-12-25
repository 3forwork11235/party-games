import { boot, type ColyseusTestServer } from '@colyseus/testing';
import type { Room } from 'colyseus.js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RATE_LIMIT } from '@party/core/shared';
import { SecretPenguinRoom } from '../server/SecretPenguinRoom.js';
import {
  gameConfig,
  MSG_FRAME,
  MSG_FX,
  MSG_HELLO,
  MSG_MOVE,
  MSG_SETTINGS,
  MSG_STOP,
  MSG_THROW,
  MSG_YOU,
  TUNING,
  type FrameMessage,
  type FxMessage,
  type YouMessage,
} from '../shared/index.js';

class FastRoom extends SecretPenguinRoom {
  protected readonly gameConfig = {
    ...gameConfig,
    countdownMs: 40,
    roundMs: 5000,
    roundEndMs: 300,
    adBreakMinMs: 20,
    adBreakMaxMs: 300,
  };
  protected tuning = { ...TUNING, warmupMs: 0, throwGapMs: 100, musicGapMs: [1e9, 1e9] as const };
  protected rateLimit = { ...DEFAULT_RATE_LIMIT, capacity: 1000, refillPerSec: 1000 };
}

interface View {
  phase: string;
  round: number;
  totalRounds: number;
  rounds: number;
  down: number[];
  caught: string[];
  balls: Map<string, number>;
  reveal: Map<string, number>;
  fishTotal: Map<string, number>;
  catches: Map<string, string>;
  players: Map<string, { score: number; roundScore: number; connected: boolean }>;
  toJSON(): Record<string, unknown>;
}
type R = Room<unknown>;
const st = (r: R): View => r.state as unknown as View;
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const opts = (id: string): object => ({ playerId: id, nick: id, avatar: '\u{1F436}', lang: 'ru' });
const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];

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
  server = await boot({ initializeGameServer: (gs) => gs.define('fast', FastRoom) }, 2582);
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

interface Inbox {
  you: YouMessage[];
  frames: FrameMessage[];
  fx: FxMessage[];
}
function inbox(r: R): Inbox {
  const box: Inbox = { you: [], frames: [], fx: [] };
  r.onMessage(MSG_YOU, (m: YouMessage) => box.you.push(m));
  r.onMessage(MSG_FRAME, (m: FrameMessage) => box.frames.push(m));
  r.onMessage(MSG_FX, (m: FxMessage) => box.fx.push(m));
  return box;
}

async function join(n: number): Promise<{ rooms: R[]; boxes: Inbox[] }> {
  const first = await server.sdk.create('fast', opts('A'));
  const rooms = [first];
  const boxes = [inbox(first)];
  for (let i = 1; i < n; i++) {
    const r = await server.sdk.joinById(first.roomId, opts(NAMES[i] as string));
    rooms.push(r);
    boxes.push(inbox(r));
  }
  await waitFor(() => st(first).players.size === n);
  return { rooms, boxes };
}

async function startRound(rooms: R[], boxes: Inbox[]): Promise<void> {
  rooms[0]!.send('core:start', {});
  await waitFor(() => st(rooms[0]!).phase === 'round' && boxes.every((b) => b.you.length > 0));
}

const myId = (b: Inbox): number => b.you.at(-1)!.id;
const posOf = (b: Inbox, id: number): [number, number] => {
  const p = b.frames.at(-1)!.p[id]!;
  return [p[1], p[2]];
};

describe('SecretPenguinRoom', () => {
  it('анти-чит: общие пакеты не отличают игрока от болванчика', async () => {
    const { rooms, boxes } = await join(3);
    await startRound(rooms, boxes);
    const [a] = rooms as [R, R, R];
    a.send(MSG_MOVE, { x: 1, y: 1 });
    await pause(400);
    for (const box of boxes) {
      expect(box.you.every((y) => y.id === myId(box))).toBe(true);
      const f = box.frames.at(-1)!;
      expect(Object.keys(f).sort()).toEqual(['p', 't']);
      expect(f.p.map((e) => e[0])).toEqual([...Array(32).keys()]);
      expect(f.p.every((e) => e.length === 3)).toBe(true);
    }
    const s = st(a).toJSON();
    expect(s.reveal).toEqual({});
    expect(s.fishTotal).toEqual({});
    expect(s.down).toEqual([]);
    expect(new Set(boxes.map(myId)).size).toBe(3);
  });

  it('move и stop двигают только своего пингвина, мусор игнорируется', async () => {
    const { rooms, boxes } = await join(2);
    await startRound(rooms, boxes);
    const [a] = rooms as [R, R];
    const box = boxes[0]!;
    await waitFor(() => box.frames.length > 0);
    const id = myId(box);
    const start = posOf(box, id);
    for (const bad of [null, 5, { x: 'a', y: 1 }, { x: NaN, y: 1 }, { x: 1 }])
      a.send(MSG_MOVE, bad);
    a.send(MSG_THROW, { id: 'x' });
    a.send(MSG_THROW, { id: id });
    a.send(MSG_THROW, { id: 1.5 });
    await pause(300);
    expect(posOf(box, id)).toEqual(start);
    expect(st(a).down).toHaveLength(0);
    a.send(MSG_MOVE, { x: start[0] < 6 ? 100 : -100, y: start[1] });
    await pause(400);
    expect(posOf(box, id)[0]).not.toBe(start[0]);
    a.send(MSG_STOP, {});
    await pause(200);
    const stopped = posOf(box, id);
    await pause(300);
    expect(posOf(box, id)).toEqual(stopped);
  });

  it('промах, поимка, досрочный конец, раскрытие и очки', async () => {
    const { rooms, boxes } = await join(2);
    await startRound(rooms, boxes);
    const [a, b] = rooms as [R, R];
    const [ida, idb] = [myId(boxes[0]!), myId(boxes[1]!)];
    const dummy = [...Array(32).keys()].find((i) => i !== ida && i !== idb)!;
    a.send(MSG_THROW, { id: dummy });
    await waitFor(() => st(b).down.length === 1);
    expect(st(b).balls.get('A')).toBe(2);
    expect(boxes[1]!.fx).toContainEqual({ k: 'miss', by: 'A', id: dummy });
    await pause(150);
    a.send(MSG_THROW, { id: idb });
    await waitFor(() => st(a).phase === 'roundEnd' && st(a).reveal.size === 2);
    expect(st(a).catches.get('B')).toBe('A');
    expect(st(a).reveal.get('A')).toBe(ida);
    expect(st(a).fishTotal.size).toBe(2);
    expect(st(a).players.get('A')?.roundScore).toBeGreaterThanOrEqual(3);
    expect(boxes[1]!.you.at(-1)?.caught).toBe(true);
  });

  it('настройки меняет только хост; 9-й игрок не входит', async () => {
    const { rooms } = await join(8);
    const [a, b] = rooms as [R, R];
    b.send(MSG_SETTINGS, { rounds: 7 });
    a.send(MSG_SETTINGS, { rounds: 4 });
    a.send(MSG_SETTINGS, null);
    await pause(80);
    expect(st(a).rounds).toBe(5);
    a.send(MSG_SETTINGS, { rounds: 3 });
    await waitFor(() => st(a).rounds === 3);
    await expect(server.sdk.joinById(a.roomId, opts('I'))).rejects.toThrow();
  });

  it('переподключение: hello возвращает того же пингвина', async () => {
    const { rooms, boxes } = await join(3);
    await startRound(rooms, boxes);
    const c = rooms[2]!;
    const id = myId(boxes[2]!);
    const token = c.reconnectionToken;
    c.connection.close();
    await waitFor(() => st(rooms[0]!).players.get('C')?.connected === false);
    const back = await server.sdk.reconnect(token);
    const box = inbox(back);
    await pause(60);
    back.send(MSG_HELLO, {});
    await waitFor(() => box.you.length > 0);
    expect(box.you[0]?.id).toBe(id);
  });
});
