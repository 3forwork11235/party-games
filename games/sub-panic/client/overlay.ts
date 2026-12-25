import { h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import { MSG_HOLD, MSG_TAP } from '../shared/messages.js';
import type { SubPanicPublicState } from '../shared/types.js';
import { throttle } from './util.js';

const BLOTS = 6;

export interface Overlays {
  /** Полноэкранный оверлей осьминога/крена. */
  event: HTMLElement;
  /** Кляксы поверх пульта. */
  ink: HTMLElement;
  update(state: SubPanicPublicState): void;
  frame(now: number): void;
  spill(): void;
  destroy(): void;
}

export function createOverlays(ctx: GameContext<SubPanicPublicState>): Overlays {
  const { t } = ctx;
  const title = h('div', { class: 'sp-event__title' });
  const hint = h('div', { class: 'sp-event__hint' });
  const octopus = h(
    'button',
    { type: 'button', class: 'sp-octopus', 'aria-label': t('sp.octopus') },
    '🐙',
  );
  const holdBtn = h('button', { type: 'button', class: 'sp-hold p-no-context' }, t('sp.hold'));
  const count = h('div', { class: 'sp-event__count' });
  const fill = h('div', { class: 'sp-event__fill' });
  const event = h('div', { class: 'sp-event', role: 'dialog' }, [
    title,
    hint,
    octopus,
    holdBtn,
    count,
    h('div', { class: 'sp-event__time' }, fill),
  ]);
  event.hidden = true;
  const ink = h('div', { class: 'sp-ink' });

  let kind = '';
  let endsAt = 0;
  let total = 1;
  let held = false;
  const gate = throttle(85);

  const tap = (): void =>
    gate(() => {
      ctx.client.sendGame(MSG_TAP, {});
      octopus.classList.toggle('sp-octopus--hit');
    });
  octopus.addEventListener('pointerdown', tap);
  octopus.addEventListener('click', (e) => {
    if (e.detail === 0) tap();
  });

  const setHeld = (on: boolean): void => {
    if (on === held) return;
    held = on;
    holdBtn.classList.toggle('sp-hold--on', on);
    ctx.client.sendGame(MSG_HOLD, { on });
  };
  holdBtn.addEventListener('pointerdown', (e) => {
    holdBtn.setPointerCapture(e.pointerId);
    setHeld(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
    holdBtn.addEventListener(type, () => setHeld(false));
  }
  holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || !kind || e.repeat) return;
    e.preventDefault();
    if (kind === 'tilt') setHeld(e.type === 'keydown');
    else if (e.type === 'keydown') tap();
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  return {
    event,
    ink,
    update(state) {
      const next = state.phase === 'round' ? state.event : '';
      if (next !== kind) {
        kind = next;
        held = false;
        holdBtn.classList.remove('sp-hold--on');
        event.hidden = !next;
        event.className = `sp-event sp-event--${next}`;
        octopus.hidden = next !== 'octopus';
        holdBtn.hidden = next !== 'tilt';
        if (next) {
          title.textContent = t(`sp.${next}`);
          hint.textContent = t(`sp.${next}Hint`);
          total = Math.max(1, state.eventEndsAt - ctx.client.serverNow());
        }
      }
      if (!next) return;
      endsAt = state.eventEndsAt;
      count.textContent =
        next === 'octopus'
          ? `${Math.min(state.eventCount, state.eventGoal)} / ${state.eventGoal}`
          : t('sp.holdCount', { done: state.eventCount, total: state.eventGoal });
    },
    frame(now) {
      if (kind)
        fill.style.transform = `scaleX(${Math.min(1, Math.max(0, (endsAt - now) / total))})`;
    },
    spill() {
      ink.textContent = '';
      for (let i = 0; i < BLOTS; i++) {
        const blot = h('button', { type: 'button', class: 'sp-blot', 'aria-label': t('sp.blot') });
        blot.style.left = `${(i % 2) * 45 + Math.random() * 18}%`;
        blot.style.top = `${Math.floor(i / 2) * 30 + Math.random() * 10}%`;
        blot.addEventListener('pointerdown', () => blot.remove());
        blot.addEventListener('click', () => blot.remove());
        ink.append(blot);
      }
    },
    destroy() {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      event.remove();
      ink.remove();
    },
  };
}
