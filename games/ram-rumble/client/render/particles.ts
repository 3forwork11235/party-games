import type { Camera } from './camera.js';
import { drawRam } from './ram.js';

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  life: number;
}
interface Ring {
  x: number;
  y: number;
  max: number;
  age: number;
  life: number;
}
interface Bubble {
  x: number;
  y: number;
  text: string;
  age: number;
}
interface Sinker {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  ang: number;
  color: string;
  skin: string | undefined;
  age: number;
}

const SINK_SEC = 0.9;
const BUBBLE_SEC = 1.2;
const MAX_DOTS = 260;

/** Все эффекты в метрах льдины, чтобы не «плыли» при масштабировании. */
export class Effects {
  private dots: Dot[] = [];
  private rings: Ring[] = [];
  private bubbles: Bubble[] = [];
  private sinkers: Sinker[] = [];
  private shake = 0;
  constructor(private readonly calm: boolean) {}

  burst(
    x: number,
    y: number,
    n: number,
    colors: string[],
    speed: number,
    size = 0.1,
    life = 0.5,
  ): void {
    for (let i = 0; i < n && this.dots.length < MAX_DOTS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.dots.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: size * (0.6 + Math.random()),
        color: colors[i % colors.length] ?? '#fff',
        age: 0,
        life: life * (0.6 + Math.random() * 0.8),
      });
    }
  }

  ring(x: number, y: number, max: number, life = 0.6): void {
    this.rings.push({ x, y, max, age: 0, life });
  }

  say(x: number, y: number, text: string): void {
    this.bubbles.push({ x, y, text, age: 0 });
  }

  quake(power: number): void {
    if (!this.calm) this.shake = Math.min(9, Math.max(this.shake, power));
  }

  sink(s: Omit<Sinker, 'age'>): void {
    this.sinkers.push({ ...s, age: 0 });
  }

  /** Смещение камеры от тряски, px. */
  offset(t: number): [number, number] {
    return [Math.sin(t * 83) * this.shake, Math.cos(t * 67) * this.shake];
  }

  step(dt: number): void {
    this.shake *= Math.exp(-9 * dt);
    for (const d of this.dots) {
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.93;
      d.vy *= 0.93;
    }
    this.dots = this.dots.filter((d) => d.age < d.life);
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < r.life);
    for (const b of this.bubbles) b.age += dt;
    this.bubbles = this.bubbles.filter((b) => b.age < BUBBLE_SEC);
    for (const s of this.sinkers) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
      s.ang += dt * 14;
      if (s.age >= SINK_SEC) {
        this.ring(s.x, s.y, 1.6);
        this.burst(s.x, s.y, 14, ['#e7f5ff', '#a5d8ff'], 4, 0.13);
      }
    }
    this.sinkers = this.sinkers.filter((s) => s.age < SINK_SEC);
  }

  /** Тонущие бараны и круги на воде — поверх льда, но под живыми. */
  drawUnder(g: CanvasRenderingContext2D, cam: Camera, t: number): void {
    for (const r of this.rings) {
      const k = r.age / r.life;
      g.strokeStyle = `rgba(230,248,255,${1 - k})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(
        cam.cx + r.x * cam.scale,
        cam.cy + r.y * cam.scale,
        r.max * k * cam.scale,
        0,
        Math.PI * 2,
      );
      g.stroke();
    }
    for (const s of this.sinkers) {
      const k = 1 - s.age / SINK_SEC;
      g.globalAlpha = Math.min(1, k * 2);
      drawRam(g, {
        x: cam.cx + s.x * cam.scale,
        y: cam.cy + s.y * cam.scale,
        radius: s.radius * cam.scale * (0.35 + 0.65 * k),
        ang: s.ang,
        color: s.color,
        skin: s.skin,
        charge: 0,
        flags: 0,
        speed: 6,
        t,
        dizzy: true,
      });
      g.globalAlpha = 1;
    }
  }

  drawOver(g: CanvasRenderingContext2D, cam: Camera): void {
    for (const d of this.dots) {
      g.globalAlpha = 1 - d.age / d.life;
      g.fillStyle = d.color;
      g.beginPath();
      g.arc(
        cam.cx + d.x * cam.scale,
        cam.cy + d.y * cam.scale,
        Math.max(1.5, d.size * cam.scale),
        0,
        Math.PI * 2,
      );
      g.fill();
    }
    g.globalAlpha = 1;
    g.font = '800 15px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const b of this.bubbles) {
      const x = cam.cx + b.x * cam.scale;
      const y = cam.cy + b.y * cam.scale - 36 - b.age * 22;
      const half = g.measureText(b.text).width / 2 + 9;
      const cx = Math.min(g.canvas.clientWidth - half - 2, Math.max(half + 2, x));
      g.globalAlpha = Math.min(1, (BUBBLE_SEC - b.age) * 3);
      g.fillStyle = '#fff';
      g.beginPath();
      g.ellipse(cx, y, half, 14, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#222';
      g.fillText(b.text, cx, y);
    }
    g.globalAlpha = 1;
  }
}
