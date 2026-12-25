import { normalizeAnswer } from '@party/core/shared';
import { POINTS } from './config.js';
import type { Kind } from './types.js';

export interface ScoredPage {
  kind: Kind;
  author: string;
  text?: string;
}

export const pageKey = (album: number, page: number): string => `${album}/${page}`;
export const reactionKey = (album: number, page: number, playerId: string): string =>
  `${album}/${page}/${playerId}`;

/** «альбом/страница» из ключа реакции. */
export function pageOfReaction(key: string): string {
  return key.split('/', 2).join('/');
}

export function countByPage(keys: Iterable<string>): Map<string, number> {
  const out = new Map<string, number>();
  for (const k of keys) {
    const at = pageOfReaction(k);
    out.set(at, (out.get(at) ?? 0) + 1);
  }
  return out;
}

/** Последняя догадка совпала с исходной фразой. */
export function isFixed(pages: readonly ScoredPage[]): boolean {
  const first = normalizeAnswer(pages[0]?.text ?? '');
  const guess = [...pages].reverse().find((p) => p.kind === 'guess');
  return first !== '' && !!guess && normalizeAnswer(guess.text ?? '') === first;
}

export function scoreRound(
  albums: readonly (readonly ScoredPage[])[],
  reactionKeys: Iterable<string>,
): { points: Record<string, number>; best: string[]; fixed: number[] } {
  const points: Record<string, number> = {};
  const add = (id: string | undefined, n: number): void => {
    if (id) points[id] = (points[id] ?? 0) + n;
  };
  const authorOf = (key: string): string | undefined => {
    const [a, p] = key.split('/').map(Number);
    return albums[a as number]?.[p as number]?.author;
  };
  const counts = countByPage(reactionKeys);
  for (const [key, n] of counts) add(authorOf(key), n * POINTS.reaction);
  const top = Math.max(0, ...counts.values());
  const best = top > 0 ? [...counts].filter(([, n]) => n === top).map(([k]) => k) : [];
  for (const key of best) add(authorOf(key), POINTS.best);
  const fixed: number[] = [];
  albums.forEach((pages, i) => {
    if (!isFixed(pages)) return;
    fixed.push(i);
    for (const id of new Set(pages.map((p) => p.author))) add(id, POINTS.fixed);
  });
  return { points, best, fixed };
}
