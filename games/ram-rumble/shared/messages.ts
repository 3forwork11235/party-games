/** Игровые сообщения клиент → сервер (префикс — slug игры). */
export interface GameClientMessages {
  'ram-rumble:tap': { x: number; y: number };
}

export const MSG_TAP = 'ram-rumble:tap';
