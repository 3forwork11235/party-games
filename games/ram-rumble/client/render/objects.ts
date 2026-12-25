import { ITEM_KINDS, SNOW } from '../../shared/config.js';
import type { BallTuple, ItemTuple } from '../../shared/messages.js';
import type { Camera } from './camera.js';

const TAU = Math.PI * 2;
export const ITEM_EMOJI = { giant: '🍄', pepper: '🌶️', wool: '🛡️' } as const;

export function drawItems(
  g: CanvasRenderingContext2D,
  cam: Camera,
  items: ItemTuple[],
  t: number,
): void {
  for (const [id, kind, x, y] of items) {
    const px = cam.cx + x * cam.scale;
    const py = cam.cy + y * cam.scale;
    const size = Math.max(20, cam.scale * 1.1);
    const bob = Math.sin(t * 4 + id) * 3;
    g.fillStyle = 'rgba(255,212,59,0.45)';
    g.beginPath();
    g.arc(px, py, size * (0.62 + Math.sin(t * 6 + id) * 0.08), 0, TAU);
    g.fill();
    g.font = `${size}px system-ui`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#000';
    const name = ITEM_KINDS[kind];
    g.fillText(name ? ITEM_EMOJI[name] : '❔', px, py - 2 + bob);
  }
}

/** Предупреждающая тень и падающий сверху ком. */
export function drawBalls(
  g: CanvasRenderingContext2D,
  cam: Camera,
  balls: BallTuple[],
  now: number,
): void {
  for (const [x, y, landsAt] of balls) {
    const k = Math.min(1, Math.max(0, 1 - (landsAt - now) / (SNOW.flightSec * 1000)));
    const px = cam.cx + x * cam.scale;
    const py = cam.cy + y * cam.scale;
    const r = SNOW.radius * cam.scale;
    g.fillStyle = `rgba(20,50,90,${0.12 + k * 0.2})`;
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.fill();
    g.setLineDash([8, 6]);
    g.strokeStyle = '#ff5c6c';
    g.lineWidth = 2.5;
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(px, py, r * k, 0, TAU);
    g.stroke();
    const size = cam.scale * (1.1 - k * 0.4);
    g.fillStyle = '#fff';
    g.strokeStyle = '#74c0fc';
    g.beginPath();
    g.arc(px, py - (1 - k) * cam.scale * 7, Math.max(5, size * 0.6), 0, TAU);
    g.fill();
    g.stroke();
  }
}

export interface Gull {
  label: string;
  color: string;
  isMe: boolean;
}

/** Упавшие кружат чайками вокруг льдины. */
export function drawGulls(
  g: CanvasRenderingContext2D,
  cam: Camera,
  gulls: Gull[],
  iceR: number,
  t: number,
): void {
  gulls.forEach((gull, i) => {
    const a = t * 0.45 + (TAU * i) / gulls.length;
    const d = (iceR + 0.55) * cam.scale;
    const x = cam.cx + Math.cos(a) * d;
    const y = cam.cy + Math.sin(a) * d + Math.sin(t * 3 + i) * 3;
    const s = Math.max(11, cam.scale * 0.65);
    const flap = Math.sin(t * 9 + i * 2) * s * 0.6;
    g.lineCap = 'round';
    g.strokeStyle = '#fff';
    g.lineWidth = s * 0.28;
    g.beginPath();
    g.moveTo(x - s * 1.3, y - flap);
    g.quadraticCurveTo(x - s * 0.5, y - s * 0.5, x, y);
    g.quadraticCurveTo(x + s * 0.5, y - s * 0.5, x + s * 1.3, y - flap);
    g.stroke();
    g.fillStyle = gull.color;
    g.beginPath();
    g.ellipse(x, y + s * 0.1, s * 0.45, s * 0.34, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ffa94d';
    g.fillRect(x + s * 0.35, y, s * 0.3, s * 0.16);
    g.font = `${gull.isMe ? 800 : 600} 11px system-ui`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.strokeText(gull.label, x, y + s * 0.6);
    g.fillStyle = gull.isMe ? '#ffe066' : '#fff';
    g.fillText(gull.label, x, y + s * 0.6);
  });
}
