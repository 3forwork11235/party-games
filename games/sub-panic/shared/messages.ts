import type { DeviceKind } from './config.js';
import type { Device, Order } from './types.js';

/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'sub-panic:settings': { rounds: number; lang: string };
  'sub-panic:act': { deviceId: string; value: number };
  'sub-panic:shout': Record<string, never>;
  'sub-panic:tap': Record<string, never>;
  'sub-panic:hold': { on: boolean };
  'sub-panic:hello': Record<string, never>;
}

export const MSG_SETTINGS = 'sub-panic:settings';
export const MSG_ACT = 'sub-panic:act';
export const MSG_SHOUT = 'sub-panic:shout';
export const MSG_TAP = 'sub-panic:tap';
export const MSG_HOLD = 'sub-panic:hold';
export const MSG_HELLO = 'sub-panic:hello';
/** Сервер → клиент: адресно `you`, всем — `shout` и `fx`. */
export const MSG_YOU = 'sub-panic:you';
export const MSG_FX = 'sub-panic:fx';

export interface YouMessage {
  round: number;
  panel: Device[];
  order: Order | null;
}

export interface ShoutMessage {
  by: string;
  kind: DeviceKind;
  name: string;
  value: number;
}

export type FxMessage =
  | { k: 'ok'; by: string; for: string }
  | { k: 'fail'; id: string; why: 'expired' | 'useless' }
  | { k: 'event'; ok: boolean }
  | { k: 'ink'; ids: string[] };
