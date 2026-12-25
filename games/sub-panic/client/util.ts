import { h } from '@party/ui';
import { FRAME_COLORS } from '@party/ui/app-shell';
import type { IPlayer } from '@party/core/shared';
import type { DeviceKind } from '../shared/config.js';

export function commandKey(kind: DeviceKind, value: number): string {
  if (kind === 'toggle') return value === 1 ? 'sp.cmd.toggleOn' : 'sp.cmd.toggleOff';
  return `sp.cmd.${kind}`;
}

/** MapSchema (или Map) → значение по ключу. */
export function countOf(src: unknown, id: string): number {
  const get = (src as { get?: (k: string) => unknown } | null | undefined)?.get;
  const v: unknown = get?.call(src, id);
  return typeof v === 'number' ? v : 0;
}

/** Аватар-эмодзи в цветной рамке. */
export function avatarEl(p: IPlayer | undefined): HTMLElement {
  const el = h('span', { class: 'sp-avatar' }, p?.avatar ?? '🤿');
  el.style.borderColor = FRAME_COLORS[p?.frame ?? 'none'] ?? 'transparent';
  return el;
}

/** Не чаще одного вызова за `gapMs` (лишние отбрасываются). */
export function throttle(gapMs: number, now: () => number = Date.now): (fn: () => void) => void {
  let last = Number.NEGATIVE_INFINITY;
  return (fn) => {
    const t = now();
    if (t - last < gapMs) return;
    last = t;
    fn();
  };
}
