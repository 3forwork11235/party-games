import { h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import { HEARTBEAT_DANGER, NOISES, NOISE_EMOJI } from '../shared/config.js';
import { copiesOf, danger, heardNoises } from '../shared/deck.js';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { listOf, readMap } from './util.js';

/** «Шумометр» (5 видов) и опасность в процентах. */
export function createMeter(ctx: GameContext<FridgeRaidPublicState>): {
  el: HTMLElement;
  update(state: FridgeRaidPublicState): number;
} {
  const { t } = ctx;
  const chips = NOISES.map((n) => {
    const left = h('span', { class: 'fr-noise__left' });
    const el = h('div', { class: 'fr-noise', title: t(`fr.noise.${n}`) }, [
      h('span', { class: 'fr-noise__emoji' }, NOISE_EMOJI[n]),
      left,
    ]);
    return { n, el, left };
  });
  const value = h('div', { class: 'fr-danger__value' }, '0%');
  const box = h('div', { class: 'fr-danger' }, [
    value,
    h('div', { class: 'fr-danger__label' }, t('fr.danger')),
  ]);
  const el = h('div', { class: 'fr-meter' }, [
    h(
      'div',
      { class: 'fr-meter__noises' },
      chips.map((c) => c.el),
    ),
    box,
  ]);

  return {
    el,
    update(state) {
      const cards = listOf(state.cards);
      const gone = readMap<number>(state.gone);
      const heard = heardNoises(cards);
      for (const c of chips) {
        const rest = copiesOf(c.n, gone) - (heard.get(c.n) ?? 0);
        c.el.classList.toggle('fr-noise--lit', heard.has(c.n));
        c.el.classList.toggle('fr-noise--none', rest <= 0 && !heard.has(c.n));
        c.left.textContent = '•'.repeat(Math.max(0, rest));
      }
      const p = danger(cards, gone);
      value.textContent = `${Math.round(p * 100)}%`;
      const level = p === 0 ? 'calm' : p < 0.2 ? 'low' : p < HEARTBEAT_DANGER ? 'mid' : 'high';
      box.dataset['level'] = level;
      return p;
    },
  };
}
