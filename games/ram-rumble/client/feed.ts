import type { TFunction } from './types.js';

export interface FeedSource {
  falls: readonly string[];
  lastKnocker: ReadonlyMap<string, string>;
  nick(id: string): string;
}

/** Последние три падения строками «A столкнул B». */
export function feedLines(src: FeedSource, t: TFunction): string[] {
  return src.falls.slice(-3).map((id) => {
    const by = src.lastKnocker.get(id);
    return by
      ? t('ram.feed.knocked', { a: src.nick(by), b: src.nick(id) })
      : t('ram.feed.self', { b: src.nick(id) });
  });
}
