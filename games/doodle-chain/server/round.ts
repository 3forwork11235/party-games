/** Данные одного круга: цепочки и черновики текущего шага. Скрыты от клиентов. */
import { Drawing, type Stroke } from '../shared/drawing.js';
import { chainFor, chainLength, kindOfStep, playerAt } from '../shared/logic.js';
import type { PageMessage, YouMessage } from '../shared/messages.js';

export class RoundData {
  readonly steps: number;
  readonly albums: PageMessage[][];
  readonly texts = new Map<string, string>();
  readonly drawings = new Map<string, Drawing>();

  constructor(readonly order: readonly string[]) {
    this.steps = chainLength(order.length);
    this.albums = order.map(() => []);
  }

  drawingOf(playerId: string): Drawing {
    let d = this.drawings.get(playerId);
    if (!d) {
      d = new Drawing();
      this.drawings.set(playerId, d);
    }
    return d;
  }

  /** Личные данные игрока на шаге; null — не участвует. */
  youFor(playerId: string, step: number, round: number, done: boolean): YouMessage | null {
    const chain = chainFor(this.order, playerId, step);
    if (chain < 0) return null;
    const prev = step > 0 ? this.albums[chain]?.[step - 1] : undefined;
    const kind = kindOfStep(step);
    return {
      round,
      step,
      kind,
      prompt: kind === 'draw' ? (prev?.text ?? '') : '',
      drawing: kind === 'guess' ? (prev?.strokes ?? []) : null,
      mine: {
        text: this.texts.get(playerId) ?? '',
        strokes: [...(this.drawings.get(playerId)?.chunks ?? [])],
        done,
      },
    };
  }

  /** Превращает черновики шага в страницы (пустое — заглушка) и очищает их. */
  closeStep(step: number, stubText: () => string, stubDrawing: () => Stroke[]): void {
    const kind = kindOfStep(step);
    this.order.forEach((_, chain) => {
      const author = playerAt(this.order, chain, step);
      const base = { album: chain, page: step, kind, author };
      if (kind === 'draw') {
        const d = this.drawings.get(author);
        this.albums[chain]?.push({
          ...base,
          strokes: d && !d.empty ? [...d.chunks] : stubDrawing(),
        });
      } else {
        this.albums[chain]?.push({ ...base, text: this.texts.get(author) || stubText() });
      }
    });
    this.texts.clear();
    this.drawings.clear();
  }
}
