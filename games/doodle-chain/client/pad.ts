import { h } from '@party/ui';
import { BOARD, Drawing, type Stroke } from '../shared/drawing.js';
import { drawLine, fitSquare, paint, resize } from './paint.js';
import { Pen } from './pen.js';

/** Не чаще одного куска незаконченной линии за этот интервал. */
export const CUT_MS = 150;

export interface Pad {
  el: HTMLElement;
  pen: Pen;
  load(strokes: readonly Stroke[]): void;
  undo(): void;
  clear(): void;
  setEnabled(on: boolean): void;
  setSkin(cls: string): void;
  /** Заканчивает линию под пальцем (перед «Готово», отменой и т.п.). */
  lift(): void;
  tick(now: number): void;
  destroy(): void;
}

/** Холст для рисования: линия видна сразу, куски уходят в `onChunk`. */
export function createPad(onChunk: (s: Stroke) => void, onFull: () => void): Pad {
  const canvas = h('canvas', { class: 'dc-canvas dc-canvas--pad p-no-context' });
  const frame = h('div', { class: 'dc-frame' }, [canvas]);
  const el = h('div', { class: 'dc-fit' }, [frame]);
  const base = document.createElement('canvas');
  const drawing = new Drawing();
  const pen = new Pen();
  let enabled = false;
  let pointer: number | null = null;
  let lastCut = 0;
  let raf = 0;

  const show = (): void => {
    raf = 0;
    const g = canvas.getContext('2d');
    if (!g || base.width <= 1) return;
    g.drawImage(base, 0, 0);
    if (pen.active) drawLine(g, { c: pen.c, w: pen.w, p: pen.points }, canvas.width);
  };
  const invalidate = (): void => {
    raf ||= requestAnimationFrame(show);
  };
  const rebuild = (): void => {
    const g = base.getContext('2d');
    if (g && base.width > 1) paint(g, drawing.chunks, base.width);
    invalidate();
  };
  const unfit = fitSquare(el, frame, () => {
    const px = resize(canvas, canvas.clientWidth);
    base.width = base.height = px;
    rebuild();
  });

  const emit = (chunk: Stroke): void => {
    if (drawing.add(chunk)) onChunk(chunk);
    else onFull();
  };
  const lift = (): void => {
    if (!pen.active) return;
    pen.end().forEach(emit);
    pointer = null;
    rebuild();
  };

  const toBoard = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * BOARD, ((e.clientY - r.top) / r.height) * BOARD];
  };
  const down = (e: PointerEvent): void => {
    if (!enabled || pointer !== null || e.button > 0) return;
    e.preventDefault();
    pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    pen.begin(...toBoard(e));
    lastCut = performance.now();
    invalidate();
  };
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== pointer) return;
    const list = e.getCoalescedEvents?.() ?? [];
    for (const ev of list.length > 0 ? list : [e]) pen.move(...toBoard(ev));
    invalidate();
  };
  const up = (e: PointerEvent): void => {
    if (e.pointerId === pointer) lift();
  };
  const noMenu = (e: Event): void => e.preventDefault();
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', noMenu);

  return {
    el,
    pen,
    load(strokes) {
      pen.end();
      pointer = null;
      drawing.clear();
      for (const s of strokes) drawing.add(s);
      rebuild();
    },
    undo() {
      lift();
      drawing.undo();
      rebuild();
    },
    clear() {
      lift();
      drawing.clear();
      rebuild();
    },
    setEnabled(on) {
      if (!on) lift();
      enabled = on;
    },
    setSkin(cls) {
      frame.className = `dc-frame${cls}`;
    },
    lift,
    tick(now) {
      if (now - lastCut < CUT_MS) return;
      const chunk = pen.cut();
      if (!chunk) return;
      lastCut = now;
      emit(chunk);
    },
    destroy() {
      cancelAnimationFrame(raf);
      unfit();
      el.remove();
    },
  };
}
