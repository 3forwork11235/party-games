/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'fridge-raid:tap': { x: number; y: number };
}

export const MSG_TAP = 'fridge-raid:tap';
