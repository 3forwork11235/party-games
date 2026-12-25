import { clear, h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { avatarEl } from './players.js';
import { noiseEmoji, readMap } from './util.js';

/** Итоги ночи: кто сколько унёс, жадина ночи, что дальше. */
export function mountRoundEnd(
  container: HTMLElement,
  ctx: GameContext<FridgeRaidPublicState>,
): GameView<FridgeRaidPublicState> {
  const { t, me } = ctx;
  const root = h('div', { class: 'fr-end' });
  container.append(root);
  let sig = '';

  function render(state: FridgeRaidPublicState): void {
    const banked = readMap<number>(state.banked);
    const loot = readMap<number>(state.loot);
    const players = [...state.players.values()].sort(
      (a, b) => (banked.get(b.id) ?? 0) - (banked.get(a.id) ?? 0) || b.score - a.score,
    );
    const woke = state.woke;
    const noise = woke ? t(`fr.noise.${woke}`) : '';
    const lost = woke ? [...loot].sort((a, b) => a[1] - b[1])[0] : undefined;
    const greedy = lost && lost[1] < 0 ? state.players.get(lost[0]) : undefined;

    clear(root);
    root.append(
      h('div', { class: `fr-end__head${woke ? ' fr-end__head--woke' : ''}` }, [
        h('span', { class: 'fr-end__icon' }, woke ? `👵 ${noiseEmoji(woke)}` : '🌙'),
        h('span', {}, woke ? t('fr.endWoke', { noise }) : t('fr.endCalm')),
      ]),
      h(
        'div',
        { class: 'fr-end__list' },
        players.map((p, i) => {
          const got = banked.get(p.id) ?? 0;
          const row = h('div', { class: `fr-end__row${p.id === me ? ' fr-end__row--me' : ''}` }, [
            avatarEl(p),
            h('span', { class: 'fr-end__nick' }, p.nick),
            h('span', { class: `fr-end__got${got > 0 ? '' : ' fr-end__got--zero'}` }, `+${got}`),
            h('span', { class: 'fr-end__total' }, t('fr.total', { n: p.score })),
          ]);
          row.style.setProperty('--d', `${i * 120}ms`);
          return row;
        }),
      ),
      h(
        'div',
        { class: 'fr-end__greedy' },
        greedy && lost
          ? `🐷 ${t('fr.greedy', { name: greedy.nick, n: -lost[1] })}`
          : t('fr.noGreedy'),
      ),
    );
    if (woke) root.append(h('div', { class: 'fr-end__note' }, t('fr.endLess', { noise })));
    root.append(
      h(
        'div',
        { class: 'fr-end__note' },
        t(state.round >= state.totalRounds ? 'fr.endLast' : 'fr.endNext'),
      ),
    );
  }

  return {
    update(state) {
      if (state.phase !== 'roundEnd') return;
      const next = [...state.players.values()]
        .map((p) => `${p.id}:${p.score}:${readMap<number>(state.banked).get(p.id) ?? 0}`)
        .join(',');
      if (next === sig) return;
      sig = next;
      render(state);
    },
    destroy() {
      root.remove();
    },
  };
}
