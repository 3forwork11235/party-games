import { DEFAULT_GAME_CONFIG, type GameConfig } from '@party/core/shared';

export const SLUG = 'ram-rumble';

export const gameConfig: GameConfig = {
  ...DEFAULT_GAME_CONFIG,
  slug: SLUG,
  minPlayers: 2,
  maxPlayers: 8,
  maxBots: 7,
  rounds: 5,
  countdownMs: 4000,
  roundMs: 75000,
  roundEndMs: 7000,
  idleKickSec: 300,
};

export const ROUND_OPTIONS = [3, 5, 7] as const;
export const DEFAULT_ROUNDS = 5;
/** Сколько досматривать после того, как остался ≤ 1 баран. */
export const WATCH_MS = 1200;

export const WEATHERS = ['normal', 'slick', 'wind', 'mini', 'bouncy'] as const;
export type Weather = (typeof WEATHERS)[number];

export const ITEM_KINDS = ['giant', 'pepper', 'wool'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** Физика, единицы — метры и секунды. */
export const PHYS = {
  step: 1 / 60,
  radius: 0.6,
  mass: 1,
  accel: 9,
  damping: 1.6,
  slickFriction: 0.45,
  windAccel: 1.6,
  windTurnSec: 20,
  chargeSec: 0.9,
  chargeThrust: 0.35,
  dashBase: 4,
  dashCharge: 6,
  dashCooldown: 1.1,
  ramSec: 0.4,
  restitution: 0.85,
  minBounce: 2,
  bouncy: 1.5,
  ramBonus: 1.6,
  ramKeep: 0.5,
  woolKeep: 0.2,
  creditSec: 3,
} as const;

export const ICE = {
  base: 5.2,
  perPlayer: 0.35,
  miniScale: 0.75,
  holdSec: 10,
  miniHoldSec: 5,
  meltedAtSec: 60,
  minRadius: 2.2,
  startRing: 0.65,
} as const;

export const BONUS = {
  everySec: 7,
  max: 2,
  pickRadius: 0.9,
  giantMass: 2.4,
  giantRadius: 0.9,
  giantSec: 6,
  pepperSec: 5,
  pepperCooldown: 0.25,
  pepperThrust: 1.35,
  woolSec: 8,
} as const;

export const SNOW = {
  cooldownSec: 4,
  firstDelaySec: 2,
  flightSec: 0.8,
  radius: 1.5,
  impulse: 5,
} as const;

export const POINTS = { perOutlived: 1, lastAlive: 2, survivor: 1, knock: 1 } as const;
