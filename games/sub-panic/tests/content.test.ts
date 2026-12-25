import { describe, expect, it } from 'vitest';
import devEn from '../content/devices/en.json';
import devKk from '../content/devices/kk.json';
import devRu from '../content/devices/ru.json';
import en from '../content/en.json';
import kk from '../content/kk.json';
import ru from '../content/ru.json';
import { SUB_CATALOG } from '../shared/catalog.js';
import { KINDS } from '../shared/config.js';

type Dict = { [k: string]: string | Dict };
const UI: Record<string, Dict> = { ru, kk, en };
const DEVICES = { ru: devRu, kk: devKk, en: devEn };

function entries(d: Dict, prefix = ''): [string, string][] {
  return Object.entries(d)
    .flatMap(([k, v]): [string, string][] =>
      typeof v === 'string' ? [[`${prefix}${k}`, v]] : entries(v, `${prefix}${k}.`),
    )
    .sort(([a], [b]) => a.localeCompare(b));
}
const keys = (d: Dict): string[] => entries(d).map(([k]) => k);
const params = (s: string): string => (s.match(/\{\w+\}/g) ?? []).sort().join();

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = row;
  }
  return prev[b.length] ?? 0;
}

describe('UI-словари', () => {
  it('ключи и подстановки ru/kk/en совпадают, пустых нет', () => {
    const base = entries(en);
    for (const [lang, d] of Object.entries(UI)) {
      expect(keys(d), lang).toEqual(keys(en));
      entries(d).forEach(([k, v], i) => {
        expect(v.trim(), `${lang}.${k}`).not.toBe('');
        expect(params(v), `${lang}.${k}`).toBe(params(base[i]?.[1] ?? ''));
      });
    }
  });

  it('есть названия всех скинов', () => {
    for (const d of Object.values(UI)) {
      for (const p of SUB_CATALOG) expect(keys(d)).toContain(`shop.${p.id}`);
    }
  });
});

describe('приборы', () => {
  for (const [lang, pool] of Object.entries(DEVICES)) {
    const all = KINDS.flatMap((k) => pool[k]);

    it(`${lang}: по 30 на тип, ≤ 18 символов`, () => {
      for (const k of KINDS) expect(pool[k], k).toHaveLength(30);
      for (const name of all) {
        expect(name.length, name).toBeLessThanOrEqual(18);
        expect(name, name).toBe(name.trim());
      }
    });

    it(`${lang}: не путаются на слух (разные первые слова, расстояние ≥ 3)`, () => {
      const lower = all.map((n) => n.toLowerCase());
      const firsts = lower.map((n) => n.split(' ')[0]);
      expect(firsts.filter((w, i) => firsts.indexOf(w) !== i)).toEqual([]);
      const close: string[] = [];
      for (let i = 0; i < lower.length; i++) {
        for (let j = i + 1; j < lower.length; j++) {
          if (distance(lower[i] ?? '', lower[j] ?? '') < 3) close.push(`${lower[i]}~${lower[j]}`);
        }
      }
      expect(close).toEqual([]);
    });
  }
});
