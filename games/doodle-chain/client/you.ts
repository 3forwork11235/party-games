import type { PartyClient } from '@party/core/client';
import { parseStroke, type Stroke } from '../shared/drawing.js';
import { MSG_HELLO, MSG_YOU, type YouMessage } from '../shared/messages.js';

export const HELLO_GRACE_MS = 700;
export const HELLO_GAP_MS = 2000;

type Net = Pick<PartyClient, 'onGame' | 'sendGame'>;

const strokes = (v: unknown): Stroke[] =>
  Array.isArray(v) ? v.map(parseStroke).filter((s): s is Stroke => s !== null) : [];

export function parseYou(raw: unknown): YouMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const { round, step, kind, prompt, drawing, mine } = m;
  if (typeof round !== 'number' || typeof step !== 'number') return null;
  if (kind !== 'write' && kind !== 'draw' && kind !== 'guess') return null;
  const own = (mine ?? {}) as Record<string, unknown>;
  return {
    round,
    step,
    kind,
    prompt: typeof prompt === 'string' ? prompt : '',
    drawing: Array.isArray(drawing) ? strokes(drawing) : null,
    mine: {
      text: typeof own.text === 'string' ? own.text : '',
      strokes: strokes(own.strokes),
      done: own.done === true,
    },
  };
}

export interface YouTracker {
  get(round: number, step: number): YouMessage | null;
  /** `missing` — на экране не хватает личных данных или страницы: просим `hello`. */
  sync(missing: boolean): void;
  destroy(): void;
}

export function createYouTracker(
  net: Net,
  onChange: () => void,
  now: () => number = Date.now,
): YouTracker {
  let you: YouMessage | null = null;
  let need = false;
  let lastHello = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const hello = (): void => {
    lastHello = now();
    net.sendGame(MSG_HELLO, {});
  };
  const check = (): void => {
    timer = undefined;
    if (!need) return;
    if (now() - lastHello >= HELLO_GAP_MS) hello();
    timer = setTimeout(check, HELLO_GAP_MS);
  };
  const off = net.onGame<unknown>(MSG_YOU, (raw) => {
    const next = parseYou(raw);
    if (!next) return;
    you = next;
    onChange();
  });
  hello();

  return {
    get: (round, step) => (you && you.round === round && you.step === step ? you : null),
    sync(missing) {
      need = missing;
      if (need) timer ??= setTimeout(check, HELLO_GRACE_MS);
    },
    destroy() {
      off();
      clearTimeout(timer);
    },
  };
}
