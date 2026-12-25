import { between, botTrip, clampPos, dummyTrip, type Rnd } from './brain.js';
import {
  HOLE_RADIUS,
  HOLES,
  MAX_POS,
  MIN_POS,
  PENGUINS,
  SPAWN_GAP,
  TUNING,
  type Point,
  type Tuning,
} from './config.js';

/** Кто управляет пингвином: человек, бот или «никто» (болванчик). */
export type Control =
  { kind: 'manual' } | { kind: 'dummy' } | { kind: 'bot'; fish: ReadonlySet<number> };

export interface Penguin extends Point {
  target: Point | null;
  down: boolean;
  /** Время симуляции, с которого стоит на месте. */
  stillSince: number;
  /** Мозг: когда выбрать новую цель и сколько стоять после прихода. */
  waitUntil: number;
  pauseAfter: number;
  /** Реакция на музыку: когда замереть (null — уже замер или не слышал). */
  reactAt: number | null;
}

export function holeAt(p: Point): number {
  return HOLES.findIndex((h) => Math.hypot(p.x - h.x, p.y - h.y) <= HOLE_RADIUS);
}

/** Случайные позиции с шагом не меньше SPAWN_GAP. */
export function spawnPoints(rnd: Rnd, n: number): Point[] {
  const out: Point[] = [];
  const span = MAX_POS - MIN_POS;
  let gap = SPAWN_GAP;
  let fails = 0;
  while (out.length < n) {
    const p = { x: MIN_POS + rnd() * span, y: MIN_POS + rnd() * span };
    if (out.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= gap)) out.push(p);
    else if (++fails > 2000) {
      gap *= 0.95;
      fails = 0;
    }
  }
  return out;
}

/** Чистая симуляция льдины одного раунда; время — в мс от старта раунда. */
export class Sim {
  readonly penguins: Penguin[];
  time = 0;
  freezeEnd = 0;
  private nextMusicAt: number;

  constructor(
    private readonly rnd: Rnd,
    readonly tuning: Tuning = TUNING,
    count = PENGUINS,
  ) {
    this.penguins = spawnPoints(rnd, count).map((p) => ({
      ...p,
      target: null,
      down: false,
      stillSince: 0,
      waitUntil: between(rnd, tuning.pauseMs),
      pauseAfter: 0,
      reactAt: null,
    }));
    this.nextMusicAt = between(rnd, tuning.musicGapMs);
  }

  get frozen(): boolean {
    return this.time < this.freezeEnd;
  }

  moveTo(id: number, x: number, y: number): void {
    const p = this.penguins[id];
    if (!p || p.down) return;
    p.target = { x: clampPos(x), y: clampPos(y) };
  }

  stop(id: number): void {
    const p = this.penguins[id];
    if (!p || !p.target) return;
    p.target = null;
    p.stillSince = this.time;
  }

  knockDown(id: number): void {
    const p = this.penguins[id];
    if (!p) return;
    this.stop(id);
    p.down = true;
  }

  /** Сколько мс пингвин стоит неподвижно. */
  stillMs(id: number): number {
    const p = this.penguins[id];
    return !p || p.target ? 0 : this.time - p.stillSince;
  }

  step(dtMs: number, control: (id: number) => Control): void {
    this.time += dtMs;
    if (this.time >= this.nextMusicAt) this.startMusic(control);
    this.penguins.forEach((p, id) => {
      if (p.down) return;
      const c = control(id);
      if (c.kind !== 'manual') this.think(p, id, c);
      this.walk(p, id, dtMs);
    });
  }

  private startMusic(control: (id: number) => Control): void {
    const t = this.tuning;
    this.freezeEnd = this.time + t.freezeMs;
    this.nextMusicAt = this.time + between(this.rnd, t.musicGapMs);
    this.penguins.forEach((p, id) => {
      const kind = control(id).kind;
      if (kind === 'manual') return;
      let react = between(this.rnd, kind === 'bot' ? t.botReactMs : t.reactMs);
      if (kind === 'bot' && this.rnd() < t.botYawnChance) {
        react = between(this.rnd, [t.botReactMs[1], t.botYawnMs]);
      }
      p.reactAt = this.time + react;
    });
  }

  private think(p: Penguin, id: number, c: Control): void {
    if (p.reactAt !== null && this.time >= p.reactAt) {
      p.reactAt = null;
      this.stop(id);
      p.waitUntil = this.freezeEnd + between(this.rnd, this.tuning.resumeMs);
      return;
    }
    if (p.target || this.frozen || this.time < p.waitUntil) return;
    const trip =
      c.kind === 'bot'
        ? botTrip(this.rnd, p, c.fish, this.tuning)
        : dummyTrip(this.rnd, p, this.tuning);
    p.target = { x: trip.x, y: trip.y };
    p.pauseAfter = trip.pauseMs;
  }

  private walk(p: Penguin, id: number, dtMs: number): void {
    if (!p.target) return;
    const dx = p.target.x - p.x;
    const dy = p.target.y - p.y;
    const dist = Math.hypot(dx, dy);
    const step = (this.tuning.speed * dtMs) / 1000;
    if (dist > step) {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      return;
    }
    p.x = p.target.x;
    p.y = p.target.y;
    this.stop(id);
    p.waitUntil = this.time + p.pauseAfter;
  }
}
