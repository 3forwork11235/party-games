import { h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { getLanguage } from '@party/i18n';
import { DEFAULT_ROUNDS, LANGS, ROUND_OPTIONS, isLang } from '../shared/config.js';
import { MSG_SETTINGS } from '../shared/messages.js';
import type { SubPanicPublicState } from '../shared/types.js';

const HOW = [
  ['📣', 'sp.h1'],
  ['🎛', 'sp.h2'],
  ['🐙', 'sp.h3'],
] as const;
const LANG_NAMES = { ru: 'Русский', kk: 'Қазақша', en: 'English' } as const;

/** Блок лобби: «Как играть», число погружений и язык названий (меняет хост). */
export function mountLobby(
  container: HTMLElement,
  ctx: GameContext<SubPanicPublicState>,
): GameView<SubPanicPublicState> {
  const { t, me } = ctx;
  let rounds: number = DEFAULT_ROUNDS;
  let lang = '';
  let langSent = false;

  const send = (): void => {
    const value = isLang(lang) ? lang : getLanguage();
    ctx.client.sendGame(MSG_SETTINGS, { rounds, lang: isLang(value) ? value : 'en' });
  };

  const option = (text: string, onClick: () => void): HTMLButtonElement =>
    h('button', { type: 'button', class: 'p-btn sp-opt', onClick }, text);
  const roundBtns = ROUND_OPTIONS.map((n) =>
    option(String(n), () => {
      rounds = n;
      send();
    }),
  );
  const langBtns = LANGS.map((l) =>
    option(LANG_NAMES[l], () => {
      lang = l;
      send();
    }),
  );
  const botsHint = h('div', { class: 'sp-how__hint' }, t('sp.botsHint'));
  const settings = (title: string, buttons: HTMLElement[]): HTMLElement =>
    h('div', { class: 'sp-settings' }, [
      h('div', { class: 'sp-settings__title' }, t(title)),
      h('div', { class: 'sp-settings__row' }, buttons),
    ]);

  const root = h('div', { class: 'sp-lobby' }, [
    h('div', { class: 'sp-how' }, [
      h('div', { class: 'sp-settings__title' }, t('sp.how')),
      ...HOW.map(([icon, key]) =>
        h('div', { class: 'sp-how__item' }, [
          h('span', { class: 'sp-how__icon' }, icon),
          h('span', {}, t(key)),
        ]),
      ),
      h('div', { class: 'sp-how__hint' }, t('sp.noVoice')),
      botsHint,
    ]),
    settings('sp.rounds', roundBtns),
    settings('sp.lang', langBtns),
  ]);
  container.append(root);

  const mark = (btn: HTMLButtonElement | undefined, on: boolean, isHost: boolean): void => {
    if (!btn) return;
    btn.classList.toggle('sp-opt--on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.disabled = !isHost;
  };

  return {
    update(state) {
      const isHost = state.hostId === me;
      rounds = state.rounds;
      lang = state.lang;
      if (isHost && lang === '' && !langSent) {
        langSent = true;
        send();
      }
      botsHint.hidden = !isHost;
      ROUND_OPTIONS.forEach((n, i) => mark(roundBtns[i], n === rounds, isHost));
      LANGS.forEach((l, i) => mark(langBtns[i], l === lang, isHost));
    },
    destroy() {
      root.remove();
    },
  };
}
