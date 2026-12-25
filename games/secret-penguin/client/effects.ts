import type { Pos } from './interp.js';
import { BODY_DY, VIEW } from './view.js';

export const FLIGHT_MS = 350;
const PRINT_MS = 4000;
const SPLAT_MS = 550;
const MAX_PRINTS = 260;

interface Print {
  x: number;
  y: number;
  at: number;
}

/** Следы, летящие снежки, брызги и снегопад. Координаты — мировые. */
export class Effects {
  private prints: Print[] = [];
  private balls: { to: Pos; at: number }[] = [];
  private readonly lastPrint: (Pos & { side: number })[] = [];

  constructor(private readonly calm: boolean) {}

  trail(id: number, p: Pos, now: number): void {
    const last = this.lastPrint[id];
    if (!last) {
      this.lastPrint[id] = { x: p.x, y: p.y, side: 1 };
      return;
    }
    const dx = p.x - last.x;
    const dy = p.y - last.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.38) return;
    const side = -last.side;
    this.prints.push({ x: p.x - (dy / d) * 0.13 * side, y: p.y + (dx / d) * 0.13 * side, at: now });
    this.lastPrint[id] = { x: p.x, y: p.y, side };
    if (this.prints.length > MAX_PRINTS) this.prints.shift();
  }

  /** Снежок прилетает «с неба»: по нему нельзя вычислить бросавшего. */
  snowball(feet: Pos, now: number): void {
    this.balls.push({ to: { x: feet.x, y: feet.y - BODY_DY }, at: now });
  }

  drawPrints(g: CanvasRenderingContext2D, u: number, now: number): void {
    this.prints = this.prints.filter((p) => now - p.at < PRINT_MS);
    for (const p of this.prints) {
      const a = 0.28 * (1 - (now - p.at) / PRINT_MS);
      g.fillStyle = `rgba(70,120,170,${a.toFixed(3)})`;
      g.beginPath();
      g.ellipse((p.x - VIEW.x0) * u, (p.y - VIEW.y0) * u, 0.11 * u, 0.07 * u, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  drawTop(g: CanvasRenderingContext2D, u: number, now: number): void {
    this.balls = this.balls.filter((b) => now - b.at < FLIGHT_MS + SPLAT_MS);
    g.fillStyle = '#fff';
    g.strokeStyle = '#8fbede';
    g.lineWidth = 1;
    for (const b of this.balls) {
      const x = (b.to.x - VIEW.x0) * u;
      const y = (b.to.y - VIEW.y0) * u;
      const t = now - b.at;
      if (t < FLIGHT_MS) {
        const k = 1 - t / FLIGHT_MS;
        g.beginPath();
        g.arc(x + 2.5 * u * k, y - 4 * u * k * k, (0.22 + 0.15 * k) * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      } else {
        const k = (t - FLIGHT_MS) / SPLAT_MS;
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          const r = (0.2 + k * (i % 2 ? 1.1 : 0.7)) * u;
          g.beginPath();
          g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.14 * u * (1 - k), 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
      }
    }
    if (this.calm) return;
    const size = VIEW.size * u;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 36; i++) {
      const x = (i * 97.3 + Math.sin(now / 900 + i) * 14) % size;
      const y = (i * 53.7 + now * (0.012 + (i % 5) * 0.004)) % size;
      g.beginPath();
      g.arc((x + size) % size, y, 1 + (i % 3) * 0.6, 0, Math.PI * 2);
      g.fill();
    }
  }
}
