import { h } from '@party/ui';
import type { TFunction } from '@party/ui';
import { RULES } from '../shared/config.js';
import type { Device } from '../shared/types.js';
import { throttle } from './util.js';

export interface Control {
  el: HTMLElement;
  /** Значение с сервера: DOM не пересоздаётся, меняются только классы и атрибуты. */
  set(value: number): void;
  destroy(): void;
}

/** Локальное нажатие показывается сразу; эхо сервера догоняет спустя это время. */
const ECHO_MS = 500;

function optimistic(show: (v: number) => void): {
  local(v: number): void;
  server(v: number): void;
  stop(): void;
} {
  let latest = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  return {
    local(v) {
      show(v);
      stop();
      timer = setTimeout(() => {
        timer = undefined;
        show(latest);
      }, ECHO_MS);
    },
    server(v) {
      latest = v;
      if (timer === undefined) show(v);
    },
    stop,
  };
}

/** Тап с мгновенной реакцией на pointerdown; клавиатура приходит как click с detail 0. */
function onTap(el: HTMLElement, fn: () => void): void {
  el.addEventListener('pointerdown', (e) => {
    if (e.button === 0) fn();
  });
  el.addEventListener('click', (e) => {
    if (e.detail === 0) fn();
  });
}

function pulse(el: HTMLElement): void {
  el.classList.remove('sp-pulse');
  void el.offsetWidth;
  el.classList.add('sp-pulse');
}

function pushButton(d: Device, t: TFunction, send: (v: number) => void): Control {
  const gate = throttle(100);
  const el = h('button', { type: 'button', class: 'sp-push', 'aria-label': d.name }, t('sp.press'));
  onTap(el, () =>
    gate(() => {
      pulse(el);
      send(1);
    }),
  );
  return { el, set: () => undefined, destroy: () => undefined };
}

function toggle(d: Device, t: TFunction, send: (v: number) => void): Control {
  let value = d.value;
  const gate = throttle(150);
  const lamp = h('span', { class: 'sp-toggle__label' });
  const el = h('button', { type: 'button', class: 'sp-toggle', 'aria-label': d.name }, [
    h('span', { class: 'sp-toggle__slot' }, h('span', { class: 'sp-toggle__lever' })),
    lamp,
  ]);
  const echo = optimistic((v) => {
    value = v;
    el.classList.toggle('sp-toggle--on', v === 1);
    el.setAttribute('aria-pressed', v === 1 ? 'true' : 'false');
    lamp.textContent = t(v === 1 ? 'sp.on' : 'sp.off');
  });
  el.addEventListener('click', () =>
    gate(() => {
      const next = value === 1 ? 0 : 1;
      echo.local(next);
      send(next);
    }),
  );
  echo.server(d.value);
  return { el, set: echo.server, destroy: echo.stop };
}

/** Ползунок 0–4: значение уходит на сервер только при отпускании. */
function slider(d: Device, send: (v: number) => void): Control {
  const max = RULES.sliderMax;
  let value = d.value;
  let drag: number | null = null;
  const knob = h('span', { class: 'sp-slider__knob' });
  const ticks = Array.from({ length: max + 1 }, (_, i) =>
    h('span', { class: 'sp-slider__tick' }, String(i)),
  );
  const track = h('span', { class: 'sp-slider__track' }, knob);
  const el = h(
    'div',
    {
      class: 'sp-slider',
      role: 'slider',
      tabindex: 0,
      'aria-label': d.name,
      'aria-valuemin': 0,
      'aria-valuemax': max,
    },
    [track, h('span', { class: 'sp-slider__ticks' }, ticks)],
  );
  const show = (v: number): void => {
    knob.style.left = `${(v / max) * 100}%`;
    ticks.forEach((x, i) => x.classList.toggle('sp-slider__tick--on', i === v));
    el.setAttribute('aria-valuenow', String(v));
  };
  const echo = optimistic((v) => {
    value = v;
    if (drag === null) show(v);
  });
  const at = (e: PointerEvent): number => {
    const r = track.getBoundingClientRect();
    const k = r.width > 0 ? (e.clientX - r.left) / r.width : 0;
    return Math.round(Math.min(1, Math.max(0, k)) * max);
  };
  const commit = (v: number): void => {
    echo.local(v);
    send(v);
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    drag = at(e);
    show(drag);
  });
  el.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    drag = at(e);
    show(drag);
  });
  el.addEventListener('pointerup', (e) => {
    if (drag === null) return;
    const v = at(e);
    drag = null;
    commit(v);
  });
  el.addEventListener('pointercancel', () => {
    drag = null;
    show(value);
  });
  el.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    commit(Math.min(max, Math.max(0, value + step)));
  });
  echo.server(d.value);
  return { el, set: echo.server, destroy: echo.stop };
}

/** Вентиль: каждый тап — пятая часть оборота. */
function crank(d: Device, t: TFunction, send: (v: number) => void): Control {
  const gate = throttle(100);
  let angle = d.value * (360 / RULES.crankTaps);
  let value = d.value;
  const wheel = h('span', { class: 'sp-crank__wheel' });
  const dots = Array.from({ length: RULES.crankTaps }, () => h('span', { class: 'sp-crank__dot' }));
  const el = h('button', { type: 'button', class: 'sp-crank', 'aria-label': d.name }, [
    wheel,
    h('span', { class: 'sp-crank__text' }, t('sp.spin')),
    h('span', { class: 'sp-crank__dots' }, dots),
  ]);
  const show = (v: number): void => {
    angle += ((v - value + RULES.crankTaps) % RULES.crankTaps) * (360 / RULES.crankTaps);
    value = v;
    wheel.style.transform = `rotate(${angle}deg)`;
    dots.forEach((x, i) => x.classList.toggle('sp-crank__dot--on', i < v));
  };
  wheel.style.transform = `rotate(${angle}deg)`;
  dots.forEach((x, i) => x.classList.toggle('sp-crank__dot--on', i < value));
  const echo = optimistic(show);
  onTap(el, () =>
    gate(() => {
      echo.local((value + 1) % RULES.crankTaps);
      send(1);
    }),
  );
  echo.server(d.value);
  return { el, set: echo.server, destroy: echo.stop };
}

export function createControl(d: Device, t: TFunction, send: (v: number) => void): Control {
  if (d.kind === 'button') return pushButton(d, t, send);
  if (d.kind === 'toggle') return toggle(d, t, send);
  if (d.kind === 'slider') return slider(d, send);
  return crank(d, t, send);
}
