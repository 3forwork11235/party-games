import { describe, expect, it } from 'vitest';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { RAM_CATALOG } from '../shared/catalog.js';
import { ITEM_KINDS, WEATHERS } from '../shared/config.js';

type Dict = { [k: string]: string | Dict };

function flat(d: Dict, prefix = ''): [string, string][] {
  return Object.entries(d).flatMap(([k, v]): [string, string][] =>
    typeof v === 'string' ? [[`${prefix}${k}`, v]] : flat(v, `${prefix}${k}.`),
  );
}

const params = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();
const DICTS = { ru, kk, en } as Record<string, Dict>;
const base = new Map(flat(en as Dict));

describe('словари ram-rumble', () => {
  for (const [lang, dict] of Object.entries(DICTS)) {
    it(`${lang}: те же ключи и параметры, без пустых значений`, () => {
      const map = new Map(flat(dict));
      expect([...map.keys()].sort()).toEqual([...base.keys()].sort());
      for (const [k, v] of map) {
        expect(v.trim(), k).not.toBe('');
        expect(params(v), k).toEqual(params(base.get(k) ?? ''));
      }
    });

    it(`${lang}: есть тексты погоды, бонусов и скинов`, () => {
      const keys = new Set(flat(dict).map(([k]) => k));
      for (const w of WEATHERS) {
        expect(keys).toContain(`ram.weather.${w}.name`);
        expect(keys).toContain(`ram.weather.${w}.desc`);
      }
      for (const i of ITEM_KINDS) expect(keys).toContain(`ram.item.${i}`);
      for (const p of RAM_CATALOG) expect(keys).toContain(`shop.${p.id}`);
      expect(keys).toContain('game.title');
    });
  }
});
