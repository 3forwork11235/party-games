import type { PartyClient } from '@party/core/client';
import { MSG_HELLO, MSG_YOU, type YouMessage } from '../shared/messages.js';

const HELLO_GAP_MS = 1500;
type Net = Pick<PartyClient, 'onGame' | 'sendGame'>;

export interface YouTracker {
  /** Последнее `you` для погружения `round`, иначе null. */
  get(round: number): YouMessage | null;
  /** На каждом снимке: если в round нет данных — запросить у сервера. */
  sync(state: { phase: string; round: number }): void;
  destroy(): void;
}

export function parseYou(raw: unknown): YouMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<YouMessage>;
  if (typeof m.round !== 'number' || !Array.isArray(m.panel)) return null;
  return { round: m.round, panel: m.panel, order: m.order ?? null };
}

export function createYouTracker(net: Net, onChange: () => void): YouTracker {
  let you: YouMessage | null = null;
  let last: { phase: string; round: number } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const missing = (): boolean => last?.phase === 'round' && you?.round !== last.round;
  const check = (): void => {
    timer = undefined;
    if (!missing()) return;
    net.sendGame(MSG_HELLO, {});
    timer = setTimeout(check, HELLO_GAP_MS);
  };
  const off = net.onGame<unknown>(MSG_YOU, (raw) => {
    const next = parseYou(raw);
    if (!next) return;
    you = next;
    onChange();
  });

  return {
    get: (round) => (you && you.round === round ? you : null),
    sync(state) {
      last = { phase: state.phase, round: state.round };
      if (missing()) timer ??= setTimeout(check, 250);
    },
    destroy() {
      off();
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}
