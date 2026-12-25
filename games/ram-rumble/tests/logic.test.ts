import { describe, expect, it } from 'vitest';
import {
  BONUS,
  FLAG,
  PHYS,
  SNOW,
  WEATHERS,
  aliveCount,
  applyItem,
  botThink,
  createBrain,
  createRam,
  createWorld,
  encodeFrame,
  gameConfig,
  iceRadius,
  nextWeather,
  scoreRound,
  setInput,
  stepWorld,
  throwSnowball,
  worldRadius,
  type World,
} from '../shared/index.js';

const rnd = (): number => 0.5;
const run = (w: World, sec: number): void => {
  for (let i = 0; i < Math.round(sec / PHYS.step); i++) stepWorld(w);
};

/** Мир с двумя баранами в заданных точках. */
function duel(ax: number, bx: number): World {
  const w = createWorld(2, 'normal', 1, rnd);
  w.rams = [createRam(ax, 0, 0), createRam(bx, 0, Math.PI)];
  return w;
}

describe('очки', () => {
  it('пример из SPEC: C столкнул B, затем A столкнул C', () => {
    const points = scoreRound({
      order: ['A', 'B', 'C'],
      fallTicks: new Map([
        ['B', 10],
        ['C', 20],
      ]),
      knocks: new Map([
        ['C', 1],
        ['A', 1],
      ]),
    });
    expect(points).toEqual({ A: 5, B: 0, C: 2 });
  });

  it('по таймеру каждому выжившему +1', () => {
    const points = scoreRound({
      order: ['A', 'B', 'C'],
      fallTicks: new Map([['C', 5]]),
      knocks: new Map(),
    });
    expect(points).toEqual({ A: 2, B: 2, C: 0 });
  });

  it('упавшие в одном тике равны', () => {
    const points = scoreRound({
      order: ['A', 'B', 'C'],
      fallTicks: new Map([
        ['A', 3],
        ['B', 9],
        ['C', 9],
      ]),
      knocks: new Map(),
    });
    expect(points).toEqual({ A: 0, B: 2, C: 2 });
  });
});

describe('льдина и погода', () => {
  it('радиус: держится, потом тает до 2.2', () => {
    expect(iceRadius(0, 4, 'normal')).toBeCloseTo(6.6);
    expect(iceRadius(10, 4, 'normal')).toBeCloseTo(6.6);
    expect(iceRadius(35, 4, 'normal')).toBeCloseTo(4.4);
    expect(iceRadius(60, 4, 'normal')).toBeCloseTo(2.2);
    expect(iceRadius(75, 4, 'normal')).toBeCloseTo(2.2);
    expect(iceRadius(0, 4, 'mini')).toBeCloseTo(4.95);
    expect(iceRadius(7, 4, 'mini')).toBeLessThan(4.95);
  });

  it('первый раунд обычный, дальше без повторов', () => {
    expect(nextWeather(null, rnd)).toBe('normal');
    for (const w of WEATHERS) {
      for (const r of [0, 0.3, 0.6, 0.999]) expect(nextWeather(w, () => r)).not.toBe(w);
    }
  });
});

describe('физика', () => {
  it('тяга разгоняет, без неё баран скользит и тормозит', () => {
    const w = duel(-3, 3);
    setInput(w.rams[0]!, 0, 5, false);
    expect(w.rams[0]!.iy).toBeCloseTo(1);
    run(w, 0.5);
    const speed = w.rams[0]!.vy;
    expect(speed).toBeGreaterThan(2);
    setInput(w.rams[0]!, 0, 0, false);
    run(w, 0.5);
    expect(w.rams[0]!.vy).toBeGreaterThan(0.5);
    expect(w.rams[0]!.vy).toBeLessThan(speed);
  });

  it('рывок: заряд растёт, отпускание даёт импульс 4..10 и перезарядку', () => {
    const w = duel(-5, 5);
    const a = w.rams[0]!;
    setInput(a, 0, 0, true);
    run(w, 1);
    expect(a.charge).toBe(1);
    setInput(a, 0, 0, false);
    stepWorld(w);
    expect(a.vx).toBeGreaterThan(9);
    expect(a.ramT).toBeGreaterThan(0);
    expect(a.cooldown).toBeCloseTo(PHYS.dashCooldown, 1);
  });

  it('нажатие и отпускание между подшагами не теряются', () => {
    const w = duel(-5, 5);
    setInput(w.rams[0]!, 0, 0, true);
    setInput(w.rams[0]!, 0, 0, false);
    stepWorld(w);
    expect(w.rams[0]!.vx).toBeGreaterThan(3.5);
  });

  it('таран отправляет жертву дальше, чем атакующего', () => {
    const w = duel(-0.55, 0.55);
    const [a, b] = [w.rams[0]!, w.rams[1]!];
    a.vx = 8;
    a.ramT = 0.3;
    stepWorld(w);
    expect(b.vx).toBeGreaterThan(8);
    expect(Math.abs(a.vx)).toBeLessThan(2);
    expect(w.events.some((e) => e.k === 'hit')).toBe(true);
  });

  it('медленное касание всё равно расталкивает минимум на 2 м/с', () => {
    const w = duel(-0.59, 0.59);
    w.rams[0]!.vx = 0.1;
    stepWorld(w);
    expect(w.rams[1]!.vx - w.rams[0]!.vx).toBeGreaterThan(1.9);
  });

  it('шерсть гасит удар на 80% один раз', () => {
    const hit = (wool: number): number => {
      const w = duel(-0.55, 0.55);
      w.rams[0]!.vx = 8;
      w.rams[0]!.ramT = 0.3;
      w.rams[1]!.wool = wool;
      stepWorld(w);
      expect(w.rams[1]!.wool).toBe(0);
      return w.rams[1]!.vx;
    };
    expect(hit(8)).toBeCloseTo(hit(0) * PHYS.woolKeep, 1);
  });

  it('падение засчитывается последнему коснувшемуся за 3 с', () => {
    const w = duel(6.5, -3);
    const a = w.rams[0]!;
    a.lastBy = 1;
    a.lastByAt = 0;
    a.x = 20;
    stepWorld(w);
    expect(a.alive).toBe(false);
    expect(aliveCount(w)).toBe(1);
    expect(w.events).toContainEqual(expect.objectContaining({ k: 'fall', a: 0, b: 1 }));

    const later = duel(0, -3);
    later.rams[0]!.lastBy = 1;
    later.rams[0]!.lastByAt = 0;
    run(later, 3.2);
    later.rams[0]!.x = 20;
    stepWorld(later);
    expect(later.events).toContainEqual(expect.objectContaining({ k: 'fall', b: -1 }));
  });

  it('бонусы появляются раз в 7 с, не больше двух, и подбираются', () => {
    const w = duel(-3, 3);
    for (const r of w.rams) r.y = 4;
    run(w, BONUS.everySec + 0.1);
    expect(w.items).toHaveLength(1);
    const item = w.items[0]!;
    w.rams[0]!.x = item.x;
    w.rams[0]!.y = item.y;
    stepWorld(w);
    expect(w.items).toHaveLength(0);
    expect(w.events.some((e) => e.k === 'pick' && e.a === 0)).toBe(true);
    applyItem(w.rams[1]!, 0);
    expect(w.rams[1]!.giant).toBe(BONUS.giantSec);
  });

  it('кадр содержит только живых и флаги эффектов', () => {
    const w = duel(-3, 3);
    w.rams[0]!.wool = 5;
    w.rams[1]!.alive = false;
    const f = encodeFrame(w, 1000);
    expect(f.p).toHaveLength(1);
    expect(f.p[0]![5] & FLAG.wool).toBeTruthy();
    expect(f.r).toBeCloseTo(worldRadius(w), 1);
    expect(JSON.stringify(f).length).toBeLessThan(400);
  });
});

describe('чайка', () => {
  it('бросает не раньше 2 с после падения, толкает и получает зачёт', () => {
    const w = duel(20, 0);
    stepWorld(w);
    expect(throwSnowball(w, 0, 1, 0)).toBe(false);
    run(w, SNOW.firstDelaySec + 0.05);
    expect(throwSnowball(w, 0, -0.5, 0)).toBe(true);
    expect(throwSnowball(w, 0, -0.5, 0)).toBe(false);
    w.events = [];
    run(w, SNOW.flightSec + 0.05);
    const b = w.rams[1]!;
    expect(b.vx).toBeGreaterThan(3);
    expect(b.lastBy).toBe(0);
    expect(w.events.some((e) => e.k === 'splat' && e.f === 1)).toBe(true);
  });

  it('точка вне льдины притягивается к краю, живой не бросает', () => {
    const w = duel(20, 0);
    expect(throwSnowball(w, 1, 0, 0)).toBe(false);
    stepWorld(w);
    w.t = 5;
    throwSnowball(w, 0, 1000, 0);
    expect(w.balls[0]!.x).toBeCloseTo(worldRadius(w));
  });
});

describe('боты', () => {
  it('у края идут к центру', () => {
    const w = duel(6, 0);
    const input = botThink(w, 0, createBrain(), rnd);
    expect(input.x).toBeLessThan(-0.9);
  });

  it('партия из одних ботов заканчивается падениями и без улёта в бесконечность', () => {
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const w = createWorld(4, 'normal', 1, random);
    const brains = w.rams.map(createBrain);
    for (let i = 0; i < 75 * 60 && aliveCount(w) > 1; i++) {
      if (i % 9 === 0) {
        brains.forEach((brain, idx) => {
          const m = botThink(w, idx, brain, random);
          setInput(w.rams[idx]!, m.x, m.y, m.charge);
        });
      }
      stepWorld(w);
    }
    expect(aliveCount(w)).toBeLessThan(4);
    expect(w.events.some((e) => e.k === 'hit' && (e.f ?? 0) > 3)).toBe(true);
    for (const r of w.rams) expect(Number.isFinite(r.x + r.y + r.vx + r.vy)).toBe(true);
  });
});

describe('config', () => {
  it('по SPEC', () => {
    expect(gameConfig.slug).toBe('ram-rumble');
    expect(gameConfig).toMatchObject({ minPlayers: 2, maxPlayers: 8, maxBots: 7, roundMs: 75000 });
  });
});
