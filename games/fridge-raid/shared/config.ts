import { DEFAULT_GAME_CONFIG, type GameConfig } from '@party/core/shared';

export const SLUG = 'fridge-raid';

export const gameConfig: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  slug: SLUG,
  minPlayers: 2,
  maxPlayers: 8,
  rounds: 5,
  countdownMs: 3000,
  /** Длительность первой карты ночи (= стадия draw). */
  roundMs: 4000,
  roundEndMs: 8000,
  idleKickSec: 600,
  maxBots: 7,
};

export const ROUND_OPTIONS = [3, 5, 7] as const;
export const DEFAULT_ROUNDS = 5;

/** Длительности стадий раунда, мс. */
export interface Timings {
  /** Интрига «скри-ип…» до открытия карты. */
  intrigue: number;
  draw: number;
  decide: number;
  reveal: number;
  /** Показ бабушки. */
  woke: number;
  /** Все решили — через столько вскрытие. */
  early: number;
}

export const TIMINGS: Timings = {
  intrigue: 1200,
  draw: gameConfig.roundMs,
  decide: 12000,
  reveal: 3500,
  woke: 4000,
  early: 700,
};

export const NOISES = ['cat', 'floor', 'parrot', 'phone', 'pan'] as const;
export type Noise = (typeof NOISES)[number];

export const NOISE_EMOJI: Record<Noise, string> = {
  cat: '🐈',
  floor: '🪵',
  parrot: '🦜',
  phone: '📱',
  pan: '🍳',
};

export function isNoise(v: unknown): v is Noise {
  return typeof v === 'string' && (NOISES as readonly string[]).includes(v);
}

export const TREATS = [1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17] as const;
export const NOISE_COPIES = 3;
export const CAKE_POINTS = 10;
/** С этой опасности (в долях) клиент включает сердцебиение. */
export const HEARTBEAT_DANGER = 0.35;

export const ACTIONS = ['stay', 'leave', 'grab'] as const;
export type Action = (typeof ACTIONS)[number];

export function isAction(v: unknown): v is Action {
  return typeof v === 'string' && (ACTIONS as readonly string[]).includes(v);
}

export const STAGES = ['draw', 'decide', 'reveal'] as const;
export type Stage = (typeof STAGES)[number];

/** Задержка решения бота, мс [min, max]. */
export const BOT_DELAY_MS = [1500, 6000] as const;
