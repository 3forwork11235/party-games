import { describe, expect, it } from 'vitest';
import { Outbox } from '../client/outbox.js';
import { MIN_STEP, Pen } from '../client/pen.js';
import { wrapText } from '../client/save.js';
import { PHRASES } from '../shared/phrases.js';
import {
  CHUNK_MAX,
  Drawing,
  MAX_CHUNKS,
  MAX_NUMBERS,
  chainFor,
  chainLength,
  createDeck,
  gameConfig,
  isFixed,
  kindOfStep,
  parseStroke,
  playerAt,
  scoreRound,
  toLines,
  type ScoredPage,
} from '../shared/index.js';
import { SHAPES, makeScribble } from '../shared/scribbles.js';
import { RoundData } from '../server/round.js';

const page = (kind: ScoredPage['kind'], author: string, text?: string): ScoredPage => ({
  kind,
  author,
  ...(text === undefined ? {} : { text }),
});

describe('цепочки', () => {
  it('config и длина цепочки', () => {
    expect(gameConfig).toMatchObject({ slug: 'doodle-chain', minPlayers: 3, maxBots: 7 });
    expect([3, 4, 6, 8].map(chainLength)).toEqual([3, 4, 6, 6]);
    expect([0, 1, 2, 3, 4].map(kindOfStep)).toEqual(['write', 'draw', 'guess', 'draw', 'guess']);
  });

  it('никто не видит свою цепочку дважды, каждый занят на каждом шаге', () => {
    for (let n = 3; n <= 8; n++) {
      const order = Array.from({ length: n }, (_, i) => `p${i}`);
      const L = chainLength(n);
      for (let chain = 0; chain < n; chain++) {
        const seen = new Set(Array.from({ length: L }, (_, s) => playerAt(order, chain, s)));
        expect(seen.size).toBe(L);
      }
      for (let s = 0; s < L; s++) {
        const chains = order.map((id) => chainFor(order, id, s));
        expect(new Set(chains).size).toBe(n);
        order.forEach((id, i) => expect(playerAt(order, chains[i] as number, s)).toBe(id));
      }
    }
    expect(chainFor(['a'], 'zz', 0)).toBe(-1);
  });

  it('колода не повторяется, пока не кончится', () => {
    const next = createDeck(['a', 'b', 'c'], Math.random);
    expect(new Set([next(), next(), next()]).size).toBe(3);
    expect(next()).not.toBe('');
  });

  it('RoundData: заглушки, подсказка и рисунок переходят дальше', () => {
    const data = new RoundData(['a', 'b', 'c']);
    data.texts.set('a', 'Кот');
    data.closeStep(
      0,
      () => 'заглушка',
      () => [],
    );
    expect(data.youFor('b', 1, 1, false)).toMatchObject({ kind: 'draw', prompt: 'Кот' });
    expect(data.youFor('a', 1, 1, false)?.prompt).toBe('заглушка');
    data.drawingOf('c').add({ c: 1, w: 1, p: [1, 1] });
    data.closeStep(
      1,
      () => 'x',
      () => [{ c: 2, w: 2, p: [5, 5] }],
    );
    expect(data.youFor('a', 2, 1, false)?.drawing).toEqual([
      { c: 1, w: 1, p: [1, 1], join: false },
    ]);
    expect(data.youFor('c', 2, 1, false)?.drawing?.[0]?.c).toBe(2);
    expect(data.youFor('zz', 2, 1, false)).toBeNull();
  });
});

describe('штрихи', () => {
  it('parseStroke отбрасывает мусор', () => {
    expect(parseStroke({ c: 11, w: 3, p: [0, 1000], join: true })).not.toBeNull();
    const bad: unknown[] = [
      null,
      { c: 12, w: 0, p: [1, 1] },
      { c: 0, w: 4, p: [1, 1] },
      { c: 0, w: 0, p: [] },
      { c: 0, w: 0, p: [1] },
      { c: 0, w: 0, p: [1, 1001] },
      { c: 0, w: 0, p: [1.5, 1] },
      { c: 0, w: 0, p: ['1', 1] },
      { c: 0, w: 0, p: Array(CHUNK_MAX + 2).fill(1) },
    ];
    for (const b of bad) expect(parseStroke(b)).toBeNull();
  });

  it('самое большое сообщение штриха меньше 4 КБ', () => {
    const json = JSON.stringify({ c: 11, w: 3, p: Array(CHUNK_MAX).fill(1000), join: true });
    expect(json.length).toBeLessThan(2000);
  });

  it('undo снимает линию целиком, лимиты держатся', () => {
    const d = new Drawing();
    d.add({ c: 0, w: 0, p: [1, 1] });
    d.add({ c: 0, w: 0, p: [2, 2] });
    d.add({ c: 0, w: 0, p: [3, 3], join: true });
    expect(toLines(d.chunks)).toHaveLength(2);
    d.undo();
    expect(d.chunks).toHaveLength(1);
    d.clear();
    expect(d.empty).toBe(true);
    for (let i = 0; i < MAX_CHUNKS; i++) expect(d.add({ c: 0, w: 0, p: [1, 1] })).toBe(true);
    expect(d.add({ c: 0, w: 0, p: [1, 1] })).toBe(false);
    d.clear();
    const big = { c: 0, w: 0, p: Array(CHUNK_MAX).fill(1) as number[] };
    for (let i = 0; i < MAX_NUMBERS / CHUNK_MAX; i++) expect(d.add(big)).toBe(true);
    expect(d.add({ c: 0, w: 0, p: [1, 1] })).toBe(false);
  });

  it('каракули: ≥ 14 фигур, всё проходит проверку', () => {
    expect(Object.keys(SHAPES).length).toBeGreaterThanOrEqual(14);
    for (let i = 0; i < 100; i++) {
      const d = new Drawing();
      for (const s of makeScribble(Math.random)) {
        expect(parseStroke(s)).not.toBeNull();
        expect(d.add(s)).toBe(true);
      }
      expect(d.empty).toBe(false);
    }
  });

  it('Pen прореживает точки и режет линию без потерь', () => {
    const pen = new Pen();
    pen.begin(0, 0);
    expect(pen.move(MIN_STEP - 1, 0)).toBe(false);
    for (let i = 1; i <= 200; i++) pen.move(i * 5, 0);
    const first = pen.cut();
    expect(first).toMatchObject({ join: false });
    expect(first?.p).toHaveLength(CHUNK_MAX);
    const rest = pen.end();
    expect(rest.map((s) => s.join)).toEqual([true]);
    expect((first?.p.length ?? 0) + (rest[0]?.p.length ?? 0)).toBe(402);
    expect(pen.active).toBe(false);
  });

  it('Outbox сохраняет порядок и не частит', () => {
    const sent: string[] = [];
    const box = new Outbox((type) => sent.push(type), 85);
    box.push('a', 1);
    box.push('b', 2);
    box.flush(1000);
    box.flush(1050);
    expect(sent).toEqual(['a']);
    box.flush(1085);
    expect(sent).toEqual(['a', 'b']);
    for (let i = 0; i < 100; i++) box.push('s', i);
    for (let now = 2000; now < 3000; now += 30) box.flush(now);
    expect(sent.length - 2).toBeLessThanOrEqual(12);
  });
});

describe('очки', () => {
  it('числовой пример: реакции, лучшая страница, «телефон починили»', () => {
    const albums = [
      [
        page('write', 'A', 'Кот ведёт урок'),
        page('draw', 'B'),
        page('guess', 'C', 'кот ведет урок!'),
      ],
      [page('write', 'B', 'Пицца'), page('draw', 'C'), page('guess', 'A', 'Колесо')],
    ];
    const keys = ['0/1/A', '0/1/C', '0/1/D', '1/2/B', '0/0/B'];
    const { points, best, fixed } = scoreRound(albums, keys);
    expect(best).toEqual(['0/1']);
    expect(fixed).toEqual([0]);
    // A: 1 (фраза) + 1 (догадка во 2-м) + 3 (починили) = 5
    // B: 3 реакции + 2 лучшая + 3 = 8; C: 3
    expect(points).toEqual({ A: 5, B: 8, C: 3 });
  });

  it('ничья — все лучшие; без реакций лучших нет', () => {
    const albums = [[page('write', 'A', 'x'), page('draw', 'B')]];
    expect(scoreRound(albums, ['0/0/C', '0/1/C']).points).toEqual({ A: 3, B: 3 });
    expect(scoreRound(albums, []).best).toEqual([]);
    expect(isFixed(albums[0] as ScoredPage[])).toBe(false);
  });
});

describe('PNG и фразы', () => {
  it('wrapText переносит по словам', () => {
    expect(wrapText('раз два три четыре', 8, (s) => s.length)).toEqual([
      'раз два',
      'три',
      'четыре',
    ]);
    expect(wrapText('', 8, (s) => s.length)).toEqual([]);
  });

  it('фраз хватает на 8 игроков x 3 круга', () => {
    expect(PHRASES.ru.length).toBeGreaterThanOrEqual(8 * 6 * 3 * 0.5);
  });
});
