import type { Stroke } from './drawing.js';
import type { Kind } from './types.js';

/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'doodle-chain:settings': { rounds: number; lang: string };
  'doodle-chain:text': { text: string; done: boolean };
  'doodle-chain:stroke': Stroke;
  'doodle-chain:undo': Record<string, never>;
  'doodle-chain:clear': Record<string, never>;
  'doodle-chain:done': { on: boolean };
  'doodle-chain:next': Record<string, never>;
  'doodle-chain:react': { page: number; r: number };
  'doodle-chain:hello': Record<string, never>;
}

export const MSG_SETTINGS = 'doodle-chain:settings';
export const MSG_TEXT = 'doodle-chain:text';
export const MSG_STROKE = 'doodle-chain:stroke';
export const MSG_UNDO = 'doodle-chain:undo';
export const MSG_CLEAR = 'doodle-chain:clear';
export const MSG_DONE = 'doodle-chain:done';
export const MSG_NEXT = 'doodle-chain:next';
export const MSG_REACT = 'doodle-chain:react';
export const MSG_HELLO = 'doodle-chain:hello';
/** Сервер → клиент. */
export const MSG_YOU = 'doodle-chain:you';
export const MSG_PAGE = 'doodle-chain:page';
export const MSG_ALBUM = 'doodle-chain:album';

export interface YouMessage {
  round: number;
  step: number;
  kind: Kind;
  /** Фраза, которую рисуем. */
  prompt: string;
  /** Рисунок, который угадываем. */
  drawing: Stroke[] | null;
  mine: { text: string; strokes: Stroke[]; done: boolean };
}

export interface PageMessage {
  album: number;
  page: number;
  kind: Kind;
  author: string;
  text?: string;
  strokes?: Stroke[];
}

export interface AlbumMessage {
  album: number;
  pages: PageMessage[];
}
