import { h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { MSG_FX, MSG_SHOUT, type FxMessage, type ShoutMessage } from '../shared/messages.js';
import type { SubPanicPublicState } from '../shared/types.js';
import { createFeed, createOrderCard } from './card.js';
import { createBars } from './hud.js';
import { createOverlays } from './overlay.js';
import { createPanel } from './panel.js';
import { Sound } from './sound.js';
import { createYouTracker } from './you.js';

const MUTE_KEY = 'sub-panic:muted';

export function mountGame(
  container: HTMLElement,
  ctx: GameContext<SubPanicPublicState>,
): GameView<SubPanicPublicState> {
  const { t, me } = ctx;
  let last: SubPanicPublicState | null = null;
  let raf = 0;

  const sound = new Sound();
  const mute = h('button', { type: 'button', class: 'p-btn sp-mute', 'aria-label': t('sp.mute') });
  const showMute = (): void => {
    mute.textContent = sound.muted ? '🔇' : '🔊';
  };
  mute.addEventListener('click', () => {
    sound.muted = !sound.muted;
    showMute();
    void ctx.platform.saveData(MUTE_KEY, sound.muted).catch(() => undefined);
  });
  showMute();
  void ctx.platform
    .loadData<boolean>(MUTE_KEY)
    .then((v) => {
      sound.muted = v === true;
      showMute();
    })
    .catch(() => undefined);

  const bars = createBars(t);
  const card = createOrderCard(ctx);
  const feed = createFeed(ctx);
  const panel = createPanel(ctx);
  const overlays = createOverlays(ctx);

  const diveTitle = h('div', { class: 'sp-count__title' });
  const countNum = h('div', { class: 'sp-count__num' });
  const countdown = h('div', { class: 'sp-count' }, [
    h('div', { class: 'sp-count__emoji' }, '🤿'),
    diveTitle,
    h('div', {}, t('sp.ready')),
    countNum,
  ]);
  const top = h('div', { class: 'sp-top' }, [bars.el, mute]);
  const play = h('div', { class: 'sp-play' }, [
    card.el,
    feed.el,
    h('div', { class: 'sp-deck' }, [panel.el, overlays.ink]),
  ]);
  const bubbles = h(
    'div',
    { class: 'sp-bubbles', 'aria-hidden': 'true' },
    Array.from({ length: 8 }, () => h('span')),
  );
  const water = h('div', { class: 'sp-water', 'aria-hidden': 'true' });
  const flash = h('div', { class: 'sp-flash', 'aria-hidden': 'true' });
  const root = h('div', { class: 'sp-game' }, [
    bubbles,
    water,
    top,
    countdown,
    play,
    flash,
    overlays.event,
  ]);
  container.append(root);

  const restart = (el: HTMLElement, cls: string): void => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };

  const you = createYouTracker(ctx.client, () => {
    if (last) render(last);
  });

  function render(state: SubPanicPublicState): void {
    const isRound = state.phase === 'round';
    countdown.hidden = isRound;
    play.hidden = !isRound;
    const hull = isRound ? state.hull : 100;
    bars.set(hull, isRound ? state.progress : 0);
    root.classList.toggle('sp-game--danger', hull < 40);
    water.style.transform = `translateY(${hull < 40 ? 55 + hull : 100}%)`;
    diveTitle.textContent = t('sp.dive', { round: state.round, total: state.totalRounds });
    const info = you.get(state.round);
    if (isRound) {
      panel.update(info?.panel ?? []);
      card.update(info?.order ?? null, info !== null);
    }
    overlays.update(state);
  }

  const offShout = ctx.client.onGame<ShoutMessage>(MSG_SHOUT, (msg) => {
    if (!last) return;
    const mine = you.get(last.round)?.panel.some((d) => d.name === msg.name) ?? false;
    feed.add(msg, mine && msg.by !== me, last);
  });
  const offFx = ctx.client.onGame<FxMessage>(MSG_FX, (fx) => {
    if (fx.k === 'ok') {
      if (fx.by === me || fx.for === me) {
        sound.ding();
        restart(top, 'sp-top--ok');
      }
    } else if (fx.k === 'fail' && fx.id === me) {
      sound.honk();
      restart(flash, 'sp-flash--on');
      restart(top, 'sp-top--shake');
    } else if (fx.k === 'event') {
      if (fx.ok) sound.ding();
      else {
        sound.honk();
        restart(flash, 'sp-flash--on');
      }
    } else if (fx.k === 'ink' && fx.ids.includes(me)) {
      overlays.spill();
      sound.honk();
    }
  });

  let seenEvent = '';
  const tick = (): void => {
    raf = requestAnimationFrame(tick);
    if (!last) return;
    const now = ctx.client.serverNow();
    if (last.phase === 'countdown') {
      const left = Math.ceil((last.phaseEndsAt - now) / 1000);
      const text = String(Math.max(1, left));
      if (countNum.textContent !== text) countNum.textContent = text;
    } else {
      card.frame(now);
      overlays.frame(now);
    }
  };
  tick();

  return {
    update(state) {
      last = state;
      if (state.event && state.event !== seenEvent) sound.siren();
      seenEvent = state.event;
      you.sync(state);
      render(state);
    },
    destroy() {
      cancelAnimationFrame(raf);
      offShout();
      offFx();
      you.destroy();
      card.destroy();
      panel.destroy();
      overlays.destroy();
      sound.destroy();
      root.remove();
    },
  };
}
