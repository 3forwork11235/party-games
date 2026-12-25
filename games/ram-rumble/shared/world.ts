import { BONUS, PHYS, type Weather } from './config.js';
import { iceRadius, startSpots } from './ice.js';
import type { Fx } from './messages.js';

export interface Ram {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Направление взгляда, рад. */
  ang: number;
  /** Ввод, |v| ≤ 1. */
  ix: number;
  iy: number;
  holding: boolean;
  /** Кнопка отпущена, рывок сработает на ближайшем подшаге. */
  release: boolean;
  charge: number;
  cooldown: number;
  ramT: number;
  giant: number;
  pepper: number;
  wool: number;
  alive: boolean;
  fallTick: number;
  lastBy: number;
  lastByAt: number;
  /** Секунда раунда, с которой упавший может бросить снежок. */
  snowAt: number;
}

export interface Item {
  id: number;
  kind: number;
  x: number;
  y: number;
}

export interface Ball {
  by: number;
  x: number;
  y: number;
  landAt: number;
}

export interface World {
  t: number;
  tick: number;
  weather: Weather;
  windAng: number;
  rams: Ram[];
  items: Item[];
  balls: Ball[];
  nextItemAt: number;
  itemSeq: number;
  events: Fx[];
  rnd: () => number;
}

export function createRam(x: number, y: number, ang: number): Ram {
  return {
    x,
    y,
    ang,
    vx: 0,
    vy: 0,
    ix: 0,
    iy: 0,
    holding: false,
    release: false,
    charge: 0,
    cooldown: 0,
    ramT: 0,
    giant: 0,
    pepper: 0,
    wool: 0,
    alive: true,
    fallTick: -1,
    lastBy: -1,
    lastByAt: -Infinity,
    snowAt: Infinity,
  };
}

export function createWorld(n: number, weather: Weather, round: number, rnd: () => number): World {
  return {
    t: 0,
    tick: 0,
    weather,
    windAng: rnd() * Math.PI * 2,
    rams: startSpots(n, weather, round).map((s) => createRam(s.x, s.y, s.ang)),
    items: [],
    balls: [],
    nextItemAt: BONUS.everySec,
    itemSeq: 0,
    events: [],
    rnd,
  };
}

export function worldRadius(w: World): number {
  return iceRadius(w.t, w.rams.length, w.weather);
}

export const ramRadius = (r: Ram): number => (r.giant > 0 ? BONUS.giantRadius : PHYS.radius);
export const ramMass = (r: Ram): number => (r.giant > 0 ? BONUS.giantMass : PHYS.mass);

export const round2 = (v: number): number => Math.round(v * 100) / 100;
