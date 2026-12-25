import { h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import { SNOW, gameConfig } from '../shared/config.js';
import { startRadius, startSpots } from '../shared/ice.js';
import {
  FLAG,
  MSG_FRAME,
  MSG_FX,
  MSG_HELLO,
  MSG_INPUT,
  MSG_SNOWBALL,
  MSG_YOU,
  type Frame,
  type Fx,
  type YouMessage,
} from '../shared/messages.js';
import type { RamRumblePublicState } from '../shared/types.js';
import { WEATHER_EMOJI, isWeather } from '../shared/weather.js';
import { feedLines } from './feed.js';
import { createHud } from './hud.js';
import { createControls } from './input.js';
import { FrameBuffer, type WorldView } from './interp.js';
import { createReactions } from './reactions.js';
import { fitCamera, toWorld, viewRadius, type Camera } from './render/camera.js';
import { Effects } from './render/particles.js';
import { drawScene } from './render/scene.js';
import { InputSender } from './sender.js';
import { unlockSound } from './sound.js';
import { createStage } from './stage.js';
import { listOf, mapOf, playersOf, ramColor } from './util.js';

/** Высота под джойстиком и кнопкой / под карточкой погоды. */
const RESERVE_PLAY = 120;
const RESERVE_CARD = 150;

export function mountGame(
  container: HTMLElement,
  ctx: GameContext<RamRumblePublicState>,
): GameView<RamRumblePublicState> {
  const { t, client, me } = ctx;
  let state: RamRumblePublicState | null = null;
  let order: string[] = [];
  let snowReadyAt = 0;
  let camera: Camera = { cx: 0, cy: 0, scale: 1 };
  let viewR = 0;
  let reserve = RESERVE_CARD;
  let prevAt = performance.now();
  let raf = 0;

  const hud = createHud(t);
  const stage = createStage();
  stage.el.append(...hud.overlay);
  const root = h('div', { class: 'ram-game' }, [hud.top, stage.el]);
  container.append(root);

  const skin = ctx.cosmetics().skin;
  const looks = (idx: number): { color: string; skin?: string | undefined } => ({
    color: ramColor(idx),
    skin: order[idx] === me ? skin : undefined,
  });
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects = new Effects(calm);
  const reactions = createReactions(effects, t, looks);
  const buffer = new FrameBuffer();
  const sender = new InputSender((s) => client.sendGame(MSG_INPUT, s));
  const controls = createControls({
    stage: stage.el,
    label: t('ram.dash'),
    onTap(px, py) {
      if (!isGull() || client.serverNow() < snowReadyAt) return;
      client.sendGame(MSG_SNOWBALL, toWorld(camera, px, py));
    },
  });

  const offs = [
    client.onGame<Frame>(MSG_FRAME, (f) => buffer.push(f, performance.now())),
    client.onGame<Fx>(MSG_FX, (fx) => reactions.push(fx, performance.now())),
    client.onGame<YouMessage>(MSG_YOU, (m) => {
      if (m.round === state?.round) snowReadyAt = m.snowReadyAt;
    }),
  ];
  const unlock = (): void => unlockSound();
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  const isAlive = (): boolean => listOf(state?.alive).includes(me);
  const isGull = (): boolean => state?.phase === 'round' && order.includes(me) && !isAlive();

  /** До первого кадра показываем расстановку, посчитанную так же, как на сервере. */
  function preview(s: RamRumblePublicState, now: number): WorldView {
    const n = playersOf(s).size;
    const weather = isWeather(s.weather) ? s.weather : 'normal';
    const rams = startSpots(n, weather, s.round).map((p, idx) => ({
      idx,
      ...p,
      charge: 0,
      flags: 0,
      vx: 0,
      vy: 0,
    }));
    return { r: startRadius(n, weather), w: [0, 0], rams, items: [], balls: [], t: now };
  }

  function loop(at: number): void {
    raf = requestAnimationFrame(loop);
    const s = state;
    const { w, h: height } = stage.size();
    const dt = Math.min(0.05, Math.max(0, (at - prevAt) / 1000));
    prevAt = at;
    if (!s || !stage.g || w === 0) return;

    const counting = s.phase === 'countdown';
    order = counting ? [...playersOf(s).keys()] : listOf(s.order);
    const alive = isAlive();
    controls.setEnabled(s.phase === 'round' && alive);
    sender.update(controls.read(), at);

    const sample = counting ? null : buffer.sample(at);
    const view = sample ?? preview(s, client.serverNow());
    reactions.frame(view, at);
    effects.step(dt);

    const target = viewRadius(view.r);
    const ease = 1 - Math.exp(-3 * dt);
    viewR = viewR === 0 ? target : viewR + (target - viewR) * ease;
    const wantReserve = counting ? RESERVE_CARD : RESERVE_PLAY;
    reserve += (wantReserve - reserve) * ease;
    camera = fitCamera(w, height, viewR, reserve);

    const players = playersOf(s);
    const nick = (id: string): string => players.get(id)?.nick ?? '?';
    const elapsed = (gameConfig.roundMs - (s.phaseEndsAt - client.serverNow())) / 1000;
    const fallen = counting ? [] : listOf(s.falls);
    drawScene(stage.g, { w, h: height }, camera, {
      view,
      weather: s.weather,
      effects,
      tremble: s.phase === 'round' && elapsed > 57 && elapsed < 60 ? 1 : 0,
      youLabel: counting ? t('ram.itsYou') : '',
      t: at / 1000,
      info: (idx) => {
        const id = order[idx] ?? '';
        return {
          ...looks(idx),
          avatar: players.get(id)?.avatar ?? '',
          nick: nick(id),
          isMe: id === me,
          dizzy: reactions.isDizzy(idx, at),
        };
      },
      gulls: fallen.map((id) => ({
        label: nick(id),
        color: ramColor(order.indexOf(id)),
        isMe: id === me,
      })),
    });

    const own = view.rams.find((r) => order[r.idx] === me);
    stage.el.classList.toggle('ram-stage--cooldown', Boolean(own && own.flags & FLAG.cooldown));
    stage.el.classList.toggle('ram-stage--gull', isGull());
    renderHud(s, counting, nick);
  }

  function renderHud(
    s: RamRumblePublicState,
    counting: boolean,
    nick: (id: string) => string,
  ): void {
    const weather = isWeather(s.weather) ? s.weather : 'normal';
    const total = order.length;
    hud.update({
      weatherEmoji: WEATHER_EMOJI[weather],
      weatherName: t(`ram.weather.${weather}.name`),
      alive: counting ? total : listOf(s.alive).length,
      total,
      feed: counting
        ? []
        : feedLines({ falls: listOf(s.falls), lastKnocker: mapOf(s.lastKnocker), nick }, t),
    });
    hud.card(
      counting
        ? {
            emoji: WEATHER_EMOJI[weather],
            name: t(`ram.weather.${weather}.name`),
            desc: t(`ram.weather.${weather}.desc`),
            count: Math.max(1, Math.ceil((s.phaseEndsAt - client.serverNow()) / 1000)),
          }
        : null,
    );
    const left = snowReadyAt - client.serverNow();
    hud.gull(isGull() ? 1 - Math.max(0, left) / (SNOW.cooldownSec * 1000) : null);
  }

  client.sendGame(MSG_HELLO, {});
  raf = requestAnimationFrame(loop);

  return {
    update(next) {
      // Новый раунд: личные данные прошлого не годятся.
      if (state && next.round !== state.round) snowReadyAt = 0;
      state = next;
    },
    destroy() {
      cancelAnimationFrame(raf);
      offs.forEach((off) => off());
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      controls.destroy();
      stage.destroy();
      root.remove();
    },
  };
}
