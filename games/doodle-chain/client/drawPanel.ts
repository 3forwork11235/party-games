import { h } from '@party/ui';
import { ERASER } from '../shared/drawing.js';
import type { YouMessage } from '../shared/messages.js';
import { MSG_CLEAR, MSG_DONE, MSG_STROKE, MSG_UNDO } from '../shared/messages.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { Outbox } from './outbox.js';
import { createPad } from './pad.js';
import { COLORS, WIDTHS } from './paint.js';
import { button, readyCount, skinClass, type Ctx } from './util.js';

const CONFIRM_MS = 2500;

export interface DrawPanel {
  el: HTMLElement;
  update(state: State, you: YouMessage | null): void;
  destroy(): void;
}

export function createDrawPanel(ctx: Ctx): DrawPanel {
  const { t, me } = ctx;
  const out = new Outbox((type, payload) => ctx.client.sendGame(type, payload));
  let key = '';
  let loaded = false;
  let done = false;
  let last: State | null = null;
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  const head = h('div', { class: 'dc-head' });
  const prompt = h('div', { class: 'dc-prompt' });
  const pad = createPad(
    (s) => out.push(MSG_STROKE, s),
    () => (head.textContent = t('doodle.draw.full')),
  );

  const swatches = COLORS.map((color, c) => {
    const b = h(
      'button',
      {
        type: 'button',
        class: `dc-swatch${c === ERASER ? ' dc-swatch--eraser' : ''}`,
        'aria-label': c === ERASER ? t('doodle.draw.eraser') : t('doodle.draw.color', { n: c + 1 }),
        onClick: () => brush(c, pad.pen.w),
      },
      c === ERASER ? '🧽' : '',
    );
    b.style.backgroundColor = color;
    return b;
  });
  const widths = WIDTHS.map((width, w) => {
    const dot = h('span', { class: 'dc-dot' });
    dot.style.width = dot.style.height = `${Math.max(5, width / 2.4)}px`;
    return h(
      'button',
      {
        type: 'button',
        class: 'dc-tool',
        'aria-label': t('doodle.draw.width', { n: w + 1 }),
        onClick: () => brush(pad.pen.c, w),
      },
      [dot],
    );
  });

  const brush = (c: number, w: number): void => {
    pad.lift();
    pad.pen.c = c;
    pad.pen.w = w;
    swatches.forEach((b, i) => b.setAttribute('aria-pressed', String(i === c)));
    widths.forEach((b, i) => b.setAttribute('aria-pressed', String(i === w)));
  };

  const undo = h(
    'button',
    {
      type: 'button',
      class: 'dc-tool',
      'aria-label': t('doodle.draw.undo'),
      title: t('doodle.draw.undo'),
      onClick: () => {
        pad.undo();
        out.push(MSG_UNDO, {});
      },
    },
    '↩',
  );
  const clearBtn = h(
    'button',
    {
      type: 'button',
      class: 'dc-tool dc-tool--clear',
      title: t('doodle.draw.clear'),
      'aria-label': t('doodle.draw.clear'),
      onClick: () => confirmClear(),
    },
    '🗑',
  );

  const disarm = (): void => {
    clearTimeout(confirmTimer);
    confirmTimer = undefined;
    clearBtn.textContent = '🗑';
    clearBtn.classList.remove('dc-tool--armed');
  };
  const confirmClear = (): void => {
    if (confirmTimer === undefined) {
      clearBtn.textContent = t('doodle.draw.clearSure');
      clearBtn.classList.add('dc-tool--armed');
      confirmTimer = setTimeout(disarm, CONFIRM_MS);
      return;
    }
    disarm();
    pad.clear();
    out.push(MSG_CLEAR, {});
  };

  const doneBtn = button('p-btn--primary dc-done', '', () => {
    pad.lift();
    done = !done;
    out.push(MSG_DONE, { on: done });
    refresh();
  });
  const tools = h('div', { class: 'dc-tools' }, [...widths, undo, clearBtn]);
  const palette = h('div', { class: 'dc-palette' }, swatches);
  const el = h('div', { class: 'dc-panel dc-draw' }, [
    head,
    prompt,
    pad.el,
    palette,
    tools,
    doneBtn,
  ]);

  const refresh = (): void => {
    if (!last) return;
    pad.setEnabled(loaded && !done);
    for (const b of [...swatches, ...widths, undo, clearBtn]) b.disabled = done;
    const count = readyCount(last, me, done);
    doneBtn.textContent = `${t(done ? 'doodle.edit' : 'doodle.done')} · ${count.done}/${count.total}`;
    doneBtn.disabled = !loaded;
  };

  const timer = setInterval(() => {
    const now = performance.now();
    pad.tick(now);
    out.flush(now);
  }, 30);
  brush(0, 1);

  return {
    el,
    update(state, you) {
      last = state;
      const next = `${state.round}/${state.step}`;
      if (next !== key) {
        key = next;
        loaded = done = false;
        out.clear();
        pad.load([]);
        pad.setSkin(skinClass(ctx));
        prompt.textContent = '…';
        disarm();
        brush(0, 1);
        head.textContent = `${t('doodle.draw.title')} · ${state.step + 1}/${state.steps}`;
      }
      if (you && !loaded) {
        loaded = true;
        done = you.mine.done;
        pad.load(you.mine.strokes);
        prompt.textContent = you.prompt;
      }
      refresh();
    },
    destroy() {
      clearInterval(timer);
      clearTimeout(confirmTimer);
      pad.destroy();
      el.remove();
    },
  };
}
