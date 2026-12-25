import { PHYS } from './config.js';
import { ramMass, ramRadius, round2, type Ram, type World } from './world.js';

/** Столкновение пары: раздвигает перекрытие и обменивает импульс с учётом тарана и шерсти. */
export function collidePair(w: World, i: number, j: number): void {
  const a = w.rams[i];
  const b = w.rams[j];
  if (!a || !b || !a.alive || !b.alive) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = ramRadius(a) + ramRadius(b);
  if (d >= min) return;
  const nx = d > 1e-6 ? dx / d : 1;
  const ny = d > 1e-6 ? dy / d : 0;
  const invA = 1 / ramMass(a);
  const invB = 1 / ramMass(b);
  const overlap = min - d;
  const shareA = invA / (invA + invB);
  a.x -= nx * overlap * shareA;
  a.y -= ny * overlap * shareA;
  b.x += nx * overlap * (1 - shareA);
  b.y += ny * overlap * (1 - shareA);
  a.lastBy = j;
  b.lastBy = i;
  a.lastByAt = b.lastByAt = w.t;

  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (approach <= 0) return;
  const bounce = w.weather === 'bouncy' ? PHYS.bouncy : 1;
  const target = Math.max(PHYS.restitution * approach, PHYS.minBounce) * bounce;
  const impulse = (approach + target) / (invA + invB);
  const aRams = a.ramT > 0;
  const bRams = b.ramT > 0;
  const kickA =
    impulse * invA * (bRams && !aRams ? PHYS.ramBonus : 1) * absorb(a, bRams, aRams, approach);
  const kickB =
    impulse * invB * (aRams && !bRams ? PHYS.ramBonus : 1) * absorb(b, aRams, bRams, approach);
  a.vx -= nx * kickA;
  a.vy -= ny * kickA;
  b.vx += nx * kickB;
  b.vy += ny * kickB;
  if (aRams && !bRams) slow(a);
  if (bRams && !aRams) slow(b);
  // Один рывок — один удар.
  a.ramT = b.ramT = 0;
  if (approach > 0.8) {
    w.events.push({
      k: 'hit',
      x: round2(a.x + nx * ramRadius(a)),
      y: round2(a.y + ny * ramRadius(a)),
      a: i,
      b: j,
      f: round2(approach * (aRams || bRams ? 1.4 : 1)),
    });
  }
}

/** Шерстяной щит гасит один настоящий удар. */
function absorb(self: Ram, otherRams: boolean, selfRams: boolean, approach: number): number {
  if (self.wool <= 0 || !(otherRams || (!selfRams && approach > 3))) return 1;
  self.wool = 0;
  return PHYS.woolKeep;
}

function slow(r: Ram): void {
  r.vx *= PHYS.ramKeep;
  r.vy *= PHYS.ramKeep;
}
