/** Отрисовка штрихов на canvas. */
import { BOARD, toLines, type Stroke } from '../shared/drawing.js';

export const COLORS = [
  '#1d1d24',
  '#8a8f9c',
  '#e5383b',
  '#ff8c1a',
  '#ffd60a',
  '#38b000',
  '#00b4d8',
  '#2f6bff',
  '#8338ec',
  '#ff5fa2',
  '#8d5524',
  '#ffffff',
] as const;
export const WIDTHS = [8, 18, 34, 64] as const;

/** Квадратичное сглаживание через середины отрезков. */
export function drawLine(g: CanvasRenderingContext2D, line: Stroke, size: number): void {
  const k = size / BOARD;
  const p = line.p;
  const at = (i: number): number => (p[i] as number) * k;
  g.strokeStyle = g.fillStyle = COLORS[line.c] ?? COLORS[0];
  g.lineWidth = (WIDTHS[line.w] ?? WIDTHS[1]) * k;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (p.length === 2) {
    g.arc(at(0), at(1), g.lineWidth / 2, 0, Math.PI * 2);
    g.fill();
    return;
  }
  g.moveTo(at(0), at(1));
  for (let i = 2; i < p.length - 2; i += 2) {
    g.quadraticCurveTo(at(i), at(i + 1), (at(i) + at(i + 2)) / 2, (at(i + 1) + at(i + 3)) / 2);
  }
  g.lineTo(at(p.length - 2), at(p.length - 1));
  g.stroke();
}

export function paint(g: CanvasRenderingContext2D, chunks: readonly Stroke[], size: number): void {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  for (const line of toLines(chunks)) drawLine(g, line, size);
}

/** Задаёт разрешение canvas под CSS-размер; возвращает размер в пикселях устройства. */
export function resize(canvas: HTMLCanvasElement, css: number): number {
  const px = Math.max(1, Math.round(css * Math.min(2, window.devicePixelRatio || 1)));
  if (canvas.width !== px) canvas.width = canvas.height = px;
  return px;
}

/** Держит `frame` самым большим квадратом внутри `box`; возвращает отписку. */
export function fitSquare(box: HTMLElement, frame: HTMLElement, onSize: () => void): () => void {
  const ro = new ResizeObserver(() => {
    const side = Math.floor(Math.min(box.clientWidth, box.clientHeight));
    if (side <= 0) return;
    frame.style.width = frame.style.height = `${side}px`;
    onSize();
  });
  ro.observe(box);
  return () => ro.disconnect();
}
