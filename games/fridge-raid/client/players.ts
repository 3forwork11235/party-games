import { clear, h } from '@party/ui';
import type { IPlayer } from '@party/core/shared';
import { FRAME_COLORS, type GameContext } from '@party/ui/app-shell';
import type { FridgeRaidPublicState } from '../shared/types.js';
import { listOf, readMap, signed } from './util.js';

const BADGE: Record<string, string> = { stay: '👣', leave: '🚪', grab: '🫳' };

export function avatarEl(p: IPlayer): HTMLElement {
  const el = h('span', { class: 'fr-avatar' }, p.avatar);
  el.style.borderColor = FRAME_COLORS[p.frame] ?? 'transparent';
  return el;
}

interface Tile {
  el: HTMLElement;
  bag: HTMLElement;
  badge: HTMLElement;
  delta: HTMLElement;
}

export interface PlayersView {
  el: HTMLElement;
  update(state: FridgeRaidPublicState): void;
}

/** Кухня (аватары с мешками) и дверь (кто уже ушёл с добычей). */
export function createPlayers(ctx: GameContext<FridgeRaidPublicState>): PlayersView {
  const { t, me } = ctx;
  const kitchen = h('div', { class: 'fr-kitchen' });
  const doorList = h('div', { class: 'fr-door__list' });
  const el = h('div', { class: 'fr-players' }, [
    kitchen,
    h('div', { class: 'fr-door' }, [
      h('span', { class: 'fr-door__label', title: t('fr.door') }, '🚪'),
      doorList,
    ]),
  ]);
  const tiles = new Map<string, Tile>();
  let flown = '';
  let doorSig = '?';

  function tileOf(p: IPlayer): Tile {
    let tile = tiles.get(p.id);
    if (tile) return tile;
    const bag = h('span', { class: 'fr-bag' });
    if (p.id === me) {
      const skin = ctx.cosmetics().skin;
      if (skin) bag.classList.add(`fr-bag--${skin}`);
    }
    const badge = h('span', { class: 'fr-p__badge' });
    const delta = h('span', { class: 'fr-p__delta' });
    const node = h('div', { class: `fr-p${p.id === me ? ' fr-p--me' : ''}` }, [
      badge,
      avatarEl(p),
      bag,
      h('span', { class: 'fr-p__nick' }, p.nick),
      delta,
    ]);
    tile = { el: node, bag, badge, delta };
    tiles.set(p.id, tile);
    return tile;
  }

  /** «Хвать!»: мешочки летят от уходящих к хватающим. */
  function fly(actions: Map<string, string>, loot: Map<string, number>, key: string): void {
    if (key === flown) return;
    flown = key;
    const from = [...actions].filter(([, a]) => a === 'leave').map(([id]) => tiles.get(id));
    const to = [...actions]
      .filter(([id, a]) => a === 'grab' && (loot.get(id) ?? 0) > 0)
      .map(([id]) => tiles.get(id));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const base = el.getBoundingClientRect();
    for (const a of from) {
      for (const b of to) {
        if (!a || !b) continue;
        const p = a.el.getBoundingClientRect();
        const q = b.el.getBoundingClientRect();
        const bag = h('span', { class: 'fr-fly' }, '💰');
        bag.style.left = `${p.left - base.left + p.width / 2 - 14}px`;
        bag.style.top = `${p.top - base.top}px`;
        el.append(bag);
        const dx = q.left - p.left;
        const dy = q.top - p.top;
        const anim = bag.animate?.(
          [
            { transform: 'translate(0,0) scale(1)' },
            { transform: `translate(${dx / 2}px,${dy / 2 - 46}px) scale(1.7) rotate(180deg)` },
            { transform: `translate(${dx}px,${dy}px) scale(1) rotate(360deg)` },
          ],
          { duration: 900, delay: 350, easing: 'ease-in-out', fill: 'both' },
        );
        if (anim) anim.onfinish = () => bag.remove();
        else bag.remove();
      }
    }
  }

  return {
    el,
    update(state) {
      const bags = readMap<number>(state.bags);
      const banked = readMap<number>(state.banked);
      const actions = readMap<string>(state.actions);
      const loot = readMap<number>(state.loot);
      const chosen = new Set(listOf(state.chosen));
      const reveal = state.stage === 'reveal';

      const here = [...bags.keys()].filter(
        (id) => !banked.has(id) || (reveal && actions.get(id) === 'leave'),
      );
      for (const [id, tile] of tiles) {
        if (here.includes(id)) continue;
        tile.el.remove();
        tiles.delete(id);
      }
      for (const id of here) {
        const p = state.players.get(id);
        if (!p) continue;
        const tile = tileOf(p);
        if (tile.el.parentElement !== kitchen) kitchen.append(tile.el);
        const action = reveal ? actions.get(id) : undefined;
        const leaving = action === 'leave';
        const delta = loot.get(id) ?? 0;
        const caught = state.woke !== '';
        tile.bag.textContent = String(
          leaving ? (banked.get(id) ?? 0) : caught ? Math.abs(delta) : (bags.get(id) ?? 0),
        );
        tile.badge.textContent = action
          ? (BADGE[action] ?? '')
          : state.stage === 'decide' && chosen.has(id)
            ? '✅'
            : state.stage === 'decide'
              ? '🤔'
              : '';
        tile.delta.textContent = delta !== 0 ? signed(delta) : '';
        tile.delta.classList.toggle('fr-p__delta--bad', delta < 0);
        tile.el.classList.toggle('fr-p--leaving', leaving);
        tile.el.classList.toggle('fr-p--grab', action === 'grab');
        tile.el.classList.toggle('fr-p--caught', caught);
        tile.el.classList.toggle('fr-p--offline', !p.connected);
      }

      const out = [...banked].filter(([id]) => !here.includes(id));
      const sig = out.map(([id, n]) => `${id}:${n}`).join(',');
      if (sig !== doorSig) {
        doorSig = sig;
        clear(doorList);
        for (const [id, n] of out) {
          const p = state.players.get(id);
          if (!p) continue;
          doorList.append(
            h('span', { class: `fr-out${id === me ? ' fr-out--me' : ''}`, title: p.nick }, [
              p.avatar,
              h('b', {}, `+${n}`),
            ]),
          );
        }
        if (out.length === 0) {
          doorList.append(h('span', { class: 'fr-door__empty' }, t('fr.doorEmpty')));
        }
      }

      if (reveal) fly(actions, loot, `${state.round}:${state.step}`);
    },
  };
}
