import { KINDS, RULES, type DeviceKind } from './config.js';
import type { Device } from './types.js';

export type NamePool = Record<DeviceKind, readonly string[]>;
export type Rnd = () => number;

export function randInt(rnd: Rnd, n: number): number {
  return Math.min(n - 1, Math.floor(rnd() * n));
}

export function between(rnd: Rnd, [min, max]: readonly [number, number]): number {
  return Math.round(min + rnd() * (max - min));
}

export function shuffle<T>(src: readonly T[], rnd: Rnd): T[] {
  const a = [...src];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(rnd, i + 1);
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export const panelSize = (dive: number): number => (dive <= 2 ? 4 : dive <= 4 ? 5 : 6);
export const orderMs = (dive: number): number => Math.max(8000, 15000 - 1500 * (dive - 1));
export const progressStep = (n: number): number => 100 / (6 * n + 4);
export const hullPenalty = (n: number): number => 100 / (3 * n + 5);
export const octopusGoal = (n: number): number => 7 * n;
export const inkCount = (n: number): number => Math.max(1, Math.round(n / 3));

/** Пульты на погружение: ≥ 3 типов на пульте, названия не повторяются в комнате. */
export function buildPanels(
  playerIds: readonly string[],
  dive: number,
  pool: NamePool,
  rnd: Rnd,
): Map<string, Device[]> {
  const names = {} as Record<DeviceKind, string[]>;
  for (const k of KINDS) names[k] = shuffle(pool[k], rnd);
  const out = new Map<string, Device[]>();
  let seq = 0;
  for (const id of playerIds) {
    const kinds: DeviceKind[] = shuffle(KINDS, rnd).slice(0, 3);
    while (kinds.length < panelSize(dive)) {
      const free = KINDS.filter((k) => names[k].length > kinds.filter((x) => x === k).length);
      kinds.push(free[randInt(rnd, free.length)] ?? 'button');
    }
    const panel = shuffle(kinds, rnd).map((kind): Device => {
      const name = names[kind].pop() ?? `${kind} ${seq}`;
      const value = kind === 'toggle' ? randInt(rnd, 2) : 0;
      return { id: `d${dive}-${++seq}`, kind, name, value };
    });
    out.set(id, panel);
  }
  return out;
}

/** Значение новой команды: для toggle/slider отличается от текущего. */
export function orderValue(device: Device, rnd: Rnd): number {
  if (device.kind === 'toggle') return device.value === 1 ? 0 : 1;
  if (device.kind === 'slider') {
    const v = randInt(rnd, RULES.sliderMax);
    return v >= device.value ? v + 1 : v;
  }
  return 1;
}

/** Допустимо ли значение из сообщения `act` для прибора этого типа. */
export function isValidValue(kind: DeviceKind, value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return false;
  if (kind === 'toggle') return value === 0 || value === 1;
  if (kind === 'slider') return value >= 0 && value <= RULES.sliderMax;
  return value === 1;
}
