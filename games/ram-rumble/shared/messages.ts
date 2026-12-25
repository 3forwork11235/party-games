/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'ram-rumble:settings': { rounds: number };
  'ram-rumble:input': { x: number; y: number; charge: boolean };
  'ram-rumble:snowball': { x: number; y: number };
  'ram-rumble:hello': Record<string, never>;
}

export const MSG_SETTINGS = 'ram-rumble:settings';
export const MSG_INPUT = 'ram-rumble:input';
export const MSG_SNOWBALL = 'ram-rumble:snowball';
export const MSG_HELLO = 'ram-rumble:hello';
/** Сервер → клиент. */
export const MSG_YOU = 'ram-rumble:you';
export const MSG_FRAME = 'ram-rumble:frame';
export const MSG_FX = 'ram-rumble:fx';

/** Личное: snowReadyAt — серверное время, с которого можно бросить снежок (0 — ещё на льду). */
export interface YouMessage {
  round: number;
  snowReadyAt: number;
}

/** [idx, x, y, ang, charge, flags] */
export type RamTuple = [number, number, number, number, number, number];
/** [id, kind, x, y] */
export type ItemTuple = [number, number, number, number];
/** [x, y, landsAt] */
export type BallTuple = [number, number, number];

export interface Frame {
  t: number;
  r: number;
  w: [number, number];
  p: RamTuple[];
  i: ItemTuple[];
  s: BallTuple[];
}

export const FLAG = { giant: 1, pepper: 2, wool: 4, ram: 8, cooldown: 16 } as const;

export interface Fx {
  k: 'hit' | 'fall' | 'pick' | 'splat';
  x: number;
  y: number;
  /** hit: бараны a и b; fall: a упал, b столкнул (−1 — сам); pick: a подобрал; splat: a бросил. */
  a?: number;
  b?: number;
  /** hit: скорость сближения; pick: вид бонуса; splat: сколько задело. */
  f?: number;
}
