import { clear, h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { DEFAULT_ROUNDS, ROUND_OPTIONS } from '../shared/config.js';
import { MSG_SETTINGS } from '../shared/messages.js';
import type { FridgeRaidPublicState } from '../shared/types.js';

const HOW = [
  ['🥧', 'fr.how1'],
  ['👵', 'fr.how2'],
  ['🫳', 'fr.how3'],
] as const;

/** Блок лобби: «Как играть» и число ночей (меняет хост). */
export function mountLobby(
  container: HTMLElement,
  ctx: GameContext<FridgeRaidPublicState>,
): GameView<FridgeRaidPublicState> {
  const { t, me } = ctx;
  const botsHint = h('div', { class: 'fr-how__hint' }, t('fr.botsHint'));
  botsHint.hidden = true;
  const how = h('div', { class: 'fr-how' }, [
    h('div', { class: 'fr-how__title' }, t('fr.howTo')),
    ...HOW.map(([emoji, key]) =>
      h('div', { class: 'fr-how__row' }, [
        h('span', { class: 'fr-how__emoji' }, emoji),
        h('span', {}, t(key)),
      ]),
    ),
    botsHint,
  ]);
  const body = h('div', { class: 'fr-rounds__body' });
  const rounds = h('div', { class: 'fr-rounds' }, [
    h('div', { class: 'fr-how__title' }, t('fr.rounds')),
    body,
  ]);
  const root = h('div', { class: 'fr-lobby' }, [how, rounds]);
  container.append(root);
  let sig = '';

  function render(isHost: boolean, value: number): void {
    clear(body);
    if (!isHost) {
      body.append(h('div', {}, t('fr.roundsValue', { n: value })));
      return;
    }
    for (const n of ROUND_OPTIONS) {
      body.append(
        h(
          'button',
          {
            type: 'button',
            class: `p-btn fr-rounds__opt${n === value ? ' fr-rounds__opt--on' : ''}`,
            'aria-pressed': n === value ? 'true' : 'false',
            onClick: () => ctx.client.sendGame(MSG_SETTINGS, { rounds: n }),
          },
          String(n),
        ),
      );
    }
  }

  return {
    update(state) {
      const isHost = state.hostId === me;
      const value = state.rounds ?? DEFAULT_ROUNDS;
      botsHint.hidden = !isHost;
      const next = `${isHost}:${value}`;
      if (next === sig) return;
      sig = next;
      render(isHost, value);
    },
    destroy() {
      root.remove();
    },
  };
}
