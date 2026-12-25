import { describe, expect, it } from 'vitest';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { FRIDGE_CATALOG } from '../shared/catalog.js';
import { NOISES, NOISE_EMOJI } from '../shared/config.js';

type Dict = { [k: string]: string | Dict };
const DICTS: Record<string, Dict> = { ru, kk, en };

function flat(d: Dict, prefix = ''): [string, string][] {
  return Object.entries(d).flatMap(([k, v]) =>
    typeof v === 'string' ? [[`${prefix}${k}`, v] as [string, string]] : flat(v, `${prefix}${k}.`),
  );
}
const keys = (d: Dict): string[] =>
  flat(d)
    .map(([k]) => k)
    .sort();
const params = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe('fridge-raid content', () => {
  it('ключи ru/kk/en совпадают', () => {
    expect(keys(ru as Dict)).toEqual(keys(en as Dict));
    expect(keys(kk as Dict)).toEqual(keys(en as Dict));
  });

  for (const [lang, dict] of Object.entries(DICTS)) {
    it(`${lang}: значения не пустые, шумы и скины переведены, параметры на месте`, () => {
      const map = new Map(flat(dict));
      for (const [k, v] of map) expect(v.trim(), k).not.toBe('');
      for (const n of NOISES) {
        expect(map.get(`fr.noise.${n}`), n).toBeDefined();
        expect(NOISE_EMOJI[n]).toBeTruthy();
      }
      for (const p of FRIDGE_CATALOG) expect(map.get(p.titleKey), p.id).toBeDefined();
      for (const [k, v] of flat(en as Dict)) {
        expect(params(map.get(k) ?? ''), k).toEqual(params(v));
      }
    });
  }
});
