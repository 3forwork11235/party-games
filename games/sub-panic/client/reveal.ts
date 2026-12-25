import { clear, h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import type { SubPanicPublicState } from '../shared/types.js';
import { createBars } from './hud.js';
import { avatarEl, countOf } from './util.js';

const EMOJI = { win: '🎉', sunk: '🫧', late: '⏰' } as const;

/** Итоги погружения: исход, полосы и таблица «выполнил / докричался / очки». */
export function mountRoundEnd(
  container: HTMLElement,
  ctx: GameContext<SubPanicPublicState>,
): GameView<SubPanicPublicState> {
  const { t } = ctx;
  const emoji = h('div', { class: 'sp-result__emoji' });
  const title = h('div', { class: 'sp-result__title' });
  const sub = h('div', { class: 'sp-result__sub' });
  const bars = createBars(t);
  const table = h('div', { class: 'sp-table' });
  const root = h('div', { class: 'sp-result' }, [emoji, title, sub, bars.el, table]);
  container.append(root);
  let sig = '';

  return {
    update(state) {
      const outcome = state.outcome || 'late';
      const players = [...state.players.values()].sort((a, b) => b.roundScore - a.roundScore);
      const rows = players.map((p) => ({
        p,
        done: countOf(state.done, p.id),
        voiced: countOf(state.voiced, p.id),
      }));
      const next = `${outcome}|${state.hull}|${state.progress}|${rows
        .map((r) => `${r.p.id}:${r.done}:${r.voiced}:${r.p.roundScore}`)
        .join()}`;
      if (next === sig) return;
      sig = next;
      root.className = `sp-result sp-result--${outcome}`;
      emoji.textContent = EMOJI[outcome];
      title.textContent = t(`sp.${outcome}`);
      sub.textContent = t(`sp.${outcome}Sub`);
      bars.set(state.hull, state.progress);
      clear(table);
      table.append(
        h('div', { class: 'sp-row sp-row--head' }, [
          h('span', {}, ''),
          h('span', {}, t('sp.colDone')),
          h('span', {}, t('sp.colVoiced')),
          h('span', {}, t('sp.colPoints')),
        ]),
        ...rows.map((r) =>
          h('div', { class: 'sp-row' }, [
            h('span', { class: 'sp-row__who' }, [
              avatarEl(r.p),
              h('span', { class: 'sp-row__nick' }, r.p.nick),
            ]),
            h('span', {}, String(r.done)),
            h('span', {}, String(r.voiced)),
            h('span', { class: 'sp-row__pts' }, `+${r.p.roundScore}`),
          ]),
        ),
      );
    },
    destroy() {
      root.remove();
    },
  };
}
