import { worldRadius, type Ram, type World } from './world.js';

export interface BotBrain {
  /** Кнопка рывка зажата; отпустить при заряде chargeGoal. */
  charging: boolean;
  chargeGoal: number;
}

export interface BotInput {
  x: number;
  y: number;
  charge: boolean;
}

export const createBrain = (): BotBrain => ({ charging: false, chargeGoal: 0.5 });

const EDGE_MARGIN = 1.6;
const DASH_RANGE = 3.5;
const DASH_ANGLE = (20 * Math.PI) / 180;

const angleDiff = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function steer(angle: number, charge: boolean, rnd: () => number): BotInput {
  // Случайная ошибка прицела, чтобы бота можно было переиграть.
  const a = angle + (rnd() - 0.5) * 0.4;
  return { x: Math.cos(a), y: Math.sin(a), charge };
}

function nearest(w: World, self: Ram): Ram | null {
  let best: Ram | null = null;
  let dist = Infinity;
  for (const other of w.rams) {
    if (other === self || !other.alive) continue;
    const d = Math.hypot(other.x - self.x, other.y - self.y);
    if (d < dist) [best, dist] = [other, d];
  }
  return best;
}

/** Решение живого бота: держаться льда, зайти со стороны центра, боднуть. */
export function botThink(w: World, idx: number, brain: BotBrain, rnd: () => number): BotInput {
  const self = w.rams[idx];
  if (!self?.alive) return { x: 0, y: 0, charge: false };
  const r = worldRadius(w);
  const dist = Math.hypot(self.x, self.y);
  const home = Math.atan2(-self.y, -self.x);
  if (r - dist < EDGE_MARGIN) {
    brain.charging = false;
    return steer(home, false, rnd);
  }
  const target = nearest(w, self);
  if (!target) return { x: -self.x / r, y: -self.y / r, charge: false };
  const aim = Math.atan2(target.y - self.y, target.x - self.x);
  const gap = Math.hypot(target.x - self.x, target.y - self.y);

  if (brain.charging) {
    if (self.charge >= brain.chargeGoal || gap > DASH_RANGE * 1.5) brain.charging = false;
    return steer(aim, brain.charging, rnd);
  }
  if (gap < DASH_RANGE && self.cooldown <= 0 && angleDiff(self.ang, aim) < DASH_ANGLE) {
    if (rnd() < 0.7) {
      brain.charging = true;
      brain.chargeGoal = 0.3 + rnd() * 0.6;
      return steer(aim, true, rnd);
    }
  }
  const item = w.items.find((it) => Math.hypot(it.x - self.x, it.y - self.y) < 4);
  if (item && item.id % 2 === idx % 2 && rnd() < 0.8) {
    return steer(Math.atan2(item.y - self.y, item.x - self.x), false, rnd);
  }
  // Цель должна оказаться между ботом и краем: сначала заходим с внутренней стороны.
  const tLen = Math.hypot(target.x, target.y);
  const outward = tLen > 0.5 ? Math.atan2(target.y, target.x) : aim;
  if (angleDiff(aim, outward) < 1 || gap > 6) return steer(aim, false, rnd);
  const bx = target.x - Math.cos(outward) * 1.8;
  const by = target.y - Math.sin(outward) * 1.8;
  return steer(Math.atan2(by - self.y, bx - self.x), false, rnd);
}

/** Точка снежка бота-чайки: случайный живой баран с разбросом. */
export function botSnowTarget(w: World, rnd: () => number): { x: number; y: number } | null {
  const alive = w.rams.filter((r) => r.alive);
  const t = alive[Math.min(alive.length - 1, Math.floor(rnd() * alive.length))];
  if (!t) return null;
  return { x: t.x + (rnd() - 0.5) * 2, y: t.y + (rnd() - 0.5) * 2 };
}
