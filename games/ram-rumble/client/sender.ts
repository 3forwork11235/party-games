/** Ограничитель ввода: движение не чаще 10/с, нажатие и отпускание рывка — сразу. */
export const MOVE_GAP_MS = 100;
/** Повтор удерживаемого ввода: страхует потерю пакета при переподключении. */
export const REPEAT_MS = 600;
const DEAD = 0.04;

export interface InputState {
  x: number;
  y: number;
  charge: boolean;
}

export class InputSender {
  private sent: InputState = { x: 0, y: 0, charge: false };
  private sentAt = -Infinity;

  constructor(private readonly send: (s: InputState) => void) {}

  /** Вызывать каждый кадр с текущим намерением. */
  update(next: InputState, now: number): void {
    const edge = next.charge !== this.sent.charge;
    const gap = now - this.sentAt;
    if (!edge) {
      if (gap < MOVE_GAP_MS) return;
      const moved = Math.hypot(next.x - this.sent.x, next.y - this.sent.y) > DEAD;
      const stopped = next.x === 0 && next.y === 0 && (this.sent.x !== 0 || this.sent.y !== 0);
      const active = next.charge || next.x !== 0 || next.y !== 0;
      if (!moved && !stopped && !(active && gap >= REPEAT_MS)) return;
    }
    this.sent = { x: round(next.x), y: round(next.y), charge: next.charge };
    this.sentAt = now;
    this.send(this.sent);
  }
}

const round = (v: number): number => Math.round(v * 100) / 100;

/** Смещение пальца от центра джойстика → вектор |v| ≤ 1 с мёртвой зоной. */
export function stickVector(dx: number, dy: number, radius: number): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len < radius * 0.15) return { x: 0, y: 0 };
  const k = Math.min(1, len / (radius * 0.8)) / len;
  return { x: dx * k, y: dy * k };
}

export function keysVector(keys: ReadonlySet<string>): { x: number; y: number } {
  const on = (...codes: string[]): number => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  const y = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len };
}
