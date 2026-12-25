/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'sub-panic:tap': { x: number; y: number };
}

export const MSG_TAP = 'sub-panic:tap';
