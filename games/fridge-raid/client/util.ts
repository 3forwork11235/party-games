import { NOISE_EMOJI, isNoise } from '../shared/config.js';

/** MapSchema → обычная Map (снимок может быть ещё неполным). */
export function readMap<V>(src: unknown): Map<string, V> {
  const out = new Map<string, V>();
  const forEach = (src as { forEach?: unknown } | undefined)?.forEach;
  if (typeof forEach === 'function') {
    (src as { forEach(cb: (v: V, k: unknown) => void): void }).forEach((v, k) => {
      out.set(String(k), v);
    });
  }
  return out;
}

export function listOf(src: readonly string[] | undefined): string[] {
  return src ? [...src] : [];
}

export function noiseEmoji(kind: string): string {
  return isNoise(kind) ? NOISE_EMOJI[kind] : '❓';
}

const FOOD: Record<number, string> = {
  1: '🍬',
  2: '🍪',
  3: '🥨',
  4: '🍩',
  5: '🥟',
  7: '🥧',
  9: '🍗',
  11: '🍕',
  13: '🍰',
  14: '🥘',
  15: '🍖',
  17: '🍯',
};

export function foodEmoji(value: number): string {
  return FOOD[value] ?? '🥪';
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}
