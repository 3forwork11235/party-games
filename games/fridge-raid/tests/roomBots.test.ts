import { boot, type ColyseusTestServer } from '@colyseus/testing';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { MSG_CHOOSE, MSG_SETTINGS } from '../shared/index.js';
import { FastRoom, join, st, waitFor, type R } from './harness.js';

let server: ColyseusTestServer;
beforeAll(async () => {
  server = await boot({ initializeGameServer: (gs) => gs.define('bots', FastRoom) }, 2587);
});
afterAll(async () => server.shutdown());
afterEach(async () => server.cleanup());

describe('FridgeRaidRoom: боты', () => {
  it('1 человек + 3 бота проходят партию до results', async () => {
    const [a] = (await join(server, 'bots', 1)) as [R];
    for (let i = 0; i < 3; i++) a.send('core:addBot', {});
    await waitFor(() => st(a).players.size === 4);
    a.send(MSG_SETTINGS, { rounds: 3 });
    await waitFor(() => st(a).rounds === 3);
    let answered = '';
    a.onStateChange(() => {
      const s = st(a);
      const key = `${s.round}:${s.step}`;
      if (s.phase === 'round' && s.stage === 'decide' && key !== answered) {
        answered = key;
        a.send(MSG_CHOOSE, { action: s.step >= 4 ? 'leave' : 'stay' });
      }
      if (s.phase === 'adBreak' && answered !== `ad${s.round}`) {
        answered = `ad${s.round}`;
        a.send('core:adDone', {});
      }
    });
    a.send('core:start', {});
    await waitFor(() => st(a).phase === 'results', 30000);
    expect(st(a).round).toBe(3);
  }, 40000);
});
