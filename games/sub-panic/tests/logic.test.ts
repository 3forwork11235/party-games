import { describe, expect, it } from 'vitest';
import en from '../content/devices/en.json';
import { BOT_TIMING, BotBrain } from '../server/bots.js';
import {
  DEFAULT_TUNING,
  Dive,
  KINDS,
  buildPanels,
  creditOrder,
  divePoints,
  gameConfig,
  hullPenalty,
  isValidValue,
  orderMs,
  orderValue,
  outcomeOf,
  panelSize,
  progressStep,
  type ActiveOrder,
  type Tuning,
} from '../shared/index.js';

function seeded(seed = 7): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const NO_EVENTS: Tuning = { ...DEFAULT_TUNING, eventFirst: [1e9, 1e9] };

function makeDive(ids: string[], tuning: Tuning = NO_EVENTS, dive = 1, seed = 7): Dive {
  return new Dive({
    dive,
    players: ids,
    connected: ids,
    bots: () => false,
    pool: en,
    rnd: seeded(seed),
    now: 0,
    durationMs: 75000,
    tuning,
  });
}

/** Выполнить команду руками хозяина пульта. */
function fulfil(d: Dive, o: ActiveOrder, now: number): void {
  const value = o.kind === 'toggle' || o.kind === 'slider' ? o.value : 1;
  const device = d.panel(o.owner).find((x) => x.id === o.deviceId);
  const times = o.kind === 'crank' ? 5 - (device?.value ?? 0) : 1;
  for (let i = 0; i < times; i++) d.act(o.owner, o.deviceId, value, now);
}

describe('правила', () => {
  it('конфиг и формулы', () => {
    expect(gameConfig).toMatchObject({ minPlayers: 2, maxPlayers: 8, rounds: 5, maxBots: 7 });
    expect([1, 2, 3, 4, 5, 7].map(panelSize)).toEqual([4, 4, 5, 5, 6, 6]);
    expect([1, 2, 5, 7].map(orderMs)).toEqual([15000, 13500, 9000, 8000]);
    expect(progressStep(2)).toBeCloseTo(100 / 16);
    expect(hullPenalty(3)).toBeCloseTo(100 / 14);
    expect(outcomeOf(70, 1)).toBe('win');
    expect(outcomeOf(69, 1)).toBe('late');
    expect(outcomeOf(99, 0)).toBe('sunk');
  });

  it('пульты: ≥ 3 типов, названия не повторяются даже для 8 игроков', () => {
    for (let seed = 1; seed < 40; seed++) {
      const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const panels = buildPanels(ids, 7, en, seeded(seed));
      const all = [...panels.values()].flat();
      expect(all).toHaveLength(48);
      expect(new Set(all.map((d) => d.name)).size).toBe(48);
      for (const p of panels.values()) {
        expect(new Set(p.map((d) => d.kind)).size).toBeGreaterThanOrEqual(3);
        expect(p.every((d) => (KINDS as readonly string[]).includes(d.kind))).toBe(true);
      }
    }
  });

  it('значения команд и проверка payload', () => {
    const rnd = seeded();
    for (let i = 0; i < 50; i++) {
      const v = orderValue({ id: 'x', kind: 'slider', name: 'n', value: 2 }, rnd);
      expect(v).not.toBe(2);
      expect(isValidValue('slider', v)).toBe(true);
    }
    expect(orderValue({ id: 'x', kind: 'toggle', name: 'n', value: 1 }, rnd)).toBe(0);
    for (const bad of [5, -1, 1.5, '1', NaN, null]) expect(isValidValue('slider', bad)).toBe(false);
    expect(isValidValue('toggle', 2)).toBe(false);
    expect(isValidValue('button', 0)).toBe(false);
  });

  it('очки: пример из SPEC — чужие на моём пульте, мои у других, своя и бонус', () => {
    const points = new Map<string, number>();
    for (let i = 0; i < 3; i++) creditOrder(points, 'b', 'a');
    for (let i = 0; i < 2; i++) creditOrder(points, 'a', 'b');
    creditOrder(points, 'a', 'a');
    expect(points.get('a')).toBe(3 + 2 + 1);
    expect(points.get('b')).toBe(3 + 2);
    expect(divePoints(points, 'win', ['a', 'b', 'c'])).toEqual({ a: 11, b: 10, c: 5 });
    expect(divePoints(points, 'late', ['a', 'c'])).toEqual({ a: 6, c: 0 });
  });
});

describe('погружение', () => {
  it('у каждого одна команда, приборы не пересекаются; выполнение двигает лодку', () => {
    const d = makeDive(['a', 'b', 'c']);
    const orders = d.allOrders();
    expect(orders.map((o) => o.from).sort()).toEqual(['a', 'b', 'c']);
    expect(new Set(orders.map((o) => o.deviceId)).size).toBe(3);
    const o = orders[0] as ActiveOrder;
    fulfil(d, o, 100);
    expect(d.progress).toBeCloseTo(100 / 22);
    expect(d.hull).toBe(100);
    expect(d.order(o.from)).toBeNull();
    expect(d.done.get(o.owner)).toBe(1);
    expect(d.voiced.get(o.from)).toBe(1);
    d.step(699);
    expect(d.order(o.from)).toBeNull();
    d.step(700);
    expect(d.order(o.from)?.id).not.toBe(o.id);
  });

  it('можно пройти всё погружение до 100%', () => {
    const d = makeDive(['a', 'b']);
    for (let now = 0; now < 40000 && !d.finished(); now += 700) {
      d.step(now);
      for (const o of d.allOrders()) fulfil(d, o, now);
    }
    expect(d.finished()).toBe('win');
    expect(d.progress).toBe(100);
  });

  it('просрочка бьёт по корпусу до затопления', () => {
    const d = makeDive(['a', 'b']);
    d.step(15000);
    expect(d.hull).toBeCloseTo(100 - 2 * hullPenalty(2));
    for (let now = 16000; now < 400000; now += 1000) d.step(now);
    expect(d.finished()).toBe('sunk');
  });

  it('бесполезная кнопка: −1 не чаще раза в 0.5 с; чужой прибор не трогается', () => {
    let d = makeDive(['a', 'b'], NO_EVENTS, 5);
    let id = '';
    for (let seed = 1; !id; seed++) {
      d = makeDive(['a', 'b'], NO_EVENTS, 5, seed);
      const busy = new Set(d.allOrders().map((o) => o.deviceId));
      id = d.panel('a').find((x) => x.kind === 'button' && !busy.has(x.id))?.id ?? '';
    }
    d.act('a', id, 1, 1000);
    d.act('a', id, 1, 1200);
    expect(d.hull).toBe(99);
    d.act('a', id, 1, 1600);
    expect(d.hull).toBe(98);
    d.act('b', id, 1, 3000);
    d.act('a', 'nope', 1, 3000);
    expect(d.hull).toBe(98);
  });

  it('отключение снимает команды без штрафа и не выбирает пульт целью', () => {
    const d = makeDive(['a', 'b', 'c']);
    d.sync(['a', 'b'], 100);
    expect(d.order('c')).toBeNull();
    expect(d.allOrders().every((o) => o.owner !== 'c')).toBe(true);
    for (let now = 700; now < 4000; now += 700) {
      d.step(now);
      expect(d.allOrders().every((o) => o.owner !== 'c' && o.from !== 'c')).toBe(true);
      for (const o of d.allOrders()) fulfil(d, o, now);
    }
    expect(d.hull).toBe(100);
    d.sync(['a', 'b', 'c'], 4000);
    d.step(5000);
    expect(d.order('c')).not.toBeNull();
  });
});

describe('события', () => {
  const tuning: Tuning = { ...DEFAULT_TUNING, eventFirst: [1000, 1000], eventGap: [20000, 20000] };
  /** Погружение, где первое событие — нужного типа. */
  function withEvent(type: 'octopus' | 'tilt'): Dive {
    for (let seed = 1; seed < 200; seed++) {
      const d = makeDive(['a', 'b'], tuning, 1, seed);
      d.step(1000);
      if (d.events.active?.type === type) return d;
    }
    throw new Error('no seed');
  }

  it('осьминог: набили — без урона, таймеры команд стоят; лимит тапов', () => {
    const d = withEvent('octopus');
    const before = d.order('a')?.endsAt;
    expect(before).toBe(15000 + 6000);
    for (let i = 0; i < 30; i++) d.tap('a', 1100);
    expect(d.events.active?.count).toBe(12);
    for (let i = 0; i < 2; i++) d.tap('b', 1200);
    d.step(2000);
    expect(d.events.active).toBeNull();
    expect(d.hull).toBe(100);
    expect(d.order('a')?.endsAt).toBe(15000 + 1000);
  });

  it('крен: держат все 1 с — успех; иначе −15', () => {
    const d = withEvent('tilt');
    d.hold('a', true);
    d.hold('b', true);
    d.step(1100);
    d.step(1900);
    expect(d.events.active).not.toBeNull();
    d.step(2100);
    expect(d.events.active).toBeNull();
    expect(d.hull).toBe(100);

    const fail = withEvent('tilt');
    fail.hold('a', true);
    fail.step(7000);
    expect(fail.hull).toBe(85);
  });
});

describe('боты', () => {
  it('выполняют команды на своих пультах и кричат свои дважды', () => {
    const d = makeDive(['a', 'b']);
    const brain = new BotBrain(seeded(3), { ...BOT_TIMING, missChance: 0 });
    let shouts = 0;
    for (let now = 0; now <= 40000 && !d.finished(); now += 100) {
      for (const a of brain.step(now, d, ['a', 'b'])) {
        if (a.type === 'act') d.act(a.id, a.deviceId, a.value, now);
        else if (a.type === 'shout') shouts++;
      }
      d.step(now);
    }
    expect(d.finished()).toBe('win');
    expect(d.hull).toBe(100);
    expect(shouts).toBeGreaterThan(2);
  });
});
