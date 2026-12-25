import { h } from '@party/ui';
import type { GameView } from '@party/ui/app-shell';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { createDrawPanel } from './drawPanel.js';
import { createShowPanel } from './show.js';
import { clearPages, getPage, listenPages } from './store.js';
import { createTextPanel } from './textPanel.js';
import { listOf, type Ctx } from './util.js';
import { createYouTracker } from './you.js';

/** countdown → стадии round: write/guess (текст), draw (холст), show (альбомы). */
export function mountGame(container: HTMLElement, ctx: Ctx): GameView<State> {
  const { t, me } = ctx;
  let last: State | null = null;
  let raf = 0;

  const refresh = (): void => {
    if (last) render(last);
  };
  const tracker = createYouTracker(ctx.client, refresh);
  const offPages = listenPages(ctx.client, refresh);
  const text = createTextPanel(ctx);
  const draw = createDrawPanel(ctx);
  const show = createShowPanel(ctx);

  const countNum = h('div', { class: 'dc-count__num' });
  const countText = h('div', { class: 'dc-count__text' });
  const count = h('div', { class: 'dc-count' }, [
    h('div', { class: 'dc-bigemoji dc-wiggle' }, '✏️'),
    countNum,
    countText,
  ]);
  const watch = h('div', { class: 'dc-count' }, [h('div', { class: 'dc-count__text' })]);
  const root = h('div', { class: 'dc-root' }, [count, watch, text.el, draw.el, show.el]);
  container.append(root);

  const tick = (): void => {
    raf = 0;
    if (!last || last.phase !== 'countdown') return;
    const left = Math.max(0, last.phaseEndsAt - ctx.client.serverNow());
    countNum.textContent = String(Math.max(1, Math.ceil(left / 1000)));
    raf = requestAnimationFrame(tick);
  };

  function render(state: State): void {
    const stage = state.phase === 'round' ? state.stage : '';
    const playing = listOf(state.order).includes(me);
    const input = stage === 'write' || stage === 'draw' || stage === 'guess';
    const you = tracker.get(state.round, state.step);

    count.hidden = !(state.phase === 'countdown' || (state.phase === 'round' && stage === ''));
    countText.textContent = `${t('doodle.round', { n: state.round, total: state.totalRounds })} · ${t('doodle.getReady')}`;
    watch.hidden = !(input && !playing);
    (watch.firstChild as HTMLElement).textContent = t('doodle.spectator');
    text.el.hidden = !(playing && (stage === 'write' || stage === 'guess'));
    draw.el.hidden = !(playing && stage === 'draw');
    show.el.hidden = stage !== 'show';
    if (!text.el.hidden) text.update(state, you);
    if (!draw.el.hidden) draw.update(state, you);
    if (stage === 'show') show.update(state);
    tracker.sync(
      (input && playing && !you) || (stage === 'show' && !getPage(state.album, state.page)),
    );
  }

  return {
    update(state) {
      last = state;
      if (state.phase === 'countdown') {
        clearPages();
        if (!raf) tick();
      }
      render(state);
    },
    destroy() {
      cancelAnimationFrame(raf);
      tracker.destroy();
      offPages();
      text.destroy();
      draw.destroy();
      show.destroy();
      root.remove();
    },
  };
}
