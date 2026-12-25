import { CAKE_POINTS, type Action } from './config.js';

/** Кухня одной ночи: кто крадётся, мешки, унесённое, стол. */
export interface Kitchen {
  inside: string[];
  bags: Map<string, number>;
  banked: Map<string, number>;
  crumbs: number;
  cake: boolean;
}

export function newKitchen(ids: readonly string[]): Kitchen {
  return {
    inside: [...ids],
    bags: new Map(ids.map((id) => [id, 0])),
    banked: new Map(),
    crumbs: 0,
    cake: false,
  };
}

/** Изменения за шаг: playerId → ±N (нули не пишутся). */
export type Loot = Map<string, number>;

function add(map: Map<string, number>, id: string, n: number): void {
  if (n !== 0) map.set(id, (map.get(id) ?? 0) + n);
}

/** Ушедший попадает в `banked` даже с нулём: по этому видно, кто за дверью. */
function bank(k: Kitchen, id: string, n: number): void {
  k.banked.set(id, (k.banked.get(id) ?? 0) + n);
}

/** Вкусняшка: всем поровну, остаток — крошки. */
export function applyTreat(k: Kitchen, value: number): Loot {
  const loot: Loot = new Map();
  const n = k.inside.length;
  if (n === 0) return loot;
  const each = Math.floor(value / n);
  for (const id of k.inside) {
    add(k.bags, id, each);
    add(loot, id, each);
  }
  k.crumbs += value - each * n;
  return loot;
}

/** Бабушка проснулась: все на кухне теряют мешки, стол пропадает. */
export function applyWake(k: Kitchen): Loot {
  const loot: Loot = new Map();
  for (const id of k.inside) {
    add(loot, id, -(k.bags.get(id) ?? 0));
    k.bags.set(id, 0);
  }
  k.inside = [];
  k.crumbs = 0;
  k.cake = false;
  return loot;
}

/** Вскрытие решений. Без решения — `stay`. */
export function resolveStep(k: Kitchen, actions: ReadonlyMap<string, Action>): Loot {
  const loot: Loot = new Map();
  const leavers = k.inside.filter((id) => actions.get(id) === 'leave');
  const grabbers = k.inside.filter((id) => actions.get(id) === 'grab');

  if (leavers.length === 0) {
    for (const id of grabbers) {
      const drop = Math.floor((k.bags.get(id) ?? 0) / 2);
      add(k.bags, id, -drop);
      add(loot, id, -drop);
      k.crumbs += drop;
    }
    return loot;
  }

  if (grabbers.length > 0) {
    for (const from of leavers) {
      const each = Math.floor(Math.floor((k.bags.get(from) ?? 0) / 2) / grabbers.length);
      for (const to of grabbers) {
        add(k.bags, from, -each);
        add(loot, from, -each);
        add(k.bags, to, each);
        add(loot, to, each);
      }
    }
  }

  const share = Math.floor(k.crumbs / leavers.length);
  k.crumbs -= share * leavers.length;
  const cake = k.cake && leavers.length === 1 ? CAKE_POINTS : 0;
  if (cake > 0) k.cake = false;
  for (const id of leavers) {
    add(loot, id, share + cake);
    bank(k, id, (k.bags.get(id) ?? 0) + share + cake);
    k.bags.set(id, 0);
  }
  k.inside = k.inside.filter((id) => !leavers.includes(id));
  return loot;
}

/** Колода кончилась: оставшиеся уносят свои мешки. */
export function bankAll(k: Kitchen): void {
  for (const id of k.inside) {
    bank(k, id, k.bags.get(id) ?? 0);
    k.bags.set(id, 0);
  }
  k.inside = [];
}
