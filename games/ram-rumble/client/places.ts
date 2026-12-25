export interface Place {
  id: string;
  place: number;
  reason: 'survived' | 'knocked' | 'self';
  /** Кто столкнул ('' — никто). */
  by: string;
  knocks: number;
}

export interface PlacesSource {
  order: readonly string[];
  alive: readonly string[];
  falls: readonly string[];
  lastKnocker: ReadonlyMap<string, string>;
  knocks: ReadonlyMap<string, number>;
}

/** Места раунда: сначала выстоявшие, затем упавшие от последнего к первому. */
export function buildPlaces(src: PlacesSource): Place[] {
  const survivors = src.order.filter((id) => src.alive.includes(id));
  const fallen = [...src.falls].reverse();
  return [...survivors, ...fallen].map((id, i) => {
    const survived = i < survivors.length;
    const by = survived ? '' : (src.lastKnocker.get(id) ?? '');
    return {
      id,
      place: survived ? 1 : i + 1,
      reason: survived ? 'survived' : by ? 'knocked' : 'self',
      by,
      knocks: src.knocks.get(id) ?? 0,
    };
  });
}
