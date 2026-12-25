import { clear, h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { DEFAULT_ROUNDS, ROUND_OPTIONS } from '../shared/config.js';
import { MSG_SETTINGS } from '../shared/messages.js';
import type { SecretPenguinPublicState } from '../shared/types.js';
import { armSound } from './sound.js';

/** Блок лобби: «Как играть» и число раундов (меняет хост). */
export function mountLobby(
  container: HTMLElement,
  ctx: GameContext<SecretPenguinPublicState>,
): GameView<SecretPenguinPublicState> {
  const { t, me } = ctx;
  armSound();
  let sig = '';

  const rules = (['walk', 'fish', 'snow'] as const).map((k, i) =>
    h('div', { class: 'pg-rule' }, [
      h('span', { class: 'pg-rule__icon' }, ['🐧', '🎵', '⚪'][i]),
      h('span', {}, t(`peng.how.${k}`)),
    ]),
  );
  const hint = h('div', { class: 'pg-hint' }, t('peng.botsHint'));
  const roundsBody = h('div', { class: 'pg-rounds' });
  const root = h('div', { class: 'pg-lobby' }, [
    h('div', { class: 'pg-title' }, t('peng.howTo')),
    ...rules,
    hint,
    h('div', { class: 'pg-title' }, t('peng.rounds')),
    roundsBody,
  ]);
  hint.hidden = true;
  container.append(root);

  function renderRounds(rounds: number, isHost: boolean): void {
    clear(roundsBody);
    if (!isHost) {
      roundsBody.append(h('div', { class: 'pg-hint' }, t('peng.roundsValue', { n: rounds })));
      return;
    }
    for (const n of ROUND_OPTIONS) {
      roundsBody.append(
        h(
          'button',
          {
            type: 'button',
            class: `p-btn pg-btn${n === rounds ? ' pg-btn--on' : ''}`,
            'aria-pressed': String(n === rounds),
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
      const rounds = state.rounds || DEFAULT_ROUNDS;
      const next = `${isHost}|${rounds}`;
      if (next === sig) return;
      sig = next;
      hint.hidden = !isHost;
      renderRounds(rounds, isHost);
    },
    destroy() {
      root.remove();
    },
  };
}
