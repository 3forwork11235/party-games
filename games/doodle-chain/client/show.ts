import { clear, h } from '@party/ui';
import { NEXT_GAP_MS, REACTIONS } from '../shared/config.js';
import { MSG_NEXT, MSG_REACT, type PageMessage } from '../shared/messages.js';
import { isFixed, pageKey, reactionKey } from '../shared/scoring.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { createDrawingView, type DrawingView } from './drawingView.js';
import { saveAlbum } from './save.js';
import { albumPages, getPage } from './store.js';
import { button, nickOf, reactionsOf, skinClass, type Ctx } from './util.js';

const TITLE_KEY = { write: 'wrote', draw: 'drew', guess: 'guessed' } as const;

export interface ShowPanel {
  el: HTMLElement;
  update(state: State): void;
  destroy(): void;
}

/** Альбом лентой: страницы появляются по одной, реакции и летящие эмодзи. */
export function createShowPanel(ctx: Ctx): ShowPanel {
  const { t, me } = ctx;
  let last: State | null = null;
  let album = '';
  let pageSig = '';
  let seen: Map<string, number> | null = null;
  let gap: ReturnType<typeof setTimeout> | undefined;
  let canNext = false;
  const items: { el: HTMLElement; tally: HTMLElement }[] = [];
  const views: DrawingView[] = [];

  const head = h('div', { class: 'dc-head' });
  const feed = h('div', { class: 'dc-feed' });
  const fly = h('div', { class: 'dc-fly', 'aria-hidden': 'true' });
  const own = h('div', { class: 'dc-status' }, t('doodle.show.own'));
  const reacts = REACTIONS.map((emoji, r) =>
    button('dc-react', emoji, () => {
      if (last) ctx.client.sendGame(MSG_REACT, { page: last.page, r });
    }),
  );
  const bar = h('div', { class: 'dc-reacts' }, reacts);
  const next = button('p-btn--primary dc-next', t('doodle.show.next'), () => {
    ctx.client.sendGame(MSG_NEXT, {});
  });
  const save = button('dc-save', t('doodle.show.save'), () => {
    if (last) saveAlbum(ctx, last, albumPages(last.album));
  });
  const actions = h('div', { class: 'dc-actions' }, [save, next]);
  const el = h('div', { class: 'dc-panel dc-show' }, [head, feed, bar, own, actions, fly]);

  const scrollDown = (): void => {
    feed.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' });
  };

  function stamp(state: State, pages: PageMessage[]): HTMLElement {
    const fixed = isFixed(pages);
    const guess = [...pages].reverse().find((p) => p.kind === 'guess');
    return h('div', { class: `dc-stamp${fixed ? ' dc-stamp--ok' : ''}` }, [
      h('div', { class: 'dc-stamp__title' }, t(fixed ? 'doodle.show.fixed' : 'doodle.show.broken')),
      h('div', {}, t('doodle.show.was', { text: pages[0]?.text ?? '' })),
      h('div', {}, t('doodle.show.became', { text: guess?.text ?? '' })),
    ]);
  }

  function addItem(state: State, page: PageMessage): void {
    const title = t(`doodle.show.${TITLE_KEY[page.kind]}`, { name: nickOf(state, page.author) });
    const avatar = state.players.get(page.author)?.avatar ?? '🙂';
    const tally = h('div', { class: 'dc-tally' });
    let body: HTMLElement;
    if (page.kind === 'draw') {
      const view = createDrawingView(skinClass(ctx));
      views.push(view);
      body = view.el;
    } else body = h('div', { class: `dc-bubble dc-bubble--${page.kind}` }, page.text ?? '');
    const item = h('div', { class: `dc-page dc-page--${page.page % 2 ? 'right' : 'left'}` }, [
      h('div', { class: 'dc-page__who' }, `${avatar} ${title}`),
      body,
      tally,
    ]);
    items.push({ el: item, tally });
    feed.append(item);
    if (page.kind === 'draw') views[views.length - 1]?.set(page.strokes ?? [], true);
    if (page.page === state.steps - 1) {
      feed.append(stamp(state, albumPages(page.album)));
    }
  }

  function burst(emoji: string): void {
    const node = h('span', { class: 'dc-fly__one' }, emoji);
    node.style.left = `${5 + Math.random() * 85}%`;
    node.addEventListener('animationend', () => node.remove());
    fly.append(node);
  }

  function reset(): void {
    views.splice(0).forEach((v) => v.destroy());
    items.length = 0;
    clear(feed);
  }

  function render(state: State): void {
    const id = `${state.round}/${state.album}`;
    if (id !== album) {
      album = id;
      reset();
    }
    while (items.length <= state.page) {
      const page = getPage(state.album, items.length);
      if (!page) break;
      addItem(state, page);
      requestAnimationFrame(scrollDown);
    }
    head.textContent = `📖 ${t('doodle.show.album', { name: nickOf(state, state.albumOwner) })} · ${state.album + 1}/${state.order.length}`;

    const reactions = reactionsOf(state);
    items.forEach((item, i) => {
      const prefix = `${pageKey(state.album, i)}/`;
      const counts = REACTIONS.map((emoji, r) => {
        const n = [...reactions].filter(([k, v]) => v === r && k.startsWith(prefix)).length;
        return n > 0 ? `${emoji}${n}` : '';
      }).join(' ');
      if (item.tally.textContent !== counts.trim()) item.tally.textContent = counts.trim();
    });
    const current = `${pageKey(state.album, state.page)}/`;
    for (const [k, r] of reactions) {
      if (seen && seen.get(k) !== r && k.startsWith(current)) burst(REACTIONS[r] ?? '');
    }
    seen = reactions;

    const sig = `${id}/${state.page}`;
    if (sig !== pageSig) {
      pageSig = sig;
      canNext = false;
      clearTimeout(gap);
      gap = setTimeout(() => {
        canNext = true;
        next.disabled = false;
      }, NEXT_GAP_MS + 100);
    }
    const author = getPage(state.album, state.page)?.author;
    const mine = reactions.get(reactionKey(state.album, state.page, me));
    reacts.forEach((b, r) => {
      b.disabled = !author || author === me;
      b.setAttribute('aria-pressed', String(mine === r));
    });
    own.hidden = author !== me;
    bar.hidden = author === me;
    next.hidden = state.albumOwner !== me && state.hostId !== me;
    next.disabled = !canNext;
    save.hidden = albumPages(state.album).length < state.steps;
    actions.hidden = next.hidden && save.hidden;
  }

  return {
    el,
    update(state) {
      last = state;
      render(state);
    },
    destroy() {
      clearTimeout(gap);
      reset();
      el.remove();
    },
  };
}
