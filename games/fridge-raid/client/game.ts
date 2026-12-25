import { h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { HEARTBEAT_DANGER, NOISES, type Action } from '../shared/config.js';
import { copiesOf, parseCard } from '../shared/deck.js';
import { MSG_CHOOSE } from '../shared/messages.js';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { createControls } from './controls.js';
import { createMeter } from './meter.js';
import { createPlayers } from './players.js';
import { createScene } from './scene.js';
import { sound } from './sound.js';
import { listOf, noiseEmoji, readMap } from './util.js';
import { createYouTracker } from './you.js';

const MUTE_KEY = 'fridge-raid:muted';
const BEAT_MS = 950;

export function mountGame(
  container: HTMLElement,
  ctx: GameContext<FridgeRaidPublicState>,
): GameView<FridgeRaidPublicState> {
  const { t, me } = ctx;
  let last: FridgeRaidPublicState | null = null;
  let beat: ReturnType<typeof setInterval> | undefined;
  let seen = '';

  const night = h('span', { class: 'fr-head__night' });
  const hint = h('span', { class: 'fr-head__stage' });
  const mute = h('button', { type: 'button', class: 'p-btn fr-head__mute' });
  const head = h('div', { class: 'fr-head' }, [night, hint, mute]);

  const countSub = h('div', { class: 'fr-count__gone' });
  const count = h('div', { class: 'fr-count' }, [
    h('div', { class: 'fr-count__moon' }, '🌙'),
    h('div', { class: 'fr-count__title' }, t('fr.countTitle')),
    h('div', { class: 'fr-count__sneak' }, '🤫 🧦 🧦 🧊'),
    h('div', {}, t('fr.countSub')),
    h('div', { class: 'fr-count__rule' }, t('fr.how2')),
    countSub,
  ]);

  const meter = createMeter(ctx);
  const scene = createScene(ctx);
  const players = createPlayers(ctx);
  const you = createYouTracker(ctx.client, () => {
    if (last) render(last);
  });
  const controls = createControls(ctx, (action: Action) => {
    if (!last || last.stage !== 'decide') return;
    sound.tap();
    you.set(last.round, last.step, action);
    ctx.client.sendGame(MSG_CHOOSE, { action });
  });
  const play = h('div', { class: 'fr-play' }, [meter.el, scene.el, players.el, controls.el]);
  const root = h('div', { class: 'fr-game' }, [head, count, play]);
  container.append(root);

  const renderMute = (): void => {
    mute.textContent = sound.muted ? '🔇' : '🔊';
    mute.setAttribute('aria-label', t(sound.muted ? 'fr.unmute' : 'fr.mute'));
  };
  mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    renderMute();
    void ctx.platform.saveData(MUTE_KEY, sound.muted);
  });
  void ctx.platform.loadData<boolean>(MUTE_KEY).then((v) => {
    sound.muted = v === true;
    renderMute();
  });
  renderMute();

  const stopBeat = (): void => {
    clearInterval(beat);
    beat = undefined;
  };

  function playEvents(state: FridgeRaidPublicState): void {
    const cards = listOf(state.cards);
    const key = `${state.round}:${state.step}:${state.stage}:${cards.length}`;
    if (key === seen) return;
    seen = key;
    if (state.stage === 'draw') {
      if (cards.length < state.step) return sound.creak();
      const card = parseCard(cards[cards.length - 1] ?? '');
      if (state.woke) sound.granny();
      else if (card?.kind === 'noise') sound.oops();
      else sound.ding();
    } else if (state.stage === 'reveal') {
      const actions = [...readMap<string>(state.actions).values()];
      if (actions.includes('grab')) sound.swipe();
      else if (actions.includes('leave')) sound.door();
    }
  }

  function render(state: FridgeRaidPublicState): void {
    const isCount = state.phase === 'countdown';
    night.textContent = t('fr.night', { round: state.round, total: state.totalRounds });
    count.hidden = !isCount;
    play.hidden = isCount;
    if (isCount) {
      hint.textContent = '';
      const gone = readMap<number>(state.gone);
      const less = NOISES.filter((n) => copiesOf(n, gone) < 3);
      countSub.textContent = less.length
        ? t('fr.countGone', { list: less.map(noiseEmoji).join(' ') })
        : '';
      stopBeat();
      return;
    }
    hint.textContent = t(
      state.woke
        ? 'fr.stageWoke'
        : state.stage === 'decide'
          ? 'fr.stageDecide'
          : state.stage === 'reveal'
            ? 'fr.stageReveal'
            : 'fr.stageDraw',
    );
    const p = meter.update(state);
    scene.update(state);
    players.update(state);
    controls.update(state, you.get(state.round, state.step));
    playEvents(state);

    const tense =
      state.stage === 'decide' && p >= HEARTBEAT_DANGER && listOf(state.inside).includes(me);
    root.classList.toggle('fr-game--tense', tense);
    root.classList.toggle('fr-game--woke', state.woke !== '');
    if (!tense) stopBeat();
    else if (beat === undefined) {
      sound.heartbeat();
      beat = setInterval(() => sound.heartbeat(), BEAT_MS);
    }
  }

  return {
    update(state) {
      if (state.phase !== 'countdown' && state.phase !== 'round') return;
      last = state;
      render(state);
    },
    destroy() {
      stopBeat();
      you.destroy();
      root.remove();
    },
  };
}
