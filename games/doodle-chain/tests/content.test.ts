import { describe, expect, it } from 'vitest';
import { normalizeAnswer } from '@party/core/shared';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { DOODLE_CATALOG } from '../shared/catalog.js';
import { LANGS, TEXT_MAX } from '../shared/config.js';
import { PHRASES } from '../shared/phrases.js';

type Dict = { [k: string]: string | Dict };
const DICTS = { ru, kk, en } as Record<(typeof LANGS)[number], Dict>;

function entries(d: Dict, prefix = ''): [string, string][] {
  return Object.entries(d).flatMap(([k, v]) =>
    typeof v === 'string'
      ? [[`${prefix}${k}`, v] as [string, string]]
      : entries(v, `${prefix}${k}.`),
  );
}
const keys = (d: Dict): string[] =>
  entries(d)
    .map(([k]) => k)
    .sort();
const params = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe('словари', () => {
  it('ключи и параметры ru/kk/en совпадают, пустых нет', () => {
    const base = new Map(entries(DICTS.en));
    for (const lang of LANGS) {
      expect(keys(DICTS[lang]), lang).toEqual(keys(DICTS.en));
      for (const [k, v] of entries(DICTS[lang])) {
        expect(v.trim(), k).not.toBe('');
        expect(params(v), `${lang}.${k}`).toEqual(params(base.get(k) ?? ''));
      }
      for (const p of DOODLE_CATALOG) expect(keys(DICTS[lang])).toContain(`shop.${p.id}`);
    }
  });
});

describe('фразы', () => {
  for (const lang of LANGS) {
    it(`${lang}: 120 коротких фраз без повторов`, () => {
      const list = PHRASES[lang];
      expect(list).toHaveLength(120);
      expect(new Set(list.map(normalizeAnswer)).size).toBe(120);
      for (const p of list) {
        const words = p.split(' ').length;
        expect(words, p).toBeGreaterThanOrEqual(2);
        expect(words, p).toBeLessThanOrEqual(5);
        expect(Array.from(p).length, p).toBeLessThanOrEqual(TEXT_MAX);
      }
    });
  }
});
