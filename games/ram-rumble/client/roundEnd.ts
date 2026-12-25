import { clear, h } from '@party/ui';
import type { GameContext, GameView } from '@party/ui/app-shell';
import type { RamRumblePublicState } from '../shared/types.js';
import { WEATHER_EMOJI, isWeather } from '../shared/weather.js';
import { buildPlaces, type Place } from './places.js';
import { listOf, mapOf, playersOf, ramColor } from './util.js';

const MEDALS = ['🥇', '🥈', '🥉'];

/** Итоги раунда: места с причиной вылета, столкнутые и очки. */
export function mountRoundEnd(
  container: HTMLElement,
  ctx: GameContext<RamRumblePublicState>,
): GameView<RamRumblePublicState> {
  const { t, me } = ctx;
  const list = h('div', { class: 'ram-places' });
  const next = h('div', { class: 'ram-next' });
  const root = h('div', { class: 'ram-reveal' }, [list, next]);
  container.append(root);
  let sig = '';

  function row(p: Place, i: number, state: RamRumblePublicState): HTMLElement {
    const players = playersOf(state);
    const player = players.get(p.id);
    const reason =
      p.reason === 'knocked'
        ? t('ram.reason.knocked', { name: players.get(p.by)?.nick ?? '?' })
        : t(`ram.reason.${p.reason}`);
    const avatar = h('span', { class: 'ram-place__avatar' }, player?.avatar ?? '🐏');
    avatar.style.background = ramColor(listOf(state.order).indexOf(p.id));
    const el = h('div', { class: `ram-place${p.id === me ? ' ram-place--me' : ''}` }, [
      h('span', { class: 'ram-place__num' }, MEDALS[p.place - 1] ?? String(p.place)),
      avatar,
      h('div', { class: 'ram-place__text' }, [
        h('div', { class: 'ram-place__nick' }, player?.nick ?? '?'),
        h('div', { class: 'ram-place__reason' }, [
          reason,
          p.knocks > 0 ? ` · ${t('ram.knocks', { n: p.knocks })}` : '',
        ]),
      ]),
      h('div', { class: 'ram-place__score' }, [
        h('div', { class: 'ram-place__plus' }, `+${player?.roundScore ?? 0}`),
        h('div', { class: 'ram-place__total' }, String(player?.score ?? 0)),
      ]),
    ]);
    el.style.animationDelay = `${i * 90}ms`;
    return el;
  }

  return {
    update(state) {
      const places = buildPlaces({
        order: listOf(state.order),
        alive: listOf(state.alive),
        falls: listOf(state.falls),
        lastKnocker: mapOf(state.lastKnocker),
        knocks: mapOf(state.knocks),
      });
      const players = playersOf(state);
      const key = places.map((p) => `${p.id}:${p.reason}:${players.get(p.id)?.score}`).join();
      if (key === sig) return;
      sig = key;
      clear(list);
      places.forEach((p, i) => list.append(row(p, i, state)));
      const weather = isWeather(state.weather) ? state.weather : 'normal';
      next.textContent =
        state.round < state.totalRounds
          ? t('ram.nextWeather', {
              name: `${WEATHER_EMOJI[weather]} ${t(`ram.weather.${weather}.name`)}`,
            })
          : t('ram.lastRound');
    },
    destroy() {
      root.remove();
    },
  };
}
