import { FLAG } from '../../shared/messages.js';
import { ramPalette, type RamPalette } from './skins.js';

export interface RamDraw {
  x: number;
  y: number;
  /** Радиус тела, px. */
  radius: number;
  ang: number;
  color: string;
  skin?: string | undefined;
  charge: number;
  flags: number;
  /** Скорость, м/с. */
  speed: number;
  t: number;
  /** Недавно получил по лбу: глаза-крестики. */
  dizzy: boolean;
}

const TAU = Math.PI * 2;

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** Баран смотрит вдоль +x в своих координатах; все размеры — в долях радиуса. */
export function drawRam(g: CanvasRenderingContext2D, ram: RamDraw): void {
  const { radius: R, t, charge, flags, speed } = ram;
  const look = ramPalette(ram.color, ram.skin, t);
  const ramming = (flags & FLAG.ram) !== 0;
  g.save();
  g.translate(ram.x, ram.y);

  dot(g, R * 0.12, R * 0.3, R * 1.05, 'rgba(20,60,90,0.25)');
  if (flags & FLAG.wool) {
    dot(g, 0, 0, R * 1.45 + Math.sin(t * 5) * R * 0.05, 'rgba(255,255,255,0.35)');
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 2;
    g.stroke();
  }
  // Дрожь перед рывком.
  if (charge > 0)
    g.translate(Math.sin(t * 60) * charge * R * 0.07, Math.cos(t * 47) * charge * R * 0.07);
  g.rotate(ram.ang);
  if (ramming) g.scale(1.22, 0.86);
  else if (charge > 0) g.scale(1 - charge * 0.14, 1 + charge * 0.1);

  if (ramming || flags & FLAG.pepper) drawTrail(g, R, t, (flags & FLAG.pepper) !== 0);
  drawHooves(g, R, t, speed, charge);
  drawBody(g, R, look);
  drawHead(g, R, ram, look);
  g.restore();
}

function drawTrail(g: CanvasRenderingContext2D, R: number, t: number, hot: boolean): void {
  g.strokeStyle = hot ? '#ff6b35' : 'rgba(255,255,255,0.9)';
  g.lineWidth = R * 0.18;
  g.lineCap = 'round';
  g.beginPath();
  for (const side of [-0.7, 0, 0.7]) {
    const len = R * (1.2 + Math.abs(Math.sin(t * 30 + side * 4)));
    g.moveTo(-R * 1.1, side * R);
    g.lineTo(-R * 1.1 - len, side * R);
  }
  g.stroke();
}

function drawHooves(
  g: CanvasRenderingContext2D,
  R: number,
  t: number,
  speed: number,
  charge: number,
): void {
  const run = Math.min(1, speed / 3);
  // При зарядке задняя нога «роет» лёд.
  [
    [0.55, -0.82],
    [0.55, 0.82],
    [-0.55, -0.82],
    [-0.55, 0.82],
  ].forEach(([hx, hy], i) => {
    const step = Math.sin(t * 18 + (i === 0 || i === 3 ? 0 : Math.PI)) * run * 0.28;
    const scrape = charge > 0 && i === 3 ? Math.sin(t * 24) * 0.3 : 0;
    dot(g, ((hx ?? 0) + step + scrape) * R, (hy ?? 0) * R, R * 0.23, '#3b2f2a');
  });
}

function drawBody(g: CanvasRenderingContext2D, R: number, look: RamPalette): void {
  const puffs = 11;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < puffs; i++) {
      const a = (TAU * i) / puffs;
      const x = Math.cos(a) * R * 0.72 - R * 0.08;
      const y = Math.sin(a) * R * 0.72;
      dot(g, x, y, R * (pass === 0 ? 0.42 : 0.34), pass === 0 ? look.shade : look.wool);
    }
  }
  dot(g, -R * 0.08, 0, R * 0.8, look.wool);
  dot(g, -R * 0.25, -R * 0.25, R * 0.35, 'rgba(255,255,255,0.3)');
  dot(g, R * 0.05, R * 0.3, R * 0.2, 'rgba(255,255,255,0.18)');
  dot(g, -R * 1.02, 0, R * 0.24, look.wool);
}

function drawHead(g: CanvasRenderingContext2D, R: number, ram: RamDraw, look: RamPalette): void {
  const hx = R * (0.72 - ram.charge * 0.14);
  // Уши и морда.
  for (const s of [-1, 1]) {
    g.fillStyle = look.face;
    g.beginPath();
    g.ellipse(hx - R * 0.12, s * R * 0.56, R * 0.14, R * 0.27, s * -0.5, 0, TAU);
    g.fill();
  }
  g.fillStyle = look.face;
  g.beginPath();
  g.ellipse(hx + R * 0.06, 0, R * 0.55, R * 0.45, 0, 0, TAU);
  g.fill();
  drawHorns(g, R, hx, look.horn);
  for (const s of [-1, 1]) {
    const ex = hx + R * 0.2;
    const ey = s * R * 0.2;
    if (ram.dizzy) {
      g.strokeStyle = look.eye;
      g.lineWidth = Math.max(1.5, R * 0.08);
      g.beginPath();
      g.moveTo(ex - R * 0.1, ey - R * 0.1);
      g.lineTo(ex + R * 0.1, ey + R * 0.1);
      g.moveTo(ex + R * 0.1, ey - R * 0.1);
      g.lineTo(ex - R * 0.1, ey + R * 0.1);
      g.stroke();
      continue;
    }
    dot(g, ex, ey, R * 0.15, look.eye);
    dot(g, ex + R * 0.06, ey, R * 0.075, '#111');
    // Сердитые брови при зарядке и таране.
    if (ram.charge > 0 || ram.flags & FLAG.ram) {
      g.strokeStyle = '#111';
      g.lineWidth = Math.max(1.5, R * 0.1);
      g.beginPath();
      g.moveTo(ex - R * 0.02, ey + s * R * 0.2);
      g.lineTo(ex + R * 0.2, ey + s * R * 0.04);
      g.stroke();
    }
  }
  for (const s of [-1, 1]) dot(g, hx + R * 0.52, s * R * 0.1, R * 0.055, '#111');
  drawExtra(g, R, hx, look.extra, ram.t);
  // Пар из ноздрей.
  if (ram.charge > 0.3) {
    const k = (ram.t * 3) % 1;
    for (const s of [-1, 1]) {
      dot(
        g,
        hx + R * (0.75 + k * 0.7),
        s * R * (0.2 + k * 0.35),
        R * (0.1 + k * 0.18),
        `rgba(255,255,255,${0.9 - k})`,
      );
    }
  }
}

function drawHorns(g: CanvasRenderingContext2D, R: number, hx: number, color: string): void {
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(hx + R * 0.02, s * R * 0.24);
    g.quadraticCurveTo(hx - R * 0.55, s * R * 0.95, hx + R * 0.08, s * R * 0.9);
    g.quadraticCurveTo(hx + R * 0.45, s * R * 0.82, hx + R * 0.26, s * R * 0.6);
    g.strokeStyle = '#6b4f2a';
    g.lineWidth = R * 0.3;
    g.stroke();
    g.strokeStyle = color;
    g.lineWidth = R * 0.2;
    g.stroke();
  }
}

function drawExtra(
  g: CanvasRenderingContext2D,
  R: number,
  hx: number,
  extra: string,
  t: number,
): void {
  if (extra === 'crown') {
    g.fillStyle = '#ffec99';
    g.strokeStyle = '#8a6508';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(hx - R * 0.35, -R * 0.3);
    for (const [x, y] of [
      [0.02, -0.22],
      [-0.2, -0.1],
      [0.08, 0],
      [-0.2, 0.1],
      [0.02, 0.22],
      [-0.35, 0.3],
    ]) {
      g.lineTo(hx + (x ?? 0) * R, (y ?? 0) * R);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else if (extra === 'antenna') {
    dot(g, hx - R * 0.2, 0, R * 0.12, '#566173');
    dot(g, hx - R * 0.2, 0, R * 0.07, Math.sin(t * 8) > 0 ? '#ff4d4d' : '#69db7c');
  }
}
