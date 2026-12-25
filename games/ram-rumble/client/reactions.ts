import { BONUS, ITEM_KINDS, PHYS } from '../shared/config.js';
import { FLAG, type Fx } from '../shared/messages.js';
import { RENDER_DELAY_MS, type RamView, type WorldView } from './interp.js';
import { ITEM_EMOJI } from './render/objects.js';
import type { Effects } from './render/particles.js';
import { sfx } from './sound.js';
import type { TFunction } from './types.js';

export interface Looks {
  color: string;
  skin?: string | undefined;
}

/** Превращает события сервера и изменения снимков в частицы, тряску и звуки. */
export function createReactions(effects: Effects, t: TFunction, looks: (idx: number) => Looks) {
  let queue: { due: number; fx: Fx }[] = [];
  const last = new Map<number, RamView>();
  const dizzy = new Map<number, number>();
  const balls = new Set<string>();
  let dustAt = 0;
  let baaAt = 0;

  function fire(fx: Fx, now: number): void {
    if (fx.k === 'hit') {
      const f = fx.f ?? 1;
      effects.burst(
        fx.x,
        fx.y,
        Math.min(20, 4 + f * 2),
        ['#fff', '#ffd43b', '#ff922b'],
        3 + f * 0.6,
      );
      effects.quake(f);
      sfx.hit(f / 9);
      if (f > 4.5) {
        for (const idx of [fx.a, fx.b]) if (idx !== undefined) dizzy.set(idx, now + 700);
        if (now - baaAt > 1800) {
          baaAt = now;
          effects.say(fx.x, fx.y, t('ram.baa'));
          sfx.baa(1.15);
        }
      }
    } else if (fx.k === 'fall') {
      const idx = fx.a ?? -1;
      const ram = last.get(idx);
      const look = looks(idx);
      const radius = ram && ram.flags & FLAG.giant ? BONUS.giantRadius : PHYS.radius;
      effects.sink({
        x: fx.x,
        y: fx.y,
        vx: (ram?.vx ?? 0) * 0.5,
        vy: (ram?.vy ?? 0) * 0.5,
        radius,
        ang: ram?.ang ?? 0,
        color: look.color,
        skin: look.skin,
      });
      effects.burst(fx.x, fx.y, 26, ['#e7f5ff', '#a5d8ff', '#fff'], 5, 0.16, 0.7);
      effects.ring(fx.x, fx.y, 2.4, 0.8);
      effects.say(fx.x, fx.y, t('ram.baaLong'));
      effects.quake(6);
      sfx.splash();
      sfx.baa(0.9 + (idx % 4) * 0.1);
    } else if (fx.k === 'pick') {
      const kind = ITEM_KINDS[fx.f ?? 0] ?? 'giant';
      effects.burst(fx.x, fx.y, 14, ['#ffd43b', '#fff'], 3);
      effects.say(fx.x, fx.y, `${ITEM_EMOJI[kind]} ${t(`ram.item.${kind}`)}`);
      sfx.pick();
    } else {
      effects.burst(fx.x, fx.y, 30, ['#fff', '#d0ebff'], 6, 0.17);
      effects.ring(fx.x, fx.y, 1.6, 0.4);
      effects.quake(fx.f ? 5 : 2);
      sfx.splat();
    }
  }

  return {
    /** Событие показываем с той же задержкой, что и кадры. */
    push(fx: Fx, now: number): void {
      queue.push({ due: now + RENDER_DELAY_MS, fx });
    },
    frame(view: WorldView, now: number): void {
      const ready = queue.filter((q) => q.due <= now);
      queue = queue.filter((q) => q.due > now);
      for (const q of ready) fire(q.fx, now);
      const dust = now - dustAt > 90;
      if (dust) dustAt = now;
      for (const ram of view.rams) {
        const prev = last.get(ram.idx);
        if (ram.flags & FLAG.ram && prev && !(prev.flags & FLAG.ram)) {
          effects.burst(ram.x, ram.y, 10, ['#fff', '#d0ebff'], 3, 0.15);
          sfx.dash();
        }
        if (dust && Math.hypot(ram.vx, ram.vy) > 2.5) {
          effects.burst(ram.x, ram.y, 2, ['rgba(255,255,255,0.9)', '#c5e8f7'], 1, 0.1, 0.35);
        }
        last.set(ram.idx, ram);
      }
      // Ключ — точка падения: landsAt чуть дрожит от кадра к кадру.
      for (const [x, y] of view.balls) {
        const key = `${x},${y}`;
        if (balls.has(key)) continue;
        balls.add(key);
        sfx.throwBall();
      }
    },
    isDizzy: (idx: number, now: number): boolean => (dizzy.get(idx) ?? 0) > now,
  };
}
