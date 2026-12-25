import { describe, expect, it } from 'vitest';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { PENGUIN_CATALOG } from '../shared/catalog.js';
import { HOLES } from '../shared/config.js';

type Dict = { [k: string]: string | Dict };

function flat(d: Dict, prefix = ''): [string, string][] {
  return Object.entries(d).flatMap(([k, v]): [string, string][] =>
    typeof v === 'string' ? [[`${prefix}${k}`, v]] : flat(v, `${prefix}${k}.`),
  );
}

const DICTS = { ru, kk, en } as Record<string, Dict>;
const keys = (d: Dict): string[] =>
  flat(d)
    .map(([k]) => k)
    .sort();
const params = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe('словари', () => {
  it('ключи и параметры ru/kk/en совпадают', () => {
    const base = new Map(flat(en as Dict));
    for (const d of Object.values(DICTS)) {
      expect(keys(d)).toEqual(keys(en as Dict));
      for (const [k, v] of flat(d)) expect(params(v), k).toEqual(params(base.get(k) as string));
    }
  });

  it('нет пустых значений, есть названия скинов и строки лунок', () => {
    for (const d of Object.values(DICTS)) {
      const map = new Map(flat(d));
      for (const [k, v] of map) expect(v.trim(), k).not.toBe('');
      expect(map.has('game.title')).toBe(true);
      for (const p of PENGUIN_CATALOG) expect(map.has(`shop.${p.id}`), p.id).toBe(true);
      HOLES.forEach((_, i) => expect(map.has(`peng.feed.fish${i}`)).toBe(true));
    }
  });
});
