import { describe, expect, it } from 'vitest';
import {
  dummyTrip,
  gameConfig,
  holeAt,
  HOLES,
  MAX_POS,
  MIN_POS,
  PENGUINS,
  Round,
  scorePlayer,
  Sim,
  SPAWN_GAP,
  TUNING,
  type Control,
  type Tuning,
} from '../shared/index.js';

function seeded(seed = 1): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const manual = (): Control => ({ kind: 'manual' });
const dummy = (): Control => ({ kind: 'dummy' });
const QUIET: Tuning = { ...TUNING, musicGapMs: [1e9, 1e9] };

function run(sim: Sim, ms: number, control: (id: number) => Control = manual): void {
  for (let i = 0; i < ms; i += 50) sim.step(50, control);
}

describe('очки', () => {
  it('пример из SPEC: A — 2 рыбы, поймал B, дожил = 5; B — 3 рыбы, пойман = 3', () => {
    expect(scorePlayer({ fish: 2, catches: 1, caught: false })).toBe(5);
    expect(scorePlayer({ fish: 3, catches: 0, caught: true })).toBe(3);
  });

  it('все 4 рыбы дают ещё +3', () => {
    expect(scorePlayer({ fish: 4, catches: 0, caught: false })).toBe(8);
  });
});

describe('мир', () => {
  it('config по SPEC', () => {
    expect(gameConfig).toMatchObject({ rounds: 5, roundMs: 100000, maxBots: 7, maxPlayers: 8 });
  });

  it('32 пингвина внутри поля с шагом не меньше 0.9', () => {
    const sim = new Sim(seeded());
    expect(sim.penguins).toHaveLength(PENGUINS);
    for (const [i, a] of sim.penguins.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(MIN_POS);
      expect(a.y).toBeLessThanOrEqual(MAX_POS);
      for (const b of sim.penguins.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(SPAWN_GAP);
      }
    }
  });

  it('игрок и болванчик идут с одинаковой скоростью 1.3 и останавливаются в цели', () => {
    const sim = new Sim(seeded(), QUIET);
    const before = sim.penguins.map((p) => ({ x: p.x, y: p.y }));
    sim.moveTo(0, -100, -100);
    run(sim, 1000, (id) => (id === 0 ? { kind: 'manual' } : { kind: 'dummy' }));
    const moved = sim.penguins.map((p, i) => Math.hypot(p.x - before[i]!.x, p.y - before[i]!.y));
    expect(Math.max(...moved)).toBeLessThanOrEqual(1.3 + 1e-9);
    expect(moved[0]).toBeCloseTo(Math.min(1.3, Math.hypot(before[0]!.x - 0.4, before[0]!.y - 0.4)));
    run(sim, 20000);
    expect(sim.penguins[0]).toMatchObject({ x: MIN_POS, y: MIN_POS, target: null });
  });

  it('болванчики бродят внутри поля, часть походов — к лункам', () => {
    const rnd = seeded(7);
    let nearHole = 0;
    for (let i = 0; i < 1000; i++) {
      const t = dummyTrip(rnd, { x: 6, y: 6 }, TUNING);
      expect(t.x).toBeGreaterThanOrEqual(MIN_POS);
      expect(t.x).toBeLessThanOrEqual(MAX_POS);
      if (HOLES.some((h) => Math.hypot(t.x - h.x, t.y - h.y) <= 1.31)) nearHole++;
    }
    expect(nearHole).toBeGreaterThan(250);
  });

  it('музыка: болванчики замирают за 0.7 с и стоят до конца, игрок идёт дальше', () => {
    const sim = new Sim(seeded(3), { ...TUNING, musicGapMs: [6000, 6000] });
    const control = (id: number): Control => (id === 0 ? manual() : dummy());
    const p = sim.penguins[0]!;
    sim.moveTo(0, p.x < 6 ? 11 : 1, p.y);
    run(sim, 6000, control);
    expect(sim.frozen).toBe(true);
    run(sim, 750, control);
    const snap = sim.penguins.map((b) => b.x);
    run(sim, 2000, control);
    expect(sim.penguins.slice(1).map((b) => b.x)).toEqual(snap.slice(1));
    expect(sim.penguins[0]!.x).not.toBe(snap[0]);
    run(sim, 2500, control);
    expect(sim.penguins.slice(1).map((b) => b.x)).not.toEqual(snap.slice(1));
  });
});

describe('раунд', () => {
  const setup = (): { sim: Sim; round: Round } => {
    const sim = new Sim(seeded(5), QUIET);
    return { sim, round: new Round(sim, ['a', 'b', 'c'], seeded(9)) };
  };

  it('пингвины игроков различны', () => {
    const { round } = setup();
    const ids = [...round.seats.values()].map((s) => s.penguin);
    expect(new Set(ids).size).toBe(3);
  });

  it('снежки: разогрев, пауза, свой, лежащий, болванчик и игрок', () => {
    const { sim, round } = setup();
    const a = round.seats.get('a')!;
    const b = round.seats.get('b')!;
    const free = sim.penguins.map((_, i) => i).filter((i) => !round.ownerOf(i));
    expect(round.throwAt('a', free[0]!)).toBeNull();
    run(sim, 5000);
    expect(round.throwAt('a', a.penguin)).toBeNull();
    expect(round.throwAt('a', 99)).toBeNull();
    expect(round.throwAt('a', free[0]!)).toEqual({ kind: 'miss', id: free[0] });
    expect(round.throwAt('a', free[1]!)).toBeNull();
    run(sim, 1500);
    expect(round.throwAt('a', free[0]!)).toBeNull();
    expect(round.throwAt('a', b.penguin)).toEqual({ kind: 'catch', id: b.penguin, who: 'b' });
    expect(a.balls).toBe(1);
    expect(sim.penguins[b.penguin]!.down).toBe(true);
    // пойманный добрасывает призраком
    expect(round.throwAt('b', free[1]!)).toEqual({ kind: 'miss', id: free[1] });
    expect(round.scores()).toMatchObject({ a: 3, b: 0, c: 1 });
    expect(round.isOver(['a', 'b', 'c'])).toBe(false);
    expect(round.isOver(['a', 'b'])).toBe(true);
  });

  it('рыба: 1.5 с неподвижно в лунке, по разу на лунку, 4 рыбы — конец', () => {
    const { sim, round } = setup();
    const a = round.seats.get('a')!;
    const bird = sim.penguins[a.penguin]!;
    const all = (): boolean => true;
    for (const [i, h] of HOLES.entries()) {
      Object.assign(bird, { x: h.x, y: h.y, stillSince: sim.time, target: null });
      expect(holeAt(bird)).toBe(i);
      run(sim, 1450);
      expect(round.collectFish(all).filter((f) => f.playerId === 'a')).toEqual([]);
      run(sim, 50);
      expect(round.collectFish(all)).toContainEqual({ playerId: 'a', hole: i });
      expect(round.collectFish(all).filter((f) => f.playerId === 'a')).toEqual([]);
    }
    expect(round.isOver(['a', 'b', 'c'])).toBe(true);
  });

  it('пока идёт, рыба не засчитывается', () => {
    const { sim, round } = setup();
    const a = round.seats.get('a')!;
    Object.assign(sim.penguins[a.penguin]!, { x: 1.4, y: 2.2 });
    sim.moveTo(a.penguin, 3, 2.2);
    run(sim, 1200);
    expect(round.collectFish((id) => id === 'a')).toEqual([]);
  });
});
