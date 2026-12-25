import { BONUS, ITEM_KINDS } from './config.js';
import { round2, worldRadius, type Ram, type World } from './world.js';

/** Появление, смывание растаявшим льдом и подбор бонусов. */
export function stepItems(w: World): void {
  const r = worldRadius(w);
  w.items = w.items.filter((it) => Math.hypot(it.x, it.y) <= r);
  if (w.t >= w.nextItemAt) {
    w.nextItemAt += BONUS.everySec;
    if (w.items.length < BONUS.max) spawnItem(w, r);
  }
  for (let i = 0; i < w.rams.length; i++) {
    const ram = w.rams[i];
    if (!ram?.alive) continue;
    const idx = w.items.findIndex(
      (it) => Math.hypot(it.x - ram.x, it.y - ram.y) <= BONUS.pickRadius,
    );
    const item = w.items[idx];
    if (!item) continue;
    w.items.splice(idx, 1);
    applyItem(ram, item.kind);
    w.events.push({ k: 'pick', x: round2(item.x), y: round2(item.y), a: i, f: item.kind });
  }
}

function spawnItem(w: World, r: number): void {
  const a = w.rnd() * Math.PI * 2;
  const d = Math.sqrt(w.rnd()) * r * 0.7;
  const kind = Math.min(ITEM_KINDS.length - 1, Math.floor(w.rnd() * ITEM_KINDS.length));
  w.items.push({ id: ++w.itemSeq, kind, x: Math.cos(a) * d, y: Math.sin(a) * d });
}

export function applyItem(ram: Ram, kind: number): void {
  const name = ITEM_KINDS[kind];
  if (name === 'giant') ram.giant = BONUS.giantSec;
  else if (name === 'pepper') {
    ram.pepper = BONUS.pepperSec;
    ram.cooldown = Math.min(ram.cooldown, BONUS.pepperCooldown);
  } else if (name === 'wool') ram.wool = BONUS.woolSec;
}
