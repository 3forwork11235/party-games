import { DEFAULT_GAME_CONFIG, type GameConfig } from '@party/core/shared';

export const SLUG = 'sub-panic';

export const gameConfig: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  slug: SLUG,
  minPlayers: 2,
  maxPlayers: 8,
  rounds: 5,
  countdownMs: 4000,
  roundMs: 75000,
  roundEndMs: 8000,
  idleKickSec: 300,
  maxBots: 7,
};

export const ROUND_OPTIONS = [3, 5, 7] as const;
export const DEFAULT_ROUNDS = 5;
export const LANGS = ['ru', 'kk', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v);
}

export const KINDS = ['button', 'toggle', 'slider', 'crank'] as const;
export type DeviceKind = (typeof KINDS)[number];

export const RULES = {
  sliderMax: 4,
  crankTaps: 5,
  foreignChance: 0.8,
  uselessGapMs: 500,
  uselessPenalty: 1,
  shoutGapMs: 3000,
  eventPenalty: 15,
  surviveProgress: 70,
  tapsPerSec: 12,
  winBonus: 5,
} as const;

/** Тайминги погружения (в тестах переопределяются). */
export interface Tuning {
  nextOrderMs: number;
  eventMs: number;
  eventFirst: readonly [number, number];
  eventGap: readonly [number, number];
  /** В конце погружения события не начинаются. */
  eventTailMs: number;
  tiltHoldMs: number;
}

export const DEFAULT_TUNING: Tuning = {
  nextOrderMs: 600,
  eventMs: 6000,
  eventFirst: [12000, 16000],
  eventGap: [16000, 22000],
  eventTailMs: 8000,
  tiltHoldMs: 1000,
};
