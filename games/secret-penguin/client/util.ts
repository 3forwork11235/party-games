/** MapSchema (или Map в тестах) → обычная Map. */
export function readMap<V>(
  src: { forEach(cb: (v: V, k: string) => void): void } | undefined,
): Map<string, V> {
  const out = new Map<string, V>();
  src?.forEach((v, k) => out.set(k, v));
  return out;
}

export function listOf<T>(src: Iterable<T> | undefined): T[] {
  return src ? [...src] : [];
}

export const HOLE_COLORS = ['#ff4d5e', '#3b8cff', '#ffc93c', '#35c26b'] as const;
export const FISH_ICONS = ['🔴', '🔵', '🟡', '🟢'] as const;
