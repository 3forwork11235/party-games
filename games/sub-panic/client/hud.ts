import { h } from '@party/ui';
import type { TFunction } from '@party/ui';

export interface Bars {
  el: HTMLElement;
  set(hull: number, progress: number): void;
}

/** Две полосы: корпус и глубина. */
export function createBars(t: TFunction): Bars {
  const bar = (mod: string, icon: string, label: string) => {
    const fill = h('div', { class: 'sp-bar__fill' });
    const value = h('span', { class: 'sp-bar__value' });
    const el = h('div', { class: `sp-bar sp-bar--${mod}`, role: 'meter', 'aria-label': label }, [
      fill,
      h('span', { class: 'sp-bar__label' }, `${icon} ${label}`),
      value,
    ]);
    const set = (n: number): void => {
      const v = Math.round(Math.min(100, Math.max(0, n)));
      fill.style.transform = `scaleX(${v / 100})`;
      value.textContent = `${v}%`;
      el.setAttribute('aria-valuenow', String(v));
    };
    return { el, set };
  };
  const hull = bar('hull', '🛡', t('sp.hull'));
  const depth = bar('depth', '⚓', t('sp.depth'));
  return {
    el: h('div', { class: 'sp-bars' }, [hull.el, depth.el]),
    set(a, b) {
      hull.set(a);
      depth.set(b);
    },
  };
}
