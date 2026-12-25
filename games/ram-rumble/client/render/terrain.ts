import type { Camera } from './camera.js';

const POINTS = 56;
/** Постоянный «шум» края и трещин, чтобы форма не дрожала сама по себе. */
const JAG = Array.from(
  { length: POINTS },
  (_, i) => Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 4.13) * 0.5,
);

export function drawSea(g: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1c6ea4');
  grad.addColorStop(1, '#0b3a66');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(190,235,255,0.22)';
  g.lineWidth = 2;
  for (let row = 0, y = 18; y < h; row++, y += 38) {
    g.beginPath();
    const shift = (t * (row % 2 ? 14 : -10) + row * 47) % 90;
    for (let x = shift - 90; x < w + 90; x += 90) {
      const dy = Math.sin(t * 2 + row + x * 0.02) * 3;
      g.moveTo(x, y + dy);
      g.quadraticCurveTo(x + 14, y - 7 + dy, x + 28, y + dy);
    }
    g.stroke();
  }
}

function edgePath(
  g: CanvasRenderingContext2D,
  cam: Camera,
  r: number,
  shake: number,
  t: number,
  drop = 0,
): void {
  g.beginPath();
  for (let i = 0; i <= POINTS; i++) {
    const k = i % POINTS;
    const a = (Math.PI * 2 * k) / POINTS;
    const tremble = shake * Math.sin(t * 38 + k * 2.3) * 0.09;
    // Граница падения — r: зубцы лишь чуть-чуть гуляют вокруг неё.
    const rr = (r + (JAG[k] ?? 0) * 0.1 + tremble) * cam.scale;
    const x = cam.cx + Math.cos(a) * rr;
    const y = cam.cy + Math.sin(a) * rr + drop;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

export interface IceLook {
  r: number;
  weather: string;
  /** 0..1 — сила дрожи края. */
  shake: number;
  t: number;
}

export function drawIce(g: CanvasRenderingContext2D, cam: Camera, ice: IceLook): void {
  const { r, shake, t, weather } = ice;
  const px = r * cam.scale;
  // Подводная часть и торец льдины.
  g.fillStyle = 'rgba(150,230,255,0.18)';
  edgePath(g, cam, r * 1.06, shake, t, 12);
  g.fill();
  g.fillStyle = '#7ec8e3';
  edgePath(g, cam, r, shake, t, Math.max(6, cam.scale * 0.35));
  g.fill();
  const grad = g.createRadialGradient(
    cam.cx - px * 0.3,
    cam.cy - px * 0.35,
    px * 0.1,
    cam.cx,
    cam.cy,
    px,
  );
  grad.addColorStop(0, weather === 'slick' ? '#ffffff' : '#f7fdff');
  grad.addColorStop(1, weather === 'slick' ? '#a5dcf5' : '#cbeaf7');
  g.fillStyle = grad;
  edgePath(g, cam, r, shake, t);
  g.fill();
  g.lineWidth = weather === 'bouncy' ? 5 : 2.5;
  g.strokeStyle = weather === 'bouncy' ? '#ff85c0' : shake > 0 ? '#ff8787' : '#ffffff';
  g.stroke();

  g.save();
  g.clip();
  drawCracks(g, cam, r);
  if (weather === 'slick') {
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 4;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(cam.cx + i * px * 0.45 - px * 0.3, cam.cy + px * 0.3);
      g.lineTo(cam.cx + i * px * 0.45 + px * 0.1, cam.cy - px * 0.3);
      g.stroke();
    }
  }
  g.restore();
}

/** Трещины лежат в мировых координатах: при таянии они «уходят» за край. */
function drawCracks(g: CanvasRenderingContext2D, cam: Camera, r: number): void {
  g.strokeStyle = 'rgba(70,140,180,0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let c = 0; c < 9; c++) {
    const a = c * 2.4;
    let d = 1 + ((c * 1.7) % 5);
    let x = Math.cos(a) * d;
    let y = Math.sin(a) * d;
    g.moveTo(cam.cx + x * cam.scale, cam.cy + y * cam.scale);
    for (let s = 1; s <= 4; s++) {
      d += 0.7;
      const bend = a + (JAG[(c * 5 + s) % POINTS] ?? 0) * 0.35;
      x = Math.cos(bend) * d;
      y = Math.sin(bend) * d;
      g.lineTo(cam.cx + x * cam.scale, cam.cy + y * cam.scale);
    }
  }
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 40; i++) {
    const d = ((i * 0.83) % Math.max(1, r)) * cam.scale;
    g.fillRect(cam.cx + Math.cos(i * 2.7) * d, cam.cy + Math.sin(i * 2.7) * d, 2.5, 2.5);
  }
}

/** Ветер: летящие штрихи и большая стрелка направления. */
export function drawWind(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  wind: [number, number],
  t: number,
): void {
  if (wind[0] === 0 && wind[1] === 0) return;
  const a = Math.atan2(wind[1], wind[0]);
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 2;
  const span = Math.hypot(w, h);
  g.beginPath();
  for (let i = 0; i < 22; i++) {
    const along = ((t * 190 + i * 137) % span) - span / 2;
    const side = ((i * 71) % span) - span / 2;
    const x = w / 2 + dx * along - dy * side;
    const y = h / 2 + dy * along + dx * side;
    g.moveTo(x, y);
    g.lineTo(x + dx * 22, y + dy * 22);
  }
  g.stroke();
  g.save();
  g.translate(w - 30, 30);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.arc(0, 0, 22, 0, Math.PI * 2);
  g.fill();
  g.rotate(a);
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(17, 0);
  g.lineTo(0, -11);
  g.lineTo(0, -4);
  g.lineTo(-15, -4);
  g.lineTo(-15, 4);
  g.lineTo(0, 4);
  g.lineTo(0, 11);
  g.closePath();
  g.fill();
  g.restore();
}
