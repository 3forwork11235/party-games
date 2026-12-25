import type { PartyClient } from '@party/core/client';
import { MSG_HELLO, MSG_YOU, type YouMessage } from '../shared/messages.js';

/** Не чаще одного `hello` за этот интервал. */
export const HELLO_GAP_MS = 2000;

type Net = Pick<PartyClient, 'onGame' | 'sendGame'>;

export function parseYou(raw: unknown): YouMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.round !== 'number' || typeof m.id !== 'number') return null;
  return {
    round: m.round,
    id: m.id,
    fish: Array.isArray(m.fish) ? m.fish.filter((x): x is number => typeof x === 'number') : [],
    balls: typeof m.balls === 'number' ? m.balls : 0,
    caught: m.caught === true,
  };
}

/** Хранит последнее `you`; если в раунде данных нет — просит их у сервера. */
export function createYouTracker(net: Net, onChange: () => void, now: () => number = Date.now) {
  let you: YouMessage | null = null;
  let lastHello = Number.NEGATIVE_INFINITY;
  const off = net.onGame<unknown>(MSG_YOU, (raw) => {
    const next = parseYou(raw);
    if (!next || (you && next.round < you.round)) return;
    you = next;
    onChange();
  });
  return {
    get: (round: number): YouMessage | null => (you && you.round === round ? you : null),
    /** Вызывать периодически. */
    sync(phase: string, round: number): void {
      if (phase !== 'round' || you?.round === round) return;
      if (now() - lastHello < HELLO_GAP_MS) return;
      lastHello = now();
      net.sendGame(MSG_HELLO, {});
    },
    destroy: off,
  };
}
