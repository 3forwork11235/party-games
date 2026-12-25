/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'doodle-chain:tap': { x: number; y: number };
}

export const MSG_TAP = 'doodle-chain:tap';
