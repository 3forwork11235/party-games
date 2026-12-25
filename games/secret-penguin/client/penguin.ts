export interface PenguinPose {
  /** Куда смотрит: x — −1…1, y < −0.5 — спиной. */
  fx: number;
  fy: number;
  /** Фаза шага, рад. */
  step: number;
  /** 0…1 — насколько идёт (затухает при остановке). */
  walk: number;
  /** Время и личный сдвиг для дыхания и моргания. */
  time: number;
  seed: number;
  /** 0 — стоит, 1 — лежит; stars — крутить «звёздочки». */
  fall: number;
}

export type Skin = string | undefined;

const DARK = '#1f2a44';
const ORANGE = '#ff9f1c';

function ellipse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  rot = 0,
): void {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}

function poly(g: CanvasRenderingContext2D, fill: string, pts: number[]): void {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(pts[0] as number, pts[1] as number);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] as number, pts[i + 1] as number);
  g.closePath();
  g.fill();
}

function accessory(g: CanvasRenderingContext2D, u: number, skin: Skin, look: number): void {
  if (skin === 'skin_peng_scarf') {
    ellipse(g, 0, -0.56 * u, 0.36 * u, 0.09 * u, '#e63946');
    poly(g, '#e63946', [
      0.14 * u,
      -0.56 * u,
      0.32 * u,
      -0.54 * u,
      0.36 * u,
      -0.22 * u,
      0.2 * u,
      -0.24 * u,
    ]);
  } else if (skin === 'skin_peng_crown') {
    poly(g, '#ffd23f', [
      -0.24 * u,
      -1.05 * u,
      -0.28 * u,
      -1.38 * u,
      -0.1 * u,
      -1.22 * u,
      0,
      -1.44 * u,
      0.1 * u,
      -1.22 * u,
      0.28 * u,
      -1.38 * u,
      0.24 * u,
      -1.05 * u,
    ]);
  } else if (skin === 'skin_peng_ninja') {
    g.fillStyle = '#d90429';
    g.fillRect(-0.34 * u, -1.02 * u, 0.68 * u, 0.11 * u);
    poly(g, '#d90429', [
      -0.3 * u - look,
      -0.98 * u,
      -0.58 * u - look,
      -1.06 * u,
      -0.52 * u - look,
      -0.82 * u,
    ]);
  }
}

/** Тело пингвина; начало координат — точка между лапами, u — px на единицу мира. */
function body(g: CanvasRenderingContext2D, u: number, p: PenguinPose, skin: Skin): void {
  const back = p.fy < -0.55;
  const look = p.fx * 0.11 * u;
  const lift = Math.sin(p.step) * 0.09 * u * p.walk;
  ellipse(g, -0.17 * u, -Math.max(0, lift), 0.15 * u, 0.08 * u, ORANGE);
  ellipse(g, 0.17 * u, -Math.max(0, -lift), 0.15 * u, 0.08 * u, ORANGE);
  const flap = 0.3 + Math.abs(Math.sin(p.step)) * 0.35 * p.walk;
  ellipse(g, -0.37 * u, -0.48 * u, 0.1 * u, 0.29 * u, DARK, flap);
  ellipse(g, 0.37 * u, -0.48 * u, 0.1 * u, 0.29 * u, DARK, -flap);
  const breathe = 1 + Math.sin(p.time / 600 + p.seed) * 0.015;
  ellipse(g, 0, -0.56 * u, 0.39 * u, 0.56 * u * breathe, DARK);
  ellipse(g, -0.16 * u, -0.86 * u, 0.09 * u, 0.14 * u, 'rgba(255,255,255,0.16)', 0.6);
  if (back) {
    poly(g, DARK, [-0.12 * u, -0.1 * u, 0.12 * u, -0.1 * u, -look, 0.06 * u]);
  } else {
    ellipse(g, look, -0.4 * u, 0.27 * u, 0.35 * u, '#fbfdff');
    ellipse(g, look - 0.11 * u, -0.83 * u, 0.15 * u, 0.17 * u, '#fbfdff');
    ellipse(g, look + 0.11 * u, -0.83 * u, 0.15 * u, 0.17 * u, '#fbfdff');
    const blink = (p.time + p.seed * 977) % 3700 < 130 || p.fall > 0.5;
    const eyeY = blink ? 0.012 * u : 0.055 * u;
    ellipse(g, look * 1.4 - 0.1 * u, -0.85 * u, 0.047 * u, eyeY, '#10131f');
    ellipse(g, look * 1.4 + 0.1 * u, -0.85 * u, 0.047 * u, eyeY, '#10131f');
    const bx = look * 1.9;
    poly(g, ORANGE, [
      bx - 0.11 * u,
      -0.74 * u,
      bx + 0.11 * u,
      -0.74 * u,
      bx + p.fx * 0.1 * u,
      -0.59 * u,
    ]);
  }
  accessory(g, u, skin, look);
}

export function drawPenguin(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  u: number,
  p: PenguinPose,
  skin?: Skin,
): void {
  ellipse(g, x, y + 0.04 * u, (0.38 + p.fall * 0.3) * u, 0.13 * u, 'rgba(40,80,130,0.22)');
  g.save();
  g.translate(x, y);
  const dir = p.seed % 2 === 0 ? 1 : -1;
  if (p.fall > 0) {
    const k = p.fall * p.fall;
    g.translate(-dir * 0.5 * u * k, -0.3 * u * k);
    g.rotate((Math.PI / 2) * k * dir);
  } else {
    g.rotate(Math.sin(p.step) * 0.14 * p.walk);
    g.translate(0, -Math.abs(Math.cos(p.step)) * 0.07 * u * p.walk);
  }
  body(g, u, p, skin);
  g.restore();
  if (p.fall >= 1) {
    g.font = `${Math.round(0.36 * u)}px sans-serif`;
    g.textAlign = 'center';
    g.fillStyle = '#f7a400';
    for (let i = 0; i < 3; i++) {
      const a = p.time / 350 + (i * Math.PI * 2) / 3;
      g.fillText('★', x + Math.cos(a) * 0.45 * u, y - 0.75 * u + Math.sin(a) * 0.16 * u);
    }
  }
}
