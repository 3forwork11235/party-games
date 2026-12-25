import { PHYS } from './config.js';
import { FLAG, type Frame } from './messages.js';
import { round2, worldRadius, type Ram, type World } from './world.js';

export function ramFlags(r: Ram): number {
  return (
    (r.giant > 0 ? FLAG.giant : 0) |
    (r.pepper > 0 ? FLAG.pepper : 0) |
    (r.wool > 0 ? FLAG.wool : 0) |
    (r.ramT > 0 ? FLAG.ram : 0) |
    (r.cooldown > 0 ? FLAG.cooldown : 0)
  );
}

/** Компактный снимок мира для broadcast; now — серверное время, мс. */
export function encodeFrame(w: World, now: number): Frame {
  const wind = w.weather === 'wind' ? PHYS.windAccel : 0;
  const frame: Frame = {
    t: now,
    r: round2(worldRadius(w)),
    w: [round2(Math.cos(w.windAng) * wind), round2(Math.sin(w.windAng) * wind)],
    p: [],
    i: w.items.map((it) => [it.id, it.kind, round2(it.x), round2(it.y)]),
    s: w.balls.map((b) => [round2(b.x), round2(b.y), Math.round(now + (b.landAt - w.t) * 1000)]),
  };
  w.rams.forEach((r, i) => {
    if (!r.alive) return;
    frame.p.push([i, round2(r.x), round2(r.y), round2(r.ang), round2(r.charge), ramFlags(r)]);
  });
  return frame;
}
