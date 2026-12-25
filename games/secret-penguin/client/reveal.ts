import { clear, h } from '@party/ui';
import type { IPlayer } from '@party/core/shared';
import { FRAME_COLORS, type GameContext, type GameView } from '@party/ui/app-shell';
import type { SecretPenguinPublicState } from '../shared/types.js';
import { drawPenguin } from './penguin.js';
import { FISH_ICONS, readMap } from './util.js';

const ICON = 56;

function penguinIcon(seed: number, fallen: boolean, skin: string | undefined): HTMLCanvasElement {
  const canvas = h('canvas', { class: 'pg-icon' });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = canvas.height = ICON * dpr;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.scale(dpr, dpr);
  const pose = { fx: 0, fy: 1, step: 0, walk: 0, time: 1000, seed, fall: fallen ? 1 : 0 };
  drawPenguin(g, ICON / 2, ICON - 5, 32, pose, skin);
  return canvas;
}

/** Экран roundEnd: маски сняты — кто каким пингвином был, рыбы, поимки, очки. */
export function mountRoundEnd(
  container: HTMLElement,
  ctx: GameContext<SecretPenguinPublicState>,
): GameView<SecretPenguinPublicState> {
  const { t, me } = ctx;
  const list = h('div', { class: 'pg-end__list' });
  const root = h('div', { class: 'pg-end' }, [
    h('div', { class: 'pg-title pg-end__title' }, t('peng.end.title')),
    list,
  ]);
  container.append(root);
  let sig = '';

  function row(
    p: IPlayer,
    i: number,
    fishCount: number,
    catches: number,
    caughtBy: string | undefined,
  ): HTMLElement {
    const mine = p.id === me;
    const avatar = h('span', { class: 'pg-avatar' }, p.avatar);
    avatar.style.borderColor = FRAME_COLORS[p.frame] ?? 'transparent';
    const notes = [caughtBy ? t('peng.end.caughtBy', { name: caughtBy }) : t('peng.end.survived')];
    if (catches > 0) notes.push(t('peng.end.catches', { n: catches }));
    const fish = h(
      'div',
      { class: 'pg-fishes', role: 'img', 'aria-label': t('peng.end.fish', { n: fishCount }) },
      FISH_ICONS.map((_, k) =>
        h('span', { class: `pg-fish${k < fishCount ? ' pg-fish--on' : ''}` }, '🐟'),
      ),
    );
    const el = h('div', { class: `pg-row${mine ? ' pg-row--me' : ''}` }, [
      penguinIcon(i * 2 + 2, !!caughtBy, mine ? ctx.cosmetics().skin : undefined),
      h('div', { class: 'pg-row__main' }, [
        h('div', { class: 'pg-row__name' }, [
          avatar,
          h('span', {}, p.nick),
          mine ? h('span', { class: 'pg-row__you' }, t('peng.end.you')) : null,
        ]),
        fish,
        h('div', { class: 'pg-row__notes' }, notes.join(' · ')),
      ]),
      h('div', { class: 'pg-row__pts' }, `+${p.roundScore}`),
    ]);
    el.style.setProperty('--d', `${i * 120}ms`);
    return el;
  }

  return {
    update(state) {
      const fish = readMap(state.fishTotal);
      const catches = readMap(state.catches);
      const players = [...state.players.values()].sort((a, b) => b.roundScore - a.roundScore);
      const next = JSON.stringify([
        [...fish],
        [...catches],
        players.map((p) => [p.id, p.nick, p.roundScore]),
      ]);
      if (next === sig) return;
      sig = next;
      clear(list);
      players.forEach((p, i) => {
        const by = catches.get(p.id);
        const byNick = by === undefined ? undefined : (state.players.get(by)?.nick ?? '?');
        const count = [...catches.values()].filter((v) => v === p.id).length;
        list.append(row(p, i, fish.get(p.id) ?? 0, count, byNick));
      });
    },
    destroy() {
      root.remove();
    },
  };
}
