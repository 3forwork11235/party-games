import { BONUS, PHYS } from '../../shared/config.js';
import { FLAG } from '../../shared/messages.js';
import type { RamView, WorldView } from '../interp.js';
import type { Camera } from './camera.js';
import { drawBalls, drawGulls, drawItems, type Gull } from './objects.js';
import type { Effects } from './particles.js';
import { drawRam } from './ram.js';
import { drawIce, drawSea, drawWind } from './terrain.js';

export interface RamInfo {
  color: string;
  avatar: string;
  nick: string;
  isMe: boolean;
  skin?: string | undefined;
  dizzy: boolean;
}

export interface SceneData {
  view: WorldView;
  weather: string;
  info(idx: number): RamInfo;
  gulls: Gull[];
  effects: Effects;
  /** Сила дрожи края 0..1. */
  tremble: number;
  /** Подпись над своим бараном (на отсчёте), иначе ''. */
  youLabel: string;
  /** Секунды для анимаций. */
  t: number;
}

export function drawScene(
  g: CanvasRenderingContext2D,
  size: { w: number; h: number },
  base: Camera,
  data: SceneData,
): void {
  const { view, t, effects } = data;
  drawSea(g, size.w, size.h, t);
  const [ox, oy] = effects.offset(t);
  const cam = { ...base, cx: base.cx + ox, cy: base.cy + oy };
  drawIce(g, cam, { r: view.r, weather: data.weather, shake: data.tremble, t });
  effects.drawUnder(g, cam, t);
  drawItems(g, cam, view.items, t);
  const rams = [...view.rams].sort((a, b) => a.y - b.y);
  for (const ram of rams) drawBody(g, cam, ram, data.info(ram.idx), data);
  effects.drawOver(g, cam);
  for (const ram of rams) drawTag(g, cam, ram, data.info(ram.idx), data);
  drawBalls(g, cam, view.balls, view.t);
  drawGulls(g, cam, data.gulls, view.r, t);
  drawWind(g, size.w, size.h, view.w, t);
}

const radiusOf = (ram: RamView): number =>
  ram.flags & FLAG.giant ? BONUS.giantRadius : PHYS.radius;

function drawBody(
  g: CanvasRenderingContext2D,
  cam: Camera,
  ram: RamView,
  who: RamInfo,
  data: SceneData,
): void {
  const x = cam.cx + ram.x * cam.scale;
  const y = cam.cy + ram.y * cam.scale;
  const radius = radiusOf(ram) * cam.scale;
  if (who.isMe) {
    g.strokeStyle = '#ffd43b';
    g.lineWidth = 3;
    g.setLineDash([7, 5]);
    g.lineDashOffset = -data.t * 20;
    g.beginPath();
    g.arc(x, y, radius * 1.55, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    // Стрелка «куда смотрю» — туда полетит рывок.
    const c = Math.cos(ram.ang);
    const s = Math.sin(ram.ang);
    const tip = radius * (2.1 + ram.charge * 1.6);
    g.fillStyle = '#ffd43b';
    g.beginPath();
    g.moveTo(x + c * tip, y + s * tip);
    g.lineTo(x + c * radius * 1.65 - s * radius * 0.35, y + s * radius * 1.65 + c * radius * 0.35);
    g.lineTo(x + c * radius * 1.65 + s * radius * 0.35, y + s * radius * 1.65 - c * radius * 0.35);
    g.fill();
  }
  drawRam(g, {
    x,
    y,
    radius,
    ang: ram.ang,
    color: who.color,
    skin: who.skin,
    charge: ram.charge,
    flags: ram.flags,
    speed: Math.hypot(ram.vx, ram.vy),
    t: data.t + ram.idx,
    dizzy: who.dizzy,
  });
  if (ram.charge > 0) {
    g.lineCap = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.arc(x, y, radius * 1.32, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = ram.charge >= 1 ? '#ff3b30' : '#ff922b';
    g.beginPath();
    g.arc(x, y, radius * 1.32, -Math.PI / 2, -Math.PI / 2 + ram.charge * Math.PI * 2);
    g.stroke();
  }
}

function drawTag(
  g: CanvasRenderingContext2D,
  cam: Camera,
  ram: RamView,
  who: RamInfo,
  data: SceneData,
): void {
  const x = cam.cx + ram.x * cam.scale;
  const top = cam.cy + ram.y * cam.scale - radiusOf(ram) * cam.scale * 1.35;
  const nick = who.nick.length > 10 ? `${who.nick.slice(0, 9)}…` : who.nick;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.font = `${who.isMe ? 800 : 600} 11px system-ui`;
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,30,60,0.75)';
  g.strokeText(`${who.avatar} ${nick}`, x, top);
  g.fillStyle = who.isMe ? '#ffe066' : '#fff';
  g.fillText(`${who.avatar} ${nick}`, x, top);
  if (!who.isMe || !data.youLabel) return;
  const y = top - 18 - Math.abs(Math.sin(data.t * 5)) * 6;
  g.font = '800 15px system-ui';
  g.lineWidth = 4;
  g.strokeText(data.youLabel, x, y - 8);
  g.fillText(data.youLabel, x, y - 8);
  g.fillText('▼', x, y + 7);
}
