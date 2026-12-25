import { clear, h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import { CAKE_POINTS } from '../shared/config.js';
import { heardNoises, parseCard } from '../shared/deck.js';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { foodEmoji, listOf, noiseEmoji, readMap } from './util.js';

const TRAIL = 8;

function chipOf(code: string): string {
  const c = parseCard(code);
  if (!c) return '';
  if (c.kind === 'treat') return `${foodEmoji(c.value)}${c.value}`;
  return c.kind === 'noise' ? noiseEmoji(c.noise) : '🎂';
}

/** Ночная кухня: дорожка карт, крупная последняя карта, стол, бабушка. */
export function createScene(ctx: GameContext<FridgeRaidPublicState>): {
  el: HTMLElement;
  update(state: FridgeRaidPublicState): void;
} {
  const { t } = ctx;
  const trail = h('div', { class: 'fr-trail' });
  const card = h('div', { class: 'fr-card' });
  const caption = h('div', { class: 'fr-caption' });
  const crumbs = h('span', { class: 'fr-table__item' });
  const cake = h('span', { class: 'fr-table__item fr-table__cake' });
  const banner = h('div', { class: 'fr-banner' });
  const culprit = h('div', { class: 'fr-granny__culprit' });
  const granny = h('div', { class: 'fr-granny' }, [
    h('div', { class: 'fr-granny__door' }, [
      h('span', { class: 'fr-granny__body' }, '👵'),
      h('span', { class: 'fr-granny__pin' }),
    ]),
    h('div', { class: 'fr-granny__shout' }, t('fr.shout')),
    culprit,
  ]);
  granny.hidden = true;
  const el = h('div', { class: 'fr-scene' }, [
    h('div', { class: 'fr-moon' }),
    h('div', { class: 'fr-fridge' }),
    trail,
    h('div', { class: 'fr-stagecard' }, [card, caption]),
    h('div', { class: 'fr-table' }, [crumbs, cake]),
    banner,
    granny,
  ]);

  let cardSig = '';

  function renderCard(state: FridgeRaidPublicState, cards: string[]): void {
    const waiting = state.stage === 'draw' && cards.length < state.step;
    const code = cards[cards.length - 1] ?? '';
    const sig = waiting ? `wait:${state.step}` : `${cards.length}:${code}`;
    if (sig === cardSig) return;
    cardSig = sig;
    clear(card);
    card.className = 'fr-card';
    caption.textContent = '';
    const parsed = parseCard(code);
    if (waiting || !parsed) {
      card.classList.add('fr-card--back');
      card.append(h('span', { class: 'fr-card__emoji' }, '❓'));
      caption.textContent = t('fr.creak');
      return;
    }
    card.classList.add(`fr-card--${parsed.kind}`);
    if (parsed.kind === 'treat') {
      const actions = readMap<string>(state.actions);
      const n = Math.max(
        1,
        new Set([...listOf(state.inside), ...(state.stage === 'reveal' ? actions.keys() : [])])
          .size,
      );
      const each = Math.floor(parsed.value / n);
      const rest = parsed.value - each * n;
      card.append(
        h('span', { class: 'fr-card__emoji' }, foodEmoji(parsed.value)),
        h('span', { class: 'fr-card__value' }, String(parsed.value)),
      );
      caption.textContent = t(rest > 0 ? 'fr.treatCrumbs' : 'fr.treat', { each, rest });
    } else if (parsed.kind === 'noise') {
      const second = (heardNoises(cards).get(parsed.noise) ?? 0) > 1;
      card.append(h('span', { class: 'fr-card__emoji' }, noiseEmoji(parsed.noise)));
      caption.textContent = t(second ? 'fr.noiseSecond' : 'fr.noiseFirst', {
        noise: t(`fr.noise.${parsed.noise}`),
      });
    } else {
      card.append(
        h('span', { class: 'fr-card__emoji' }, '🎂'),
        h('span', { class: 'fr-card__value' }, String(CAKE_POINTS)),
      );
      caption.textContent = t('fr.cakeCard');
    }
  }

  function bannerText(state: FridgeRaidPublicState): string {
    if (state.stage !== 'reveal') return '';
    const actions = readMap<string>(state.actions);
    const names = (a: string): string =>
      [...actions]
        .filter(([, v]) => v === a)
        .map(([id]) => state.players.get(id)?.nick ?? '')
        .join(', ');
    const left = names('leave');
    const grab = names('grab');
    if (grab) return t(left ? 'fr.grabbed' : 'fr.grabFail', { names: grab });
    return left ? t('fr.left', { names: left }) : t('fr.allStay');
  }

  return {
    el,
    update(state) {
      const cards = listOf(state.cards);
      const waiting = state.stage === 'draw' && cards.length < state.step;
      const past = (waiting ? cards : cards.slice(0, -1)).slice(-TRAIL);
      const trailSig = past.join(',');
      if (trail.dataset['sig'] !== trailSig) {
        trail.dataset['sig'] = trailSig;
        clear(trail);
        for (const c of past) trail.append(h('span', { class: 'fr-trail__chip' }, chipOf(c)));
      }
      renderCard(state, cards);
      crumbs.textContent = `🍪 ${t('fr.crumbs', { n: state.crumbs ?? 0 })}`;
      cake.textContent = `🎂 ${t('fr.cakeOn')}`;
      cake.hidden = !state.cakeOnTable;
      banner.textContent = bannerText(state);
      banner.hidden = !banner.textContent;
      granny.hidden = !state.woke;
      if (state.woke) {
        culprit.textContent = `${noiseEmoji(state.woke)} ${t('fr.culprit', {
          noise: t(`fr.noise.${state.woke}`),
        })}`;
      }
    },
  };
}
