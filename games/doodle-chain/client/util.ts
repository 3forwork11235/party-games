import { h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import { countByPage } from '../shared/scoring.js';
import type { DoodleChainPublicState as State } from '../shared/types.js';

export type Ctx = GameContext<State>;

export function listOf(src: Iterable<string> | undefined): string[] {
  return src ? [...src] : [];
}

/** MapSchema реакций → обычная Map. */
export function reactionsOf(state: State): Map<string, number> {
  const out = new Map<string, number>();
  state.reactions?.forEach((v, k) => out.set(k, v));
  return out;
}

export function reactionCounts(state: State): Map<string, number> {
  return countByPage(reactionsOf(state).keys());
}

export function nickOf(state: State, id: string): string {
  return state.players.get(id)?.nick ?? '?';
}

export function chip(state: State, id: string): HTMLElement {
  const p = state.players.get(id);
  return h('span', { class: 'dc-chip' }, `${p?.avatar ?? '🙂'} ${p?.nick ?? '?'}`);
}

export function button(cls: string, label: string, onClick: () => void): HTMLButtonElement {
  return h('button', { type: 'button', class: `p-btn ${cls}`, onClick }, label);
}

/** «Готовы k/n» по подключённым участникам круга. */
export function readyCount(
  state: State,
  me: string,
  mine: boolean,
): { done: number; total: number } {
  const ready = new Set(listOf(state.ready));
  if (mine) ready.add(me);
  else ready.delete(me);
  const active = listOf(state.order).filter((id) => state.players.get(id)?.connected);
  return { done: active.filter((id) => ready.has(id)).length, total: active.length };
}

export const skinClass = (ctx: Ctx): string => {
  const skin = ctx.cosmetics().skin;
  return skin ? ` dc-frame--${skin}` : '';
};
