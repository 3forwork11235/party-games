import { MAX_CHAIN, ROUND_OPTIONS } from './config.js';
import type { Kind } from './types.js';

export function chainLength(players: number): number {
  return Math.max(0, Math.min(players, MAX_CHAIN));
}

export function kindOfStep(step: number): Kind {
  if (step === 0) return 'write';
  return step % 2 === 1 ? 'draw' : 'guess';
}

/** Кто заполняет страницу `step` цепочки `chain`. */
export function playerAt(order: readonly string[], chain: number, step: number): string {
  return order[(chain + step) % order.length] ?? '';
}

/** Цепочка игрока на шаге; −1 — не участвует. */
export function chainFor(order: readonly string[], playerId: string, step: number): number {
  const at = order.indexOf(playerId);
  const n = order.length;
  return at < 0 ? -1 : (((at - step) % n) + n) % n;
}

export function shuffle<T>(list: readonly T[], rnd: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function isRoundOption(v: unknown): v is (typeof ROUND_OPTIONS)[number] {
  return (ROUND_OPTIONS as readonly unknown[]).includes(v);
}

/** Выдаёт фразы без повторов, пока колода не кончится. */
export function createDeck(items: readonly string[], rnd: () => number): () => string {
  let deck: string[] = [];
  return () => {
    if (deck.length === 0) deck = shuffle(items, rnd);
    return deck.pop() ?? '';
  };
}

export function between(range: readonly [number, number], rnd: () => number): number {
  return Math.round(range[0] + rnd() * (range[1] - range[0]));
}
