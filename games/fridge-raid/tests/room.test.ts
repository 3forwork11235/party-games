import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MSG_CHOOSE, MSG_HELLO, MSG_SETTINGS, MSG_YOU } from '../shared/index.js';
import {
  FastRoom,
  RIGGED_CODES,
  RiggedRoom,
  at,
  join,
  opts,
  pause,
  st,
  waitFor,
  type R,
} from './harness.js';

let server: ColyseusTestServer;
beforeAll(async () => {
  server = await boot(
    {
      initializeGameServer: (gs) => {
        gs.define('fast', FastRoom);
        gs.define('rigged', RiggedRoom);
      },
    },
    2586,
  );
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

const choose = (r: R, action: unknown): void => r.send(MSG_CHOOSE, { action });

describe('FridgeRaidRoom', () => {
  it('ночь: делёж, тайные решения, «Хвать!», бабушка', async () => {
    const [a, b, c] = (await join(server, 'rigged', 3)) as [R, R, R];
    a.send('core:start', {});
    await at(a, 'draw', 1);
    await at(a, 'decide', 1);
    expect([...st(a).cards]).toEqual(RIGGED_CODES.slice(0, 1));
    expect([st(a).bags.get('A'), st(a).crumbs]).toEqual([2, 1]);

    choose(a, 'leave');
    choose(b, 'grab');
    await waitFor(() => st(a).chosen.length === 2);
    expect(st(a).actions.size).toBe(0);
    expect(st(a).grabUsed.length).toBe(0);
    choose(c, 'stay');
    await at(a, 'reveal', 1);
    expect(st(a).actions.get('A')).toBe('leave');
    expect(st(a).actions.get('B')).toBe('grab');
    expect([...st(a).inside]).toEqual(['B', 'C']);
    expect(st(a).banked.get('A')).toBe(2);
    expect(st(a).bags.get('B')).toBe(3);
    expect([...st(a).grabUsed]).toEqual(['B']);

    await at(a, 'decide', 2);
    expect(st(a).actions.size).toBe(0);
    choose(a, 'stay');
    choose(b, 'grab');
    await pause(30);
    expect(st(a).chosen.length).toBe(0);
    choose(b, 'stay');
    choose(c, 'stay');
    await at(a, 'decide', 3);
    expect(st(a).cakeOnTable).toBe(true);
    choose(b, 'stay');
    choose(c, 'stay');
    await waitFor(() => st(a).woke === 'cat');
    expect(st(a).loot.get('B')).toBe(-3);
    expect(st(a).gone.get('cat')).toBe(1);
    expect(st(a).inside.length).toBe(0);
    await waitFor(() => st(a).phase === 'roundEnd');
    expect(st(a).players.get('A')?.roundScore).toBe(2);
    expect(st(a).players.get('B')?.roundScore).toBe(0);
  });

  it('чужие и битые payload игнорируются; утечек нет', async () => {
    const [a, b] = (await join(server, 'rigged', 2)) as [R, R];
    a.send('core:start', {});
    await at(a, 'draw', 1);
    expect(st(a).cards.length).toBe(0);
    choose(a, 'leave');
    await at(a, 'decide', 1);
    expect(st(a).chosen.length).toBe(0);
    for (const bad of ['run', 5, null, undefined, { x: 1 }]) choose(a, bad);
    a.send(MSG_CHOOSE, null);
    a.send(MSG_CHOOSE, 'leave');
    a.send(MSG_SETTINGS, { rounds: 7 });
    await pause(50);
    expect(st(a).chosen.length).toBe(0);
    expect(st(a).rounds).toBe(5);
    choose(a, 'leave');
    await waitFor(() => st(b).chosen.length === 1);
    expect(st(b).actions.size).toBe(0);
    const state = (b.state as { toJSON(): Record<string, unknown> }).toJSON();
    expect(state).not.toHaveProperty('deck');
    expect(JSON.stringify(state)).not.toContain('leave');
    expect(st(b).cards.length).toBe(1);
  });

  it('переподключение посреди решения: hello возвращает только своё', async () => {
    const [a, b] = (await join(server, 'rigged', 2)) as [R, R];
    a.send('core:start', {});
    await at(a, 'decide', 1);
    choose(b, 'leave');
    await waitFor(() => st(a).chosen.length === 1);
    const again = await server.sdk.joinById(a.roomId, opts('B'));
    const got: unknown[] = [];
    again.onMessage(MSG_YOU, (m: unknown) => got.push(m));
    again.onMessage('*', () => undefined);
    again.send(MSG_HELLO, {});
    await waitFor(() => got.length > 0);
    expect(got[0]).toEqual({ round: 1, step: 1, action: 'leave' });
  });

  it('отключённый на вскрытии уходит с добычей, решения остальных ускоряют стадию', async () => {
    const [a, b, c] = (await join(server, 'rigged', 3)) as [R, R, R];
    a.send('core:start', {});
    await at(a, 'decide', 1);
    choose(a, 'stay');
    choose(b, 'stay');
    await waitFor(() => st(a).chosen.length === 2);
    const t0 = Date.now();
    await c.leave(true);
    await at(a, 'reveal', 1);
    expect(Date.now() - t0).toBeLessThan(800);
    expect(st(a).actions.get('C')).toBe('leave');
    expect(st(a).banked.get('C')).toBe(3);
  });

  it('settings: только хост и только 3/5/7', async () => {
    const [a, b] = (await join(server, 'fast', 2)) as [R, R];
    b.send(MSG_SETTINGS, { rounds: 3 });
    a.send(MSG_SETTINGS, { rounds: 4 });
    a.send(MSG_SETTINGS, { rounds: '3' });
    a.send(MSG_SETTINGS, null);
    await pause(60);
    expect(st(a).rounds).toBe(5);
    a.send(MSG_SETTINGS, { rounds: 7 });
    await waitFor(() => st(a).rounds === 7);
    a.send('core:start', {});
    await waitFor(() => st(a).totalRounds === 7 && st(a).phase !== 'lobby');
  });

  it('8 игроков входят, 9-й получает отказ', async () => {
    const rooms = await join(server, 'fast', 8);
    await expect(server.sdk.joinById((rooms[0] as R).roomId, opts('K'))).rejects.toThrow();
  });
});
