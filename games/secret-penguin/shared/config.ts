import { DEFAULT_GAME_CONFIG, type GameConfig } from '@party/core/shared';

export const SLUG = 'secret-penguin';

export const gameConfig: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  slug: SLUG,
  minPlayers: 2,
  maxPlayers: 8,
  rounds: 5,
  countdownMs: 4000,
  roundMs: 100000,
  roundEndMs: 9000,
  idleKickSec: 300,
  maxBots: 7,
};

export const ROUND_OPTIONS = [3, 5, 7] as const;
export const DEFAULT_ROUNDS = 5;

export const FIELD = 12;
/** Пингвины (и болванчики, и игроки) ходят только в этих пределах. */
export const MIN_POS = 0.4;
export const MAX_POS = FIELD - 0.4;
export const PENGUINS = 32;
export const SPAWN_GAP = 0.9;

export interface Point {
  x: number;
  y: number;
}

/** Порядок лунок: красная, синяя, жёлтая, зелёная. */
export const HOLES: readonly Point[] = [
  { x: 2.2, y: 2.2 },
  { x: 9.8, y: 2.2 },
  { x: 2.2, y: 9.8 },
  { x: 9.8, y: 9.8 },
];
export const HOLE_RADIUS = 1;

export const POINTS = { fish: 1, allFish: 3, catch: 2, survive: 1 } as const;

export type Range = readonly [number, number];

/** Все тайминги мира; в тестах переопределяются. */
export interface Tuning {
  speed: number;
  pauseMs: Range;
  holePauseMs: Range;
  botHolePauseMs: Range;
  botHoleChance: number;
  musicGapMs: Range;
  freezeMs: number;
  reactMs: Range;
  resumeMs: Range;
  botReactMs: Range;
  botYawnChance: number;
  botYawnMs: number;
  fishMs: number;
  warmupMs: number;
  throwGapMs: number;
  botThrowMs: Range;
  botAimPlayer: number;
  balls: number;
}

export const TUNING: Tuning = {
  speed: 1.3,
  pauseMs: [600, 4000],
  holePauseMs: [1000, 4000],
  botHolePauseMs: [1600, 3000],
  botHoleChance: 0.35,
  musicGapMs: [17000, 24000],
  freezeMs: 3000,
  reactMs: [150, 700],
  resumeMs: [0, 1200],
  botReactMs: [200, 900],
  botYawnChance: 0.1,
  botYawnMs: 1300,
  fishMs: 1500,
  warmupMs: 5000,
  throwGapMs: 1500,
  botThrowMs: [15000, 35000],
  botAimPlayer: 0.25,
  balls: 3,
};
