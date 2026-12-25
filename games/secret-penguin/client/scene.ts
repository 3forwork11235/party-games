import { HOLE_RADIUS, HOLES } from '../shared/config.js';
import { HOLE_COLORS } from './util.js';
import { VIEW } from './view.js';

const px = (v: number, u: number): number => (v - VIEW.x0) * u;
const py = (v: number, u: number): number => (v - VIEW.y0) * u;

/** Неподвижный фон (вода, льдина, сугробы, лунки) — рисуется один раз на размер. */
export function paintScene(size: number, dpr: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.max(1, Math.round(size * dpr));
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.scale(dpr, dpr);
  const u = size / VIEW.size;
  const sea = g.createLinearGradient(0, 0, 0, size);
  sea.addColorStop(0, '#1d5f96');
  sea.addColorStop(1, '#123f6b');
  g.fillStyle = sea;
  g.fillRect(0, 0, size, size);

  const ice = g.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.1,
    size / 2,
    size / 2,
    size * 0.75,
  );
  ice.addColorStop(0, '#f4fbff');
  ice.addColorStop(1, '#c4e2f5');
  const floe = (dy: number, fill: string | CanvasGradient): void => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(px(-0.3, u), py(-0.6, u) + dy, 12.6 * u, 12.5 * u, 1.6 * u);
    g.fill();
  };
  floe(0.3 * u, '#8cc4e6');
  floe(0, ice);

  let s = 7;
  const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath();
    const x = px(0.6 + rnd() * 10.8, u);
    const y = py(0.4 + rnd() * 11.2, u);
    g.ellipse(x, y, (0.3 + rnd() * 0.6) * u, (0.12 + rnd() * 0.22) * u, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    g.fillRect(px(rnd() * 12, u), py(rnd() * 12, u), 1.5, 1.5);
  }
  HOLES.forEach((h, i) => {
    const r = HOLE_RADIUS * u;
    const x = px(h.x, u);
    const y = py(h.y, u);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x, y, r * 1.12, 0, Math.PI * 2);
    g.fill();
    const water = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
    water.addColorStop(0, '#4fb3e8');
    water.addColorStop(1, '#14568c');
    g.fillStyle = water;
    g.beginPath();
    g.arc(x, y, r * 0.95, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = HOLE_COLORS[i] as string;
    g.lineWidth = Math.max(2, 0.14 * u);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
  });
  return canvas;
}

/** Живые детали: круги на воде и флажки. */
export function drawLive(g: CanvasRenderingContext2D, u: number, time: number): void {
  HOLES.forEach((h, i) => {
    const x = px(h.x, u);
    const y = py(h.y, u);
    const k = (time / 2200 + i * 0.27) % 1;
    g.strokeStyle = `rgba(255,255,255,${(0.45 * (1 - k)).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(x, y, k * u * 0.85, k * u * 0.6, 0, 0, Math.PI * 2);
    g.stroke();
    const fx = x + (h.x < 6 ? -1 : 1) * u * 1.15;
    const wave = Math.sin(time / 260 + i) * 0.08 * u;
    g.strokeStyle = '#5b4636';
    g.lineWidth = Math.max(1.5, 0.09 * u);
    g.beginPath();
    g.moveTo(fx, y);
    g.lineTo(fx, y - 1.2 * u);
    g.stroke();
    g.fillStyle = HOLE_COLORS[i] as string;
    g.beginPath();
    g.moveTo(fx, y - 1.22 * u);
    g.lineTo(fx + 0.68 * u, y - 0.98 * u + wave);
    g.lineTo(fx, y - 0.74 * u);
    g.fill();
  });
}
