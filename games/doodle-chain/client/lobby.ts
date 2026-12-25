import { clear, h } from '@party/ui';
import type { GameView } from '@party/ui/app-shell';
import { getLanguage } from '@party/i18n';
import { LANGS, ROUND_OPTIONS } from '../shared/config.js';
import { MSG_SETTINGS } from '../shared/messages.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';
import { clearPages } from './store.js';
import { button, type Ctx } from './util.js';

const LANG_LABEL = { ru: 'RU', kk: 'KZ', en: 'EN' } as const;
/** Хост хотя бы раз выбрал язык (или он выставлен по умолчанию) — больше не навязываем. */
let langSent = false;

/** «Как играть», число кругов и язык фраз (меняет хост). */
export function mountLobby(container: HTMLElement, ctx: Ctx): GameView<State> {
  const { t, me } = ctx;
  clearPages();
  let sig = '';
  const botsHint = h('div', { class: 'dc-status' }, t('doodle.botsHint'));
  const how = h('div', { class: 'dc-how' }, [
    h('div', { class: 'dc-head' }, t('doodle.howTo')),
    ...[1, 2, 3].map((i) => h('div', { class: 'dc-how__card' }, t(`doodle.how${i}`))),
    botsHint,
  ]);
  const settings = h('div', { class: 'dc-settings' });
  const root = h('div', { class: 'dc-lobby' }, [how, settings]);
  container.append(root);

  const send = (rounds: number, lang: string): void => {
    langSent = true;
    ctx.client.sendGame(MSG_SETTINGS, { rounds, lang });
  };

  function choice(label: string, on: boolean, onClick: () => void): HTMLElement {
    const b = button(`dc-opt${on ? ' dc-opt--on' : ''}`, label, onClick);
    b.setAttribute('aria-pressed', String(on));
    return b;
  }

  return {
    update(state) {
      const isHost = state.hostId === me;
      botsHint.hidden = !isHost;
      const mine = getLanguage();
      if (isHost && !langSent && state.lang !== mine) send(state.rounds, mine);
      const next = `${isHost}|${state.rounds}|${state.lang}`;
      if (next === sig) return;
      sig = next;
      clear(settings);
      if (!isHost) {
        settings.append(
          h('div', { class: 'dc-status' }, t('doodle.roundsValue', { n: state.rounds })),
        );
        return;
      }
      settings.append(
        h('div', { class: 'dc-label' }, t('doodle.rounds')),
        h(
          'div',
          { class: 'dc-row' },
          ROUND_OPTIONS.map((n) =>
            choice(String(n), n === state.rounds, () => send(n, state.lang)),
          ),
        ),
        h('div', { class: 'dc-label' }, t('doodle.phraseLang')),
        h(
          'div',
          { class: 'dc-row' },
          LANGS.map((l) => choice(LANG_LABEL[l], l === state.lang, () => send(state.rounds, l))),
        ),
      );
    },
    destroy() {
      root.remove();
    },
  };
}
