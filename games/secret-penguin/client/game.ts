import { h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { gameConfig, TUNING } from '../shared/config.js';
import {
  MSG_FRAME,
  MSG_FX,
  MSG_MOVE,
  MSG_STOP,
  MSG_THROW,
  type FrameMessage,
  type FxMessage,
} from '../shared/messages.js';
import type { SecretPenguinPublicState } from '../shared/types.js';
import { createField, type Mode } from './field.js';
import { createHud } from './hud.js';
import type { Pos } from './interp.js';
import { armSound, playCatch, playFish, playMiss, playMusic } from './sound.js';
import { listOf, readMap } from './util.js';
import { createYouTracker } from './you.js';

/** Не чаще ~11 намерений «идти» в секунду. */
const MOVE_GAP_MS = 90;
const FEED_MS = 4000;

export function mountGame(
  container: HTMLElement,
  ctx: GameContext<SecretPenguinPublicState>,
): GameView<SecretPenguinPublicState> {
  const { t, client } = ctx;
  armSound();
  let state: SecretPenguinPublicState | null = null;
  let mode: Mode = 'walk';
  let introRound = 0;
  let lastThrow = 0;
  let lastMove = 0;
  let pendingMove: ReturnType<typeof setTimeout> | undefined;
  let music = false;
  const feedTimers = new Set<ReturnType<typeof setTimeout>>();

  const you = createYouTracker(client, () => render());

  const counter = h('div', { class: 'pg-counter' });
  const count = h('div', { class: 'pg-count' });
  const card = h('div', { class: 'pg-card' }, [
    ...(['walk', 'fish', 'snow'] as const).map((k, i) =>
      h('div', { class: 'pg-rule' }, [
        h('span', { class: 'pg-rule__icon' }, ['🐧', '🎵', '⚪'][i]),
        h('span', {}, t(`peng.how.${k}`)),
      ]),
    ),
    count,
  ]);

  const canThrow = (): boolean => {
    const mine = state ? you.get(state.round) : null;
    return (
      !!mine && mine.balls > 0 && warmupLeft() <= 0 && Date.now() - lastThrow > TUNING.throwGapMs
    );
  };

  const cancelMove = (): void => {
    if (pendingMove !== undefined) clearTimeout(pendingMove);
    pendingMove = undefined;
  };
  const move = (p: Pos): void => {
    cancelMove();
    const wait = lastMove + MOVE_GAP_MS - Date.now();
    const send = (): void => {
      lastMove = Date.now();
      client.sendGame(MSG_MOVE, { x: p.x, y: p.y });
    };
    if (wait <= 0) send();
    else pendingMove = setTimeout(send, wait);
  };
  const stop = (): void => {
    cancelMove();
    client.sendGame(MSG_STOP, {});
  };

  const field = createField(t('peng.field'), {
    onWalk: (p) => {
      if (!(state && you.get(state.round)?.caught)) move(p);
    },
    onThrow: (id) => {
      if (!canThrow()) return;
      lastThrow = Date.now();
      client.sendGame(MSG_THROW, { id });
      mode = 'walk';
      render();
    },
  });
  const hud = createHud(t, {
    onMode: (m) => {
      mode = m;
      render();
    },
    onStop: stop,
    onWhere: () => field.showMe(''),
  });

  const banner = h('div', { class: 'pg-banner', role: 'alert' }, t('peng.freeze'));
  const feed = h('div', { class: 'pg-feed', 'aria-live': 'polite' });
  field.el.append(feed, banner);
  const shimmer = h('div', { class: 'pg-shimmer' });
  const play = h('div', { class: 'pg-play' }, [field.el, hud.el]);
  const root = h('div', { class: 'pg-game' }, [counter, card, play, shimmer]);
  banner.hidden = true;
  shimmer.hidden = true;
  play.hidden = true;
  container.append(root);

  function warmupLeft(): number {
    if (!state || state.phase !== 'round') return TUNING.warmupMs;
    const start = state.phaseEndsAt - gameConfig.roundMs;
    return start + TUNING.warmupMs - client.serverNow();
  }

  const nick = (id: string): string => state?.players.get(id)?.nick ?? '';

  function say(text: string): void {
    const line = h('div', { class: 'pg-feed__item' }, text);
    feed.append(line);
    while (feed.children.length > 3) feed.firstElementChild?.remove();
    const timer = setTimeout(() => {
      line.remove();
      feedTimers.delete(timer);
    }, FEED_MS);
    feedTimers.add(timer);
  }

  function render(): void {
    if (!state) return;
    const isRound = state.phase === 'round';
    card.hidden = state.phase !== 'countdown';
    play.hidden = !isRound;
    counter.textContent = t('peng.round', { round: state.round, total: state.totalRounds });
    const mine = you.get(state.round);
    const caught = mine?.caught ?? false;
    const balls = mine?.balls ?? 0;
    if (balls <= 0) mode = 'walk';
    else if (caught) mode = 'throw';
    const masks = new Map<number, string>();
    for (const [playerId, penguin] of readMap(state.reveal)) {
      const p = state.players.get(playerId);
      if (p) masks.set(penguin, `${p.avatar} ${p.nick}`);
    }
    field.set({
      down: new Set(listOf(state.down)),
      masks,
      me: mine?.id ?? null,
      skin: ctx.cosmetics().skin,
      mode,
      canThrow: canThrow(),
    });
    hud.update({
      fish: mine?.fish ?? [],
      balls,
      caught,
      mode,
      warmup: isRound ? Math.max(0, Math.ceil(warmupLeft() / 1000)) : 0,
    });
    const frozen = isRound && state.freezeUntil > 0;
    if (frozen !== music) {
      music = frozen;
      banner.hidden = !frozen;
      shimmer.hidden = !frozen;
      if (frozen) playMusic();
    }
    if (isRound && mine && introRound !== state.round) {
      introRound = state.round;
      if (warmupLeft() > 0) field.showMe(t('peng.youAre'));
    }
  }

  const offFrame = client.onGame<FrameMessage>(MSG_FRAME, (f) => field.push(f));
  const offFx = client.onGame<FxMessage>(MSG_FX, (f) => {
    if (f.k === 'fish') {
      say(t(`peng.feed.fish${f.hole}`));
      playFish();
      return;
    }
    field.hit(f.id);
    if (f.k === 'miss') {
      say(t('peng.feed.miss', { by: nick(f.by) }));
      playMiss();
    } else {
      say(t('peng.feed.catch', { by: nick(f.by), who: nick(f.who) }));
      playCatch();
    }
  });

  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    if (!e.repeat && state?.phase === 'round') stop();
  };
  window.addEventListener('keydown', onKey);

  const tick = setInterval(() => {
    if (!state) return;
    you.sync(state.phase, state.round);
    if (state.phase === 'countdown') {
      const left = Math.max(0, state.phaseEndsAt - client.serverNow());
      count.textContent = String(Math.max(1, Math.ceil(left / 1000)));
    } else render();
  }, 150);

  return {
    update(next) {
      state = next;
      render();
    },
    destroy() {
      clearInterval(tick);
      cancelMove();
      for (const timer of feedTimers) clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      offFrame();
      offFx();
      you.destroy();
      field.destroy();
      root.remove();
    },
  };
}
