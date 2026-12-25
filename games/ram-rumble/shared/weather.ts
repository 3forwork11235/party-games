import { WEATHERS, type Weather } from './config.js';

export function isWeather(v: unknown): v is Weather {
  return typeof v === 'string' && (WEATHERS as readonly string[]).includes(v);
}

/** Случайная погода без повтора подряд; первый раунд всегда обычный. */
export function nextWeather(prev: Weather | null, rnd: () => number): Weather {
  if (prev === null) return 'normal';
  const pool = WEATHERS.filter((w) => w !== prev);
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))] ?? 'normal';
}

export const WEATHER_EMOJI: Record<Weather, string> = {
  normal: '🧊',
  slick: '⛸️',
  wind: '🌬️',
  mini: '🤏',
  bouncy: '🏀',
};
