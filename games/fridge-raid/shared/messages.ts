/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'fridge-raid:settings': { rounds: number };
  'fridge-raid:choose': { action: string };
  'fridge-raid:hello': Record<string, never>;
}

export const MSG_SETTINGS = 'fridge-raid:settings';
export const MSG_CHOOSE = 'fridge-raid:choose';
export const MSG_HELLO = 'fridge-raid:hello';
/** Сервер → клиент (адресно). */
export const MSG_YOU = 'fridge-raid:you';

/** action = '', если на этом шаге ещё не выбирал. */
export interface YouMessage {
  round: number;
  step: number;
  action: string;
}
