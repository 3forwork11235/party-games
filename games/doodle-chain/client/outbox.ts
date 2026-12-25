/** Очередь сообщений рисования: порядок сохраняется, не чаще ~12 в секунду. */
export const SEND_GAP_MS = 85;

export class Outbox {
  private queue: [string, unknown][] = [];
  private lastAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly send: (type: string, payload: unknown) => void,
    private readonly gap: number = SEND_GAP_MS,
  ) {}

  get size(): number {
    return this.queue.length;
  }

  push(type: string, payload: unknown): void {
    this.queue.push([type, payload]);
  }

  flush(now: number): void {
    if (now - this.lastAt < this.gap) return;
    const item = this.queue.shift();
    if (!item) return;
    this.lastAt = now;
    this.send(item[0], item[1]);
  }

  clear(): void {
    this.queue = [];
  }
}
