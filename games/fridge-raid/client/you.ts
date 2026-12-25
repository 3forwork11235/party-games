import type { PartyClient } from '@party/core/client';
import { MSG_HELLO, MSG_YOU, type YouMessage } from '../shared/messages.js';

type Net = Pick<PartyClient, 'onGame' | 'sendGame'>;

export function parseYou(raw: unknown): YouMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.round !== 'number' || typeof m.step !== 'number') return null;
  return { round: m.round, step: m.step, action: typeof m.action === 'string' ? m.action : '' };
}

/** Своё решение на текущем шаге: локально сразу, после переподключения — из `you`. */
export function createYouTracker(
  net: Net,
  onChange: () => void,
): {
  get(round: number, step: number): string;
  set(round: number, step: number, action: string): void;
  destroy(): void;
} {
  let you: YouMessage = { round: 0, step: 0, action: '' };
  const off = net.onGame<unknown>(MSG_YOU, (raw) => {
    const next = parseYou(raw);
    if (!next) return;
    you = next;
    onChange();
  });
  net.sendGame(MSG_HELLO, {});
  return {
    get: (round, step) => (you.round === round && you.step === step ? you.action : ''),
    set(round, step, action) {
      you = { round, step, action };
      onChange();
    },
    destroy: off,
  };
}
