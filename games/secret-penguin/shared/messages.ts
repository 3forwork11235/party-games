/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'secret-penguin:tap': { x: number; y: number };
}

export const MSG_TAP = 'secret-penguin:tap';
