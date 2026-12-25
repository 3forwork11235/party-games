import { h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import type { Action } from '../shared/config.js';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { listOf, readMap } from './util.js';

interface Button {
  el: HTMLButtonElement;
  title: HTMLElement;
  hint: HTMLElement;
}

export interface Controls {
  el: HTMLElement;
  update(state: FridgeRaidPublicState, mine: string): void;
}

/** Три крупные кнопки решения (всегда на экране) и строка статуса. */
export function createControls(
  ctx: GameContext<FridgeRaidPublicState>,
  onPick: (action: Action) => void,
): Controls {
  const { t, me } = ctx;
  const button = (action: Action): Button => {
    const title = h('span', { class: 'fr-btn__title' });
    const hint = h('span', { class: 'fr-btn__hint' });
    const el = h(
      'button',
      { type: 'button', class: `p-btn fr-btn fr-btn--${action}`, onClick: () => onPick(action) },
      [title, hint],
    );
    return { el, title, hint };
  };
  const stay = button('stay');
  const leave = button('leave');
  const grab = button('grab');
  const mineLine = h('span', { class: 'fr-status__mine' });
  const count = h('span', { class: 'fr-status__count' });
  const el = h('div', { class: 'fr-controls' }, [
    h('div', { class: 'fr-status' }, [mineLine, count]),
    stay.el,
    leave.el,
    grab.el,
  ]);

  return {
    el,
    update(state, mine) {
      const bags = readMap<number>(state.bags);
      const banked = readMap<number>(state.banked);
      const inside = listOf(state.inside);
      const here = inside.includes(me);
      const active = here && state.stage === 'decide';
      const spent = listOf(state.grabUsed).includes(me);
      const bag = bags.get(me) ?? 0;

      stay.title.textContent = t('fr.stay');
      stay.hint.textContent = t('fr.stayHint');
      leave.title.textContent = t('fr.leave', { n: bag });
      leave.hint.textContent = t('fr.leaveHint');
      grab.title.textContent = t('fr.grab');
      grab.hint.textContent = t(spent ? 'fr.grabSpent' : 'fr.grabHint');

      const picked = active ? mine : '';
      for (const [action, b] of Object.entries({ stay, leave, grab })) {
        b.el.disabled = !active || (action === 'grab' && spent);
        b.el.classList.toggle('fr-btn--on', picked === action);
        b.el.setAttribute('aria-pressed', picked === action ? 'true' : 'false');
      }

      if (here) mineLine.textContent = t('fr.youBag', { n: bag });
      else if (banked.has(me)) mineLine.textContent = t('fr.youOut', { n: banked.get(me) ?? 0 });
      else mineLine.textContent = t(bags.has(me) ? 'fr.youCaught' : 'fr.watching');
      const chosen = listOf(state.chosen).length;
      count.textContent =
        state.stage === 'decide' ? t('fr.decided', { k: chosen, n: inside.length }) : '';
    },
  };
}
