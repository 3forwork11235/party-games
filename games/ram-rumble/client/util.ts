import type { IPlayer } from '@party/core/shared';
import type { RamRumblePublicState } from '../shared/types.js';

export const RAM_COLORS = [
  '#ff6b6b',
  '#4dabf7',
  '#ffd43b',
  '#69db7c',
  '#da77f2',
  '#ffa94d',
  '#38d9a9',
  '#f783ac',
] as const;

export function ramColor(idx: number): string {
  return RAM_COLORS[((idx % RAM_COLORS.length) + RAM_COLORS.length) % RAM_COLORS.length] as string;
}

export function listOf(src: readonly string[] | undefined): string[] {
  return src ? [...src] : [];
}

/** MapSchema или Map → обычный Map (снимок). */
export function mapOf<T>(src: Map<string, T> | undefined): Map<string, T> {
  const out = new Map<string, T>();
  src?.forEach((v, k) => out.set(k, v));
  return out;
}

export function playersOf(state: RamRumblePublicState): Map<string, IPlayer> {
  return mapOf(state.players);
}
