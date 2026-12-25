import { NOISES, NOISE_COPIES, TREATS, isNoise, type Noise } from './config.js';

export type Card =
  { kind: 'treat'; value: number } | { kind: 'noise'; noise: Noise } | { kind: 'cake' };

/** Сколько карт каждого вида убрано из колоды (после пробуждений бабушки). */
export type Gone = Pick<ReadonlyMap<string, number>, 'get'>;

export function encodeCard(c: Card): string {
  if (c.kind === 'treat') return `t:${c.value}`;
  return c.kind === 'noise' ? `n:${c.noise}` : 'cake';
}

export function parseCard(s: string): Card | null {
  if (s === 'cake') return { kind: 'cake' };
  const [head, tail] = s.split(':');
  if (head === 'n' && isNoise(tail)) return { kind: 'noise', noise: tail };
  const value = Number(tail);
  return head === 't' && Number.isInteger(value) && value > 0 ? { kind: 'treat', value } : null;
}

export function copiesOf(noise: Noise, gone: Gone): number {
  return Math.max(0, NOISE_COPIES - (gone.get(noise) ?? 0));
}

/** Свежая колода ночи (не перемешана). */
export function buildDeck(gone: Gone): Card[] {
  const deck: Card[] = TREATS.map((value) => ({ kind: 'treat', value }));
  for (const noise of NOISES) {
    for (let i = 0; i < copiesOf(noise, gone); i++) deck.push({ kind: 'noise', noise });
  }
  deck.push({ kind: 'cake' });
  return deck;
}

export function shuffle<T>(src: readonly T[], rnd: () => number): T[] {
  const out = [...src];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** Сколько раз каждый вид шума уже звучал за ночь. */
export function heardNoises(cards: readonly string[]): Map<Noise, number> {
  const out = new Map<Noise, number>();
  for (const s of cards) {
    const c = parseCard(s);
    if (c?.kind === 'noise') out.set(c.noise, (out.get(c.noise) ?? 0) + 1);
  }
  return out;
}

/** Вероятность (0..1), что бабушку разбудит следующая карта. Только по открытым данным. */
export function danger(cards: readonly string[], gone: Gone): number {
  const left = buildDeck(gone).length - cards.length;
  if (left <= 0) return 0;
  let bad = 0;
  for (const [noise, n] of heardNoises(cards)) bad += Math.max(0, copiesOf(noise, gone) - n);
  return Math.min(1, bad / left);
}

/** Средняя ценность следующей вкусняшки (по ещё не открытым). */
export function averageTreatLeft(cards: readonly string[]): number {
  const rest: number[] = [...TREATS];
  for (const s of cards) {
    const c = parseCard(s);
    if (c?.kind !== 'treat') continue;
    const i = rest.indexOf(c.value);
    if (i >= 0) rest.splice(i, 1);
  }
  return rest.length === 0 ? 0 : rest.reduce((a, b) => a + b, 0) / rest.length;
}
