import { describe, expect, it } from 'vitest';
import {
  CAKE_POINTS,
  applyTreat,
  applyWake,
  averageTreatLeft,
  bankAll,
  botDecide,
  botDelay,
  botNerve,
  buildDeck,
  danger,
  encodeCard,
  gameConfig,
  heardNoises,
  newKitchen,
  parseCard,
  resolveStep,
  shuffle,
  type Action,
  type BotView,
} from '../shared/index.js';

const acts = (o: Record<string, Action>): Map<string, Action> => new Map(Object.entries(o));
const none = new Map<string, number>();

describe('колода', () => {
  it('31 карта; пробуждения убирают шум вида', () => {
    expect(buildDeck(none)).toHaveLength(31);
    const deck = buildDeck(new Map([['cat', 2]]));
    expect(deck).toHaveLength(29);
    expect(deck.filter((c) => c.kind === 'noise' && c.noise === 'cat')).toHaveLength(1);
  });

  it('кодирование карт обратимо, мусор — null', () => {
    for (const c of buildDeck(none)) expect(parseCard(encodeCard(c))).toEqual(c);
    expect(parseCard('n:dog')).toBeNull();
    expect(parseCard('t:x')).toBeNull();
  });

  it('shuffle не теряет карты', () => {
    let seed = 1;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out = shuffle(buildDeck(none), rnd);
    expect(out.map(encodeCard).sort()).toEqual(buildDeck(none).map(encodeCard).sort());
  });

  it('опасность — доля оставшихся повторов среди оставшихся карт', () => {
    expect(danger([], none)).toBe(0);
    expect(danger(['t:5'], none)).toBe(0);
    expect(danger(['n:cat'], none)).toBeCloseTo(2 / 30);
    expect(danger(['n:cat', 'n:pan', 't:1'], none)).toBeCloseTo(4 / 28);
    expect(danger(['n:cat'], new Map([['cat', 2]]))).toBe(0);
    expect(heardNoises(['n:cat', 'n:cat']).get('cat')).toBe(2);
  });

  it('средняя вкусняшка считается по оставшимся', () => {
    expect(averageTreatLeft([])).toBeCloseTo(124 / 15);
    expect(averageTreatLeft(['t:17'])).toBeCloseTo(107 / 14);
  });
});

describe('кухня', () => {
  it('пример из SPEC: крошки, уход и «Хвать!»', () => {
    const k = newKitchen(['A', 'B', 'C']);
    k.inside = ['A', 'C'];
    applyTreat(k, 7);
    expect([k.bags.get('A'), k.bags.get('C'), k.crumbs]).toEqual([3, 3, 1]);
    const loot = resolveStep(k, acts({ A: 'leave', C: 'grab' }));
    expect(k.banked.get('A')).toBe(3);
    expect(k.bags.get('C')).toBe(4);
    expect(k.inside).toEqual(['C']);
    expect(k.crumbs).toBe(0);
    expect(loot.get('C')).toBe(1);
  });

  it('уходящие делят крошки, остаток остаётся; торт — не им', () => {
    const k = newKitchen(['A', 'B', 'C']);
    k.crumbs = 5;
    k.cake = true;
    resolveStep(k, acts({ A: 'leave', B: 'leave' }));
    expect([k.banked.get('A'), k.banked.get('B'), k.crumbs, k.cake]).toEqual([2, 2, 1, true]);
  });

  it('торт забирает единственный уходящий', () => {
    const k = newKitchen(['A', 'B']);
    k.cake = true;
    resolveStep(k, acts({ A: 'leave' }));
    expect(k.banked.get('A')).toBe(CAKE_POINTS);
    expect(k.cake).toBe(false);
  });

  it('несколько хватающих: поровну, остаток — уходящему', () => {
    const k = newKitchen(['A', 'B', 'C']);
    k.bags.set('A', 11);
    resolveStep(k, acts({ A: 'leave', B: 'grab', C: 'grab' }));
    expect([k.banked.get('A'), k.bags.get('B'), k.bags.get('C')]).toEqual([7, 2, 2]);
  });

  it('никто не уходит — хватающий роняет половину', () => {
    const k = newKitchen(['A', 'B']);
    k.bags.set('A', 9);
    const loot = resolveStep(k, acts({ A: 'grab' }));
    expect([k.bags.get('A'), k.crumbs, loot.get('A')]).toEqual([5, 4, -4]);
  });

  it('бабушка отбирает всё, что на кухне', () => {
    const k = newKitchen(['A', 'B']);
    applyTreat(k, 9);
    k.cake = true;
    resolveStep(k, acts({ A: 'leave' }));
    const loot = applyWake(k);
    expect(loot.get('B')).toBe(-4);
    expect([k.inside.length, k.crumbs, k.cake, k.bags.get('B')]).toEqual([0, 0, false, 0]);
    expect(k.banked.get('A')).toBeGreaterThan(0);
  });

  it('колода кончилась — мешки уносятся', () => {
    const k = newKitchen(['A']);
    applyTreat(k, 9);
    bankAll(k);
    expect(k.banked.get('A')).toBe(9);
  });
});

describe('боты и конфиг', () => {
  const view: BotView = {
    bag: 10,
    inside: 2,
    danger: 0,
    share: 4,
    cake: false,
    grabUsed: true,
    nerve: 1,
  };

  it('без опасности остаётся, при большой — уходит', () => {
    expect(botDecide(view, () => 0.99)).toBe('stay');
    expect(botDecide({ ...view, danger: 0.5 }, () => 0.99)).toBe('leave');
  });

  it('хватает только с маленьким мешком, втроём и один раз', () => {
    const v = { ...view, bag: 2, inside: 3, danger: 0.3, grabUsed: false };
    expect(botDecide(v, () => 0)).toBe('grab');
    expect(botDecide({ ...v, grabUsed: true }, () => 0)).not.toBe('grab');
    expect(botDecide({ ...v, inside: 2 }, () => 0)).not.toBe('grab');
    expect(botDecide({ ...v, danger: 0.1 }, () => 0)).not.toBe('grab');
  });

  it('характер и задержка в диапазонах', () => {
    expect(botNerve(() => 0)).toBeCloseTo(0.6);
    expect(botNerve(() => 1)).toBeCloseTo(1.6);
    expect(botDelay(() => 0)).toBe(1500);
    expect(botDelay(() => 1)).toBe(6000);
  });

  it('config из SPEC', () => {
    expect(gameConfig).toMatchObject({ minPlayers: 2, maxPlayers: 8, rounds: 5, maxBots: 7 });
    expect(gameConfig.roundEndMs).toBe(8000);
  });
});
