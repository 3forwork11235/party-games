import { collidePair } from './collide.js';
import { BONUS, PHYS, SNOW } from './config.js';
import { stepItems } from './items.js';
import { stepSnow } from './snow.js';
import { round2, worldRadius, type Ram, type World } from './world.js';

/** Намерение игрока: нормирует вектор, запоминает отпускание кнопки (даже между подшагами). */
export function setInput(ram: Ram, x: number, y: number, charge: boolean): void {
  const len = Math.hypot(x, y);
  const k = len > 1 ? 1 / len : 1;
  ram.ix = x * k;
  ram.iy = y * k;
  if (len > 1e-3) ram.ang = Math.atan2(y, x);
  if (ram.holding && !charge) ram.release = true;
  ram.holding = charge;
}

/** Убрать ввод без рывка (игрок отключился). */
export function clearInput(ram: Ram): void {
  ram.ix = ram.iy = 0;
  ram.holding = ram.release = false;
  ram.charge = 0;
}

function dash(ram: Ram): void {
  const speed = PHYS.dashBase + PHYS.dashCharge * ram.charge;
  ram.vx += Math.cos(ram.ang) * speed;
  ram.vy += Math.sin(ram.ang) * speed;
  ram.ramT = PHYS.ramSec;
  ram.cooldown = ram.pepper > 0 ? BONUS.pepperCooldown : PHYS.dashCooldown;
  ram.charge = 0;
}

function moveRam(w: World, ram: Ram, dt: number): void {
  ram.cooldown = Math.max(0, ram.cooldown - dt);
  ram.ramT = Math.max(0, ram.ramT - dt);
  ram.giant = Math.max(0, ram.giant - dt);
  ram.pepper = Math.max(0, ram.pepper - dt);
  ram.wool = Math.max(0, ram.wool - dt);
  if (ram.release) {
    ram.release = false;
    if (ram.cooldown <= 0) dash(ram);
  } else if (ram.holding && ram.cooldown <= 0) {
    ram.charge = Math.min(1, ram.charge + dt / PHYS.chargeSec);
  }
  const thrust =
    PHYS.accel *
    (ram.charge > 0 ? PHYS.chargeThrust : 1) *
    (ram.pepper > 0 ? BONUS.pepperThrust : 1);
  ram.vx += ram.ix * thrust * dt;
  ram.vy += ram.iy * thrust * dt;
  if (w.weather === 'wind') {
    ram.vx += Math.cos(w.windAng) * PHYS.windAccel * dt;
    ram.vy += Math.sin(w.windAng) * PHYS.windAccel * dt;
  }
  const friction = PHYS.damping * (w.weather === 'slick' ? PHYS.slickFriction : 1);
  const damp = Math.exp(-friction * dt);
  ram.vx *= damp;
  ram.vy *= damp;
  ram.x += ram.vx * dt;
  ram.y += ram.vy * dt;
}

function checkFalls(w: World): void {
  const r = worldRadius(w);
  w.rams.forEach((ram, i) => {
    if (!ram.alive || Math.hypot(ram.x, ram.y) <= r) return;
    ram.alive = false;
    ram.fallTick = w.tick;
    ram.snowAt = w.t + SNOW.firstDelaySec;
    clearInput(ram);
    const by = w.t - ram.lastByAt <= PHYS.creditSec ? ram.lastBy : -1;
    w.events.push({ k: 'fall', x: round2(ram.x), y: round2(ram.y), a: i, b: by });
  });
}

/** Один физический подшаг. События складываются в w.events. */
export function stepWorld(w: World, dt: number = PHYS.step): void {
  w.t += dt;
  w.tick++;
  if (w.weather === 'wind') w.windAng += ((Math.PI * 2) / PHYS.windTurnSec) * dt;
  for (const ram of w.rams) if (ram.alive) moveRam(w, ram, dt);
  for (let i = 0; i < w.rams.length; i++) {
    for (let j = i + 1; j < w.rams.length; j++) collidePair(w, i, j);
  }
  stepSnow(w);
  checkFalls(w);
  stepItems(w);
}

export const aliveCount = (w: World): number => w.rams.filter((r) => r.alive).length;
