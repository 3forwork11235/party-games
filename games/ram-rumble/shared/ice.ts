import { ICE, type Weather } from './config.js';

export function startRadius(n: number, weather: Weather): number {
  return (ICE.base + ICE.perPlayer * n) * (weather === 'mini' ? ICE.miniScale : 1);
}

export function meltStart(weather: Weather): number {
  return weather === 'mini' ? ICE.miniHoldSec : ICE.holdSec;
}

/** Радиус льдины на секунде t раунда. */
export function iceRadius(t: number, n: number, weather: Weather): number {
  const r0 = startRadius(n, weather);
  const hold = meltStart(weather);
  const k = Math.min(1, Math.max(0, (t - hold) / (ICE.meltedAtSec - hold)));
  return r0 + (ICE.minRadius - r0) * k;
}

export interface Spot {
  x: number;
  y: number;
  ang: number;
}

/** Старт по кругу, лицом к центру. Одинаково считается на сервере и клиенте. */
export function startSpots(n: number, weather: Weather, round: number): Spot[] {
  const ring = startRadius(n, weather) * ICE.startRing;
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / n + round * 0.7;
    return {
      x: Math.cos(a) * ring,
      y: Math.sin(a) * ring,
      ang: Math.atan2(-Math.sin(a), -Math.cos(a)),
    };
  });
}
