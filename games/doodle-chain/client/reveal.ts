import { clear, h } from '@party/ui';
import type { GameView } from '@party/ui/app-shell';
import { MSG_HELLO, type PageMessage } from '../shared/messages.js';
import { isFixed, pageKey } from '../shared/scoring.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { createDrawingView, type DrawingView } from './drawingView.js';
import { saveAlbum } from './save.js';
import { albumPages, getPage, listenPages } from './store.js';
import { button, chip, listOf, nickOf, reactionCounts, skinClass, type Ctx } from './util.js';

/** roundEnd: лучшие страницы круга, таблица реакций и очков, сохранение альбомов. */
export function mountRoundEnd(container: HTMLElement, ctx: Ctx): GameView<State> {
  const { t } = ctx;
  let last: State | null = null;
  let sig = '';
  let asked = false;
  const views: DrawingView[] = [];
  const root = h('div', { class: 'dc-reveal' });
  container.append(root);
  const off = listenPages(ctx.client, () => {
    if (last) render(last);
  });

  function bestCard(state: State, page: PageMessage, votes: number): HTMLElement {
    let body: HTMLElement;
    if (page.kind === 'draw') {
      const view = createDrawingView(skinClass(ctx));
      views.push(view);
      body = view.el;
    } else body = h('div', { class: `dc-bubble dc-bubble--${page.kind}` }, page.text ?? '');
    return h('div', { class: 'dc-best' }, [
      body,
      h(
        'div',
        { class: 'dc-page__who' },
        `${t('doodle.end.author', { name: nickOf(state, page.author) })} · ❤️ ${votes}`,
      ),
    ]);
  }

  function render(state: State): void {
    const counts = reactionCounts(state);
    const order = listOf(state.order);
    const best = (state.best ?? '').split(',').filter(Boolean);
    const found = best.flatMap((key) => {
      const [a, p] = key.split('/').map(Number);
      const page = getPage(a ?? -1, p ?? -1);
      return page ? [page] : [];
    });
    if (found.length < best.length && !asked) {
      asked = true;
      ctx.client.sendGame(MSG_HELLO, {});
    }
    const albums = order.map((_, i) => albumPages(i));
    const players = [...state.players.values()].sort((a, b) => b.roundScore - a.roundScore);
    const next = [
      best.join(),
      found.length,
      albums.map((a) => a.length).join(),
      players.map((p) => `${p.id}:${p.roundScore}`).join(),
      [...counts].join(),
    ].join('|');
    if (next === sig) return;
    sig = next;
    views.splice(0).forEach((v) => v.destroy());
    clear(root);

    root.append(
      h('div', { class: 'dc-head' }, t(best.length ? 'doodle.end.best' : 'doodle.end.none')),
    );
    for (const page of found) {
      root.append(bestCard(state, page, counts.get(pageKey(page.album, page.page)) ?? 0));
      if (page.kind === 'draw') views[views.length - 1]?.set(page.strokes ?? [], true);
    }

    // реакции по авторам: страница s альбома a принадлежит order[(a + s) % n]
    const got = new Map<string, number>();
    for (const [key, n] of counts) {
      const [a, p] = key.split('/').map(Number);
      const id = order[((a ?? 0) + (p ?? 0)) % Math.max(1, order.length)] ?? '';
      got.set(id, (got.get(id) ?? 0) + n);
    }
    root.append(
      h(
        'div',
        { class: 'dc-table' },
        players.map((p, i) => {
          const row = h('div', { class: 'dc-table__row' }, [
            chip(state, p.id),
            h('span', { title: t('doodle.end.reactions') }, `😂 ${got.get(p.id) ?? 0}`),
            h('span', { class: 'p-plus' }, `+${p.roundScore}`),
          ]);
          row.style.setProperty('--i', String(i));
          return row;
        }),
      ),
    );

    const fixed = albums.flatMap((pages, i) =>
      pages.length === state.steps && isFixed(pages) ? [nickOf(state, order[i] ?? '')] : [],
    );
    if (fixed.length > 0) {
      root.append(
        h('div', { class: 'dc-status' }, t('doodle.end.fixedList', { names: fixed.join(', ') })),
      );
    }
    const saves = albums.flatMap((pages, i) =>
      pages.length === state.steps && pages.length > 0
        ? [
            button('dc-save', t('doodle.end.album', { name: nickOf(state, order[i] ?? '') }), () =>
              saveAlbum(ctx, state, pages),
            ),
          ]
        : [],
    );
    if (saves.length > 0) root.append(h('div', { class: 'dc-actions dc-actions--wrap' }, saves));
  }

  return {
    update(state) {
      last = state;
      render(state);
    },
    destroy() {
      off();
      views.splice(0).forEach((v) => v.destroy());
      root.remove();
    },
  };
}
