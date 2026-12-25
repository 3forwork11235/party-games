import { h } from '@party/ui';
import { keysVector, stickVector, type InputState } from './sender.js';

const STICK_R = 56;
const KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export interface Controls {
  read(): InputState;
  /** false — баран упал или раунд не идёт: джойстик и кнопка прячутся, ввод пуст. */
  setEnabled(on: boolean): void;
  destroy(): void;
}

export interface ControlsOptions {
  stage: HTMLElement;
  label: string;
  /** Тап по полю, когда управление выключено (снежок). Координаты относительно stage. */
  onTap(x: number, y: number): void;
}

/** Плавающий джойстик + кнопка рывка (мультитач) и WASD/стрелки + пробел. */
export function createControls({ stage, label, onTap }: ControlsOptions): Controls {
  const knob = h('div', { class: 'ram-stick__knob' });
  const stick = h('div', { class: 'ram-stick' }, [knob]);
  const button = h('button', { type: 'button', class: 'ram-dash' }, label);
  stick.hidden = true;
  stage.append(stick, button);

  let enabled = false;
  let movePointer: number | null = null;
  let dashPointer: number | null = null;
  let origin = { x: 0, y: 0 };
  let vec = { x: 0, y: 0 };
  const keys = new Set<string>();
  let space = false;

  const local = (e: PointerEvent): { x: number; y: number } => {
    const box = stage.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const paint = (): void => {
    stick.style.transform = `translate(${origin.x - STICK_R}px, ${origin.y - STICK_R}px)`;
    knob.style.transform = `translate(${vec.x * STICK_R * 0.7}px, ${vec.y * STICK_R * 0.7}px)`;
  };
  const dropStick = (): void => {
    movePointer = null;
    vec = { x: 0, y: 0 };
    stick.hidden = true;
  };
  const dropDash = (): void => {
    dashPointer = null;
    button.classList.toggle('ram-dash--on', space);
  };

  const down = (e: PointerEvent): void => {
    e.preventDefault();
    const p = local(e);
    if (!enabled) return onTap(p.x, p.y);
    if (movePointer !== null) return;
    movePointer = e.pointerId;
    stage.setPointerCapture(e.pointerId);
    origin = p;
    vec = { x: 0, y: 0 };
    stick.hidden = false;
    paint();
  };
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== movePointer) return;
    const p = local(e);
    const dx = p.x - origin.x;
    const dy = p.y - origin.y;
    const len = Math.hypot(dx, dy);
    // Палец ушёл далеко — тянем основание за ним, чтобы разворот был мгновенным.
    if (len > STICK_R) {
      origin = { x: p.x - (dx / len) * STICK_R, y: p.y - (dy / len) * STICK_R };
    }
    vec = stickVector(p.x - origin.x, p.y - origin.y, STICK_R);
    paint();
  };
  const up = (e: PointerEvent): void => {
    if (e.pointerId === movePointer) dropStick();
  };

  const dashDown = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    dashPointer = e.pointerId;
    button.setPointerCapture(e.pointerId);
    button.classList.add('ram-dash--on');
  };
  const dashUp = (e: PointerEvent): void => {
    if (e.pointerId === dashPointer) dropDash();
  };

  const key = (e: KeyboardEvent): void => {
    const pressed = e.type === 'keydown';
    if (e.code === 'Space') space = pressed;
    else if (KEYS.has(e.code)) {
      if (pressed) keys.add(e.code);
      else keys.delete(e.code);
    } else return;
    if (enabled) e.preventDefault();
    button.classList.toggle('ram-dash--on', space || dashPointer !== null);
  };
  const reset = (): void => {
    keys.clear();
    space = false;
    dropStick();
    dropDash();
  };
  const noMenu = (e: Event): void => e.preventDefault();

  stage.addEventListener('pointerdown', down);
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('contextmenu', noMenu);
  button.addEventListener('pointerdown', dashDown);
  button.addEventListener('pointerup', dashUp);
  button.addEventListener('pointercancel', dashUp);
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);
  window.addEventListener('blur', reset);
  button.hidden = true;

  return {
    read() {
      if (!enabled) return { x: 0, y: 0, charge: false };
      const k = keysVector(keys);
      const v = k.x !== 0 || k.y !== 0 ? k : vec;
      return { x: v.x, y: v.y, charge: space || dashPointer !== null };
    },
    setEnabled(on) {
      if (on === enabled) return;
      enabled = on;
      button.hidden = !on;
      if (!on) {
        dropStick();
        dropDash();
      }
    },
    destroy() {
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerup', up);
      stage.removeEventListener('pointercancel', up);
      stage.removeEventListener('contextmenu', noMenu);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', reset);
      stick.remove();
      button.remove();
    },
  };
}
