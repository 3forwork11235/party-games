import { PHYS, SNOW } from './config.js';
import { round2, worldRadius, type World } from './world.js';

/** Бросок чайки. Точка вне льдины притягивается к краю. false — рано или баран ещё жив. */
export function throwSnowball(w: World, by: number, x: number, y: number): boolean {
  const ram = w.rams[by];
  if (!ram || ram.alive || w.t < ram.snowAt) return false;
  const r = worldRadius(w);
  const d = Math.hypot(x, y);
  const k = d > r ? r / d : 1;
  ram.snowAt = w.t + SNOW.cooldownSec;
  w.balls.push({ by, x: x * k, y: y * k, landAt: w.t + SNOW.flightSec });
  return true;
}

export function stepSnow(w: World): void {
  const landed = w.balls.filter((b) => w.t >= b.landAt);
  if (landed.length === 0) return;
  w.balls = w.balls.filter((b) => w.t < b.landAt);
  for (const ball of landed) {
    let hits = 0;
    for (const ram of w.rams) {
      if (!ram.alive) continue;
      let dx = ram.x - ball.x;
      let dy = ram.y - ball.y;
      let d = Math.hypot(dx, dy);
      if (d > SNOW.radius) continue;
      if (d < 1e-6) {
        const a = w.rnd() * Math.PI * 2;
        dx = Math.cos(a);
        dy = Math.sin(a);
        d = 1;
      }
      const keep = ram.wool > 0 ? PHYS.woolKeep : 1;
      ram.wool = 0;
      ram.vx += (dx / d) * SNOW.impulse * keep;
      ram.vy += (dy / d) * SNOW.impulse * keep;
      ram.lastBy = ball.by;
      ram.lastByAt = w.t;
      hits++;
    }
    w.events.push({ k: 'splat', x: round2(ball.x), y: round2(ball.y), a: ball.by, f: hits });
  }
}
