import { DEFAULT_GAME_CONFIG, type GameConfig } from '@party/core/shared';

export const SLUG = 'doodle-chain';

export const gameConfig: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  slug: SLUG,
  minPlayers: 3,
  maxPlayers: 8,
  rounds: 1,
  countdownMs: 3000,
  /** Стадия write; остальные стадии — STAGE_MS. */
  roundMs: 45000,
  roundEndMs: 12000,
  idleKickSec: 600,
  maxBots: 7,
};

export const ROUND_OPTIONS = [1, 2, 3] as const;
export const LANGS = ['ru', 'kk', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(v: unknown): v is Lang {
  return (LANGS as readonly unknown[]).includes(v);
}

export const STAGE_MS = { draw: 80000, guess: 40000, show: 7000 } as const;
/** «Дальше» принимается не раньше этой паузы после открытия страницы. */
export const NEXT_GAP_MS = 1500;
export const MAX_CHAIN = 6;
export const TEXT_MAX = 60;

export const REACTIONS = ['😂', '❤️', '🤯', '👏'] as const;
export const POINTS = { reaction: 1, best: 2, fixed: 3 } as const;

export const BOT_DELAYS = {
  text: [2000, 6000],
  draw: [4000, 10000],
  react: [900, 3500],
  flip: [4000, 4000],
} as const;
