import { clear, h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { DEFAULT_ROUNDS, ROUND_OPTIONS } from '../shared/config.js';
import { MSG_SETTINGS } from '../shared/messages.js';
import type { RamRumblePublicState } from '../shared/types.js';
import { unlockSound } from './sound.js';

const HOW = [
  ['move', '🕹️'],
  ['dash', '🐏'],
  ['gull', '🕊️'],
] as const;

/** Блок лобби: «Как играть» и число раундов (меняет хост). */
export function mountLobby(
  container: HTMLElement,
  ctx: GameContext<RamRumblePublicState>,
): GameView<RamRumblePublicState> {
  const { t, me } = ctx;
  let sig = '';

  const botsHint = h('div', { class: 'ram-how__hint' }, t('ram.botsHint'));
  botsHint.hidden = true;
  const how = h('div', { class: 'ram-how' }, [
    h('div', { class: 'ram-title' }, t('ram.howTo')),
    ...HOW.map(([key, emoji]) =>
      h('div', { class: 'ram-how__card' }, [
        h('span', { class: 'ram-how__emoji' }, emoji),
        h('span', {}, t(`ram.how.${key}`)),
      ]),
    ),
    botsHint,
  ]);
  const body = h('div', { class: 'ram-rounds__body' });
  const root = h('div', { class: 'ram-lobby' }, [
    how,
    h('div', {}, [h('div', { class: 'ram-title' }, t('ram.rounds')), body]),
  ]);
  container.append(root);
  // Жест в лобби будит звук заранее, до начала раунда.
  window.addEventListener('pointerdown', unlockSound);

  function renderRounds(rounds: number, isHost: boolean): void {
    clear(body);
    if (!isHost) {
      body.append(h('div', { class: 'p-muted' }, t('ram.roundsValue', { n: rounds })));
      return;
    }
    body.append(
      h(
        'div',
        { class: 'ram-rounds__row' },
        ROUND_OPTIONS.map((n) =>
          h(
            'button',
            {
              type: 'button',
              class: `p-btn ram-rounds__opt${n === rounds ? ' ram-rounds__opt--on' : ''}`,
              'aria-pressed': n === rounds ? 'true' : 'false',
              onClick: () => ctx.client.sendGame(MSG_SETTINGS, { rounds: n }),
            },
            String(n),
          ),
        ),
      ),
    );
  }

  return {
    update(state) {
      const isHost = state.hostId === me;
      const rounds = state.rounds || DEFAULT_ROUNDS;
      const next = `${isHost}|${rounds}`;
      if (next === sig) return;
      sig = next;
      botsHint.hidden = !isHost;
      renderRounds(rounds, isHost);
    },
    destroy() {
      window.removeEventListener('pointerdown', unlockSound);
      root.remove();
    },
  };
}
