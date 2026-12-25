/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'secret-penguin:settings': { rounds: number };
  'secret-penguin:hello': Record<string, never>;
  'secret-penguin:move': { x: number; y: number };
  'secret-penguin:stop': Record<string, never>;
  'secret-penguin:throw': { id: number };
}

export const MSG_SETTINGS = 'secret-penguin:settings';
export const MSG_HELLO = 'secret-penguin:hello';
export const MSG_MOVE = 'secret-penguin:move';
export const MSG_STOP = 'secret-penguin:stop';
export const MSG_THROW = 'secret-penguin:throw';
/** Сервер → клиент: адресно `you`, всем — `frame` и `fx`. */
export const MSG_YOU = 'secret-penguin:you';
export const MSG_FRAME = 'secret-penguin:frame';
export const MSG_FX = 'secret-penguin:fx';

export interface YouMessage {
  round: number;
  id: number;
  fish: number[];
  balls: number;
  caught: boolean;
}

/** Все пингвины без различия игроков и болванчиков, по возрастанию id. */
export interface FrameMessage {
  t: number;
  p: [id: number, x: number, y: number][];
}

export type FxMessage =
  | { k: 'fish'; hole: number }
  | { k: 'miss'; by: string; id: number }
  | { k: 'catch'; by: string; who: string; id: number };
