import type { ArraySchema, MapSchema } from '@colyseus/schema';

/** Приводит MapSchema к содержимому обычной Map без лишних патчей. */
export function syncMap<V>(target: MapSchema<V>, src: ReadonlyMap<string, V>): void {
  for (const key of [...target.keys()]) if (!src.has(key)) target.delete(key);
  for (const [key, value] of src) if (target.get(key) !== value) target.set(key, value);
}

export function syncList(target: ArraySchema<string>, src: readonly string[]): void {
  if (target.length === src.length && src.every((v, i) => target[i] === v)) return;
  target.clear();
  target.push(...src);
}
