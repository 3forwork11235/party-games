import { h } from '@party/ui';
import type { TFunction } from '@party/i18n';
import type { Mode } from './field.js';
import { FISH_ICONS } from './util.js';

export interface HudModel {
  fish: readonly number[];
  balls: number;
  caught: boolean;
  mode: Mode;
  /** Секунд до первых снежков, 0 — уже можно. */
  warmup: number;
}

export interface HudHandlers {
  onMode(mode: Mode): void;
  onStop(): void;
  onWhere(): void;
}

/** Панель под льдиной: рыбы, снежки, «Где я?» и кнопки-режимы. */
export function createHud(t: TFunction, on: HudHandlers) {
  const button = (cls: string, text: string, act: () => void): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: `p-btn pg-btn ${cls}` }, text);
    b.addEventListener('click', () => {
      b.blur();
      act();
    });
    return b;
  };
  const fish = FISH_ICONS.map((icon) => h('span', { class: 'pg-fish' }, icon));
  const fishBox = h('div', { class: 'pg-fishes', role: 'img' }, fish);
  const balls = Array.from({ length: 3 }, () => h('span', { class: 'pg-ball' }));
  const ballBox = h('div', { class: 'pg-balls', role: 'img' }, balls);
  const where = button('pg-where', t('peng.where'), on.onWhere);
  const status = h('div', { class: 'pg-status', 'aria-live': 'polite' });
  const walk = button('', t('peng.walk'), () => on.onMode('walk'));
  const throwBtn = button('pg-throwbtn', t('peng.throw'), () => on.onMode('throw'));
  const stop = button('pg-stop', t('peng.stop'), on.onStop);
  const el = h('div', { class: 'pg-hud' }, [
    h('div', { class: 'pg-info' }, [fishBox, ballBox, where]),
    status,
    h('div', { class: 'pg-controls' }, [walk, throwBtn, stop]),
  ]);

  return {
    el,
    update(m: HudModel): void {
      fish.forEach((f, i) => f.classList.toggle('pg-fish--on', m.fish.includes(i)));
      fishBox.setAttribute('aria-label', t('peng.fishLabel', { n: m.fish.length }));
      balls.forEach((b, i) => b.classList.toggle('pg-ball--on', i < m.balls));
      ballBox.setAttribute('aria-label', t('peng.ballsLabel', { n: m.balls }));
      walk.disabled = m.caught;
      stop.disabled = m.caught;
      throwBtn.disabled = m.balls <= 0;
      walk.classList.toggle('pg-btn--on', !m.caught && m.mode === 'walk');
      throwBtn.classList.toggle('pg-btn--on', m.mode === 'throw');
      walk.setAttribute('aria-pressed', String(m.mode === 'walk'));
      throwBtn.setAttribute('aria-pressed', String(m.mode === 'throw'));
      const text = m.caught
        ? t(m.balls > 0 ? 'peng.ghost' : 'peng.ghostEmpty')
        : m.warmup > 0
          ? t('peng.warmup', { n: m.warmup })
          : '';
      if (status.textContent !== text) status.textContent = text;
    },
  };
}
