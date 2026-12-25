import { h } from '@party/ui';
import type { FrameMessage } from '../shared/messages.js';
import { Effects, FLIGHT_MS } from './effects.js';
import { FrameBuffer, type Pos } from './interp.js';
import { drawPenguin, type PenguinPose } from './penguin.js';
import { drawLive, paintScene } from './scene.js';
import { BODY_DY, clampToField, pickTarget, toWorld, VIEW } from './view.js';

export type Mode = 'walk' | 'throw';

/** То, что знает игра и чего нет в кадрах. */
export interface FieldData {
  down: ReadonlySet<number>;
  /** Раскрытые маски: id пингвина → подпись. */
  masks: ReadonlyMap<number, string>;
  me: number | null;
  skin: string | undefined;
  mode: Mode;
  canThrow: boolean;
}

export interface FieldHandlers {
  onWalk(p: Pos): void;
  onThrow(id: number): void;
}

interface Bird extends PenguinPose {
  last: Pos;
  fallAt: number | null;
}

const FALL_MS = 300;
const INTRO_MS = 2500;

export function createField(label: string, on: FieldHandlers) {
  const canvas = h('canvas', { class: 'pg-canvas', 'aria-label': label });
  const el = h('div', { class: 'pg-field' }, [canvas]);
  const g = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frames = new FrameBuffer();
  const fx = new Effects(calm);
  const birds: Bird[] = [];
  let scene: HTMLCanvasElement | null = null;
  let size = 0;
  let data: FieldData = {
    down: new Set(),
    masks: new Map(),
    me: null,
    skin: undefined,
    mode: 'walk',
    canThrow: false,
  };
  let shown: Pos[] = [];
  let mark: { until: number; label: string } | null = null;
  let pressed = false;
  let pointer: Pos | null = null;
  let ripple: (Pos & { at: number }) | null = null;
  let raf = 0;
  let prev = performance.now();

  const resize = (): void => {
    const next = Math.round(canvas.clientWidth);
    if (next <= 0 || next === size) return;
    size = next;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * dpr);
    g?.setTransform(dpr, 0, 0, dpr, 0, 0);
    scene = paintScene(size, dpr);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const skip = (id: number): boolean => id === data.me || data.down.has(id);
  const aimed = (): number | null => (pointer ? pickTarget(pointer, shown, skip) : null);

  const at = (e: PointerEvent): Pos => {
    const r = canvas.getBoundingClientRect();
    return toWorld(e.clientX - r.left, e.clientY - r.top, r.width);
  };
  const throwAt = (p: Pos): void => {
    const id = pickTarget(p, shown, skip);
    if (id !== null && data.canThrow) on.onThrow(id);
  };
  const onDown = (e: PointerEvent): void => {
    e.preventDefault();
    const p = at(e);
    if (e.button === 2) throwAt(p);
    else if (e.button !== 0) return;
    else if (data.mode === 'throw') {
      // Бросок — на отпускании: палец можно подвинуть и прицелиться.
      pressed = true;
      pointer = p;
      canvas.setPointerCapture(e.pointerId);
    } else {
      const target = clampToField(p);
      ripple = { ...target, at: performance.now() };
      on.onWalk(target);
    }
  };
  const onMove = (e: PointerEvent): void => {
    if (pressed || e.pointerType === 'mouse') pointer = at(e);
  };
  const onUp = (e: PointerEvent): void => {
    if (!pressed) return;
    pressed = false;
    throwAt(at(e));
    if (e.pointerType !== 'mouse') pointer = null;
  };
  const onCancel = (): void => {
    pressed = false;
    pointer = null;
  };
  const onMenu = (e: Event): void => e.preventDefault();
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onCancel);
  canvas.addEventListener('contextmenu', onMenu);

  function pose(id: number, p: Pos, now: number, dt: number): Bird {
    let b = birds[id];
    if (!b) {
      const a = id * 2.4;
      b = {
        last: p,
        fallAt: null,
        fx: Math.cos(a),
        fy: Math.abs(Math.sin(a)),
        step: id,
        walk: 0,
        time: now,
        seed: id,
        fall: 0,
      };
      birds[id] = b;
    }
    const dx = p.x - b.last.x;
    const dy = p.y - b.last.y;
    const d = Math.hypot(dx, dy);
    const moving = dt > 0 && d / dt > 0.0002 && d < 1;
    const ease = Math.min(1, dt / 120);
    b.walk += ((moving ? 1 : 0) - b.walk) * ease;
    if (moving) {
      b.fx += (dx / d - b.fx) * ease;
      b.fy += (dy / d - b.fy) * ease;
      b.step += d * 11;
    }
    b.last = p;
    b.time = now;
    if (!data.down.has(id)) b.fallAt = null;
    else b.fallAt ??= now;
    b.fall = b.fallAt === null ? 0 : Math.min(1, Math.max(0, (now - b.fallAt) / FALL_MS));
    return b;
  }

  function nameTag(text: string, x: number, y: number): void {
    if (!g) return;
    g.font = 'bold 13px system-ui, sans-serif';
    g.textAlign = 'center';
    const w = g.measureText(text).width + 12;
    const cx = Math.min(size - w / 2 - 2, Math.max(w / 2 + 2, x));
    const cy = Math.max(12, y);
    g.fillStyle = 'rgba(18,30,56,0.88)';
    g.beginPath();
    g.roundRect(cx - w / 2, cy - 11, w, 20, 10);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(text, cx, cy + 4);
  }

  function ring(x: number, y: number, r: number, color: string, width: number): void {
    if (!g) return;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
  }

  function draw(now: number): void {
    raf = requestAnimationFrame(draw);
    const dt = now - prev;
    prev = now;
    if (!g || !scene) return;
    const u = size / VIEW.size;
    const sx = (v: number): number => (v - VIEW.x0) * u;
    const sy = (v: number): number => (v - VIEW.y0) * u;
    shown = frames.sample(now);
    g.drawImage(scene, 0, 0, size, size);
    drawLive(g, u, now);
    fx.drawPrints(g, u, now);
    if (ripple && now - ripple.at < 350) {
      const k = (now - ripple.at) / 350;
      ring(
        sx(ripple.x),
        sy(ripple.y),
        (0.15 + k * 0.3) * u,
        `rgba(40,100,160,${0.5 * (1 - k)})`,
        1.5,
      );
    }
    const marked = mark && now < mark.until ? mark : null;
    const order = shown
      .map((_, id) => id)
      .sort((a, b) => (shown[a] as Pos).y - (shown[b] as Pos).y);
    for (const id of order) {
      const p = shown[id] as Pos;
      const b = pose(id, p, now, dt);
      if (b.walk > 0.5 && !calm) fx.trail(id, p, now);
      // Скин виден только пока показана метка: иначе сосед по дивану тебя вычислит.
      drawPenguin(g, sx(p.x), sy(p.y), u, b, marked && id === data.me ? data.skin : undefined);
    }
    for (const [id, text] of data.masks) {
      const p = shown[id];
      if (p) nameTag(text, sx(p.x), sy(p.y - 1.5));
    }
    const mine = data.me === null ? undefined : shown[data.me];
    if (marked && mine) {
      const pulse = 1 + Math.sin(now / 130) * 0.08;
      ring(sx(mine.x), sy(mine.y - BODY_DY), 0.95 * u * pulse, '#ffb703', marked.label ? 3 : 1.5);
      if (marked.label) nameTag(marked.label, sx(mine.x), sy(mine.y - 2));
    }
    fx.drawTop(g, u, now);
    if (data.mode === 'throw') {
      const id = data.canThrow ? aimed() : null;
      const p = id === null ? undefined : shown[id];
      if (p) {
        const x = sx(p.x);
        const y = sy(p.y - BODY_DY);
        ring(x, y, 0.75 * u, '#ff3347', 2.5);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * 0.55 * u, y + Math.sin(a) * 0.55 * u);
          g.lineTo(x + Math.cos(a) * 1.05 * u, y + Math.sin(a) * 1.05 * u);
          g.stroke();
        }
      }
    }
  }
  raf = requestAnimationFrame(draw);

  return {
    el,
    push(frame: FrameMessage): void {
      frames.push(frame, performance.now());
    },
    set(next: FieldData): void {
      data = next;
      el.classList.toggle('pg-field--throw', next.mode === 'throw');
    },
    /** Снежок летит в пингвина, падение — когда долетит. */
    hit(id: number): void {
      const p = shown[id];
      const now = performance.now();
      if (p) fx.snowball(p, now);
      const b = birds[id];
      if (b) b.fallAt = now + FLIGHT_MS;
    },
    /** «Это ты!» в начале раунда; без подписи — тонкая метка на 1 с. */
    showMe(text: string): void {
      mark = { until: performance.now() + (text ? INTRO_MS : 1000), label: text };
    },
    destroy(): void {
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onCancel);
      canvas.removeEventListener('contextmenu', onMenu);
      el.remove();
    },
  };
}
