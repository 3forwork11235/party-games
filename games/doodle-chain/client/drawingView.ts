import { h } from '@party/ui';
import { toLines, type Stroke } from '../shared/drawing.js';
import { drawLine, paint, resize } from './paint.js';

/** Длительность «проигрывания» рисунка. */
export const REPLAY_MS = 1500;

export interface DrawingView {
  el: HTMLElement;
  set(strokes: readonly Stroke[], animate?: boolean): void;
  destroy(): void;
}

/** Готовый рисунок; при `animate` линии появляются по очереди. */
export function createDrawingView(skin = ''): DrawingView {
  const canvas = h('canvas', { class: 'dc-canvas' });
  const el = h('div', { class: `dc-frame${skin}` }, [canvas]);
  let strokes: readonly Stroke[] = [];
  let raf = 0;

  const full = (): void => {
    const g = canvas.getContext('2d');
    if (g && canvas.clientWidth > 0) paint(g, strokes, resize(canvas, canvas.clientWidth));
  };

  const stop = (): void => cancelAnimationFrame(raf);

  const play = (): void => {
    const lines = toLines(strokes);
    const total = lines.reduce((n, l) => n + l.p.length / 2, 0);
    const start = performance.now();
    let line = 0;
    let point = 0;
    let done = 0;
    const frame = (now: number): void => {
      const g = canvas.getContext('2d');
      if (!g || canvas.width <= 1) return;
      const target = Math.ceil(total * Math.min(1, (now - start) / REPLAY_MS));
      while (done < target) {
        const l = lines[line];
        if (!l) break;
        const n = l.p.length / 2;
        const take = Math.min(n - point, target - done);
        const from = Math.max(0, point - 1) * 2;
        drawLine(g, { ...l, p: l.p.slice(from, (point + take) * 2) }, canvas.width);
        point += take;
        done += take;
        if (point >= n) {
          line++;
          point = 0;
        }
      }
      if (done < total) raf = requestAnimationFrame(frame);
      else full();
    };
    raf = requestAnimationFrame(frame);
  };

  let width = 0;
  const ro = new ResizeObserver(() => {
    if (canvas.clientWidth === width) return;
    width = canvas.clientWidth;
    stop();
    full();
  });
  ro.observe(canvas);

  return {
    el,
    set(next, animate = false) {
      stop();
      strokes = next;
      width = canvas.clientWidth;
      const g = canvas.getContext('2d');
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!animate || calm || !g || width === 0) return full();
      paint(g, [], resize(canvas, width));
      play();
    },
    destroy() {
      stop();
      ro.disconnect();
      el.remove();
    },
  };
}
