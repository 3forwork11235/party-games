import { h } from '@party/ui';
import { TEXT_MAX } from '../shared/config.js';
import { MSG_TEXT, type YouMessage } from '../shared/messages.js';
import { phrasesOf } from '../shared/phrases.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { createDrawingView } from './drawingView.js';
import { fitSquare } from './paint.js';
import { button, readyCount, skinClass, type Ctx } from './util.js';

/** Задержка отправки черновика. */
export const DRAFT_MS = 700;

export interface TextPanel {
  el: HTMLElement;
  update(state: State, you: YouMessage | null): void;
  destroy(): void;
}

/** Стадии `write` (своя фраза) и `guess` (что на рисунке). */
export function createTextPanel(ctx: Ctx): TextPanel {
  const { t, me } = ctx;
  let key = '';
  let loaded = false;
  let done = false;
  let last: State | null = null;
  let draft: ReturnType<typeof setTimeout> | undefined;

  const head = h('div', { class: 'dc-head' });
  const big = h('div', { class: 'dc-bigemoji' }, '💡');
  const view = createDrawingView(skinClass(ctx));
  const fit = h('div', { class: 'dc-fit' }, [view.el]);
  const unfit = fitSquare(fit, view.el, () => {});
  const input = h('input', {
    type: 'text',
    class: 'p-input dc-input',
    maxlength: TEXT_MAX,
    enterkeyhint: 'done',
    autocomplete: 'off',
  });
  const dice = button('dc-dice', '🎲', () => {
    const list = phrasesOf(last?.lang ?? 'ru');
    input.value = list[Math.floor(Math.random() * list.length)] ?? '';
    send(false);
    refresh();
  });
  dice.title = t('doodle.write.dice');
  dice.setAttribute('aria-label', t('doodle.write.dice'));
  const doneBtn = button('p-btn--primary dc-done', '', () => toggle());
  const status = h('div', { class: 'dc-status' });
  const row = h('div', { class: 'dc-row' }, [input, dice]);
  const el = h('div', { class: 'dc-panel dc-text' }, [head, big, fit, row, doneBtn, status]);

  const stopDraft = (): void => {
    clearTimeout(draft);
    draft = undefined;
  };
  const send = (asDone: boolean): void => {
    stopDraft();
    ctx.client.sendGame(MSG_TEXT, { text: input.value, done: asDone });
  };
  const toggle = (): void => {
    if (!loaded || (!done && input.value.trim() === '')) return;
    done = !done;
    send(done);
    refresh();
  };
  input.addEventListener('input', () => {
    draft ??= setTimeout(() => send(false), DRAFT_MS);
    refresh();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !done) {
      e.preventDefault();
      toggle();
    }
  });

  const refresh = (): void => {
    if (!last) return;
    input.disabled = dice.disabled = done || !loaded;
    doneBtn.textContent = t(done ? 'doodle.edit' : 'doodle.done');
    doneBtn.disabled = !loaded || (!done && input.value.trim() === '');
    const count = readyCount(last, me, done);
    status.textContent = `${t('doodle.ready', count)}${done ? ` · ${t('doodle.wait')}` : ''}`;
  };

  return {
    el,
    update(state, you) {
      last = state;
      const next = `${state.round}/${state.step}`;
      const guess = state.stage === 'guess';
      if (next !== key) {
        key = next;
        loaded = done = false;
        stopDraft();
        input.value = '';
        input.placeholder = t(guess ? 'doodle.guess.placeholder' : 'doodle.write.placeholder');
        const title = t(guess ? 'doodle.guess.title' : 'doodle.write.title');
        head.textContent = `${title} · ${state.step + 1}/${state.steps}`;
        big.hidden = guess;
        fit.hidden = !guess;
        dice.hidden = guess;
        view.set([]);
      }
      if (you && !loaded) {
        loaded = true;
        done = you.mine.done;
        if (!input.value) input.value = you.mine.text;
        if (guess) view.set(you.drawing ?? [], true);
      }
      refresh();
    },
    destroy() {
      stopDraft();
      unfit();
      view.destroy();
      el.remove();
    },
  };
}
