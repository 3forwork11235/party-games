import { clear, h } from '@party/ui';
import type { TFunction } from './types.js';
import { isMuted, toggleMuted, unlockSound } from './sound.js';

export interface HudData {
  weatherEmoji: string;
  weatherName: string;
  alive: number;
  total: number;
  /** Последние столкновения в воду. */
  feed: string[];
}

export interface CardData {
  emoji: string;
  name: string;
  desc: string;
  count: number;
}

export interface Hud {
  top: HTMLElement;
  /** Слои поверх поля. */
  overlay: HTMLElement[];
  update(d: HudData): void;
  card(d: CardData | null): void;
  /** null — не чайка; progress 0..1 (1 — можно бросать). */
  gull(progress: number | null): void;
}

export function createHud(t: TFunction): Hud {
  const weather = h('div', { class: 'ram-chip' });
  const alive = h('div', { class: 'ram-chip' });
  const mute = h('button', { type: 'button', class: 'ram-mute', 'aria-label': t('ram.sound') });
  const paintMute = (): void => {
    mute.textContent = isMuted() ? '🔇' : '🔊';
  };
  mute.addEventListener('click', () => {
    unlockSound();
    toggleMuted();
    paintMute();
  });
  paintMute();
  const top = h('div', { class: 'ram-hud' }, [weather, alive, mute]);

  const feed = h('div', { class: 'ram-feed' });
  const cEmoji = h('div', { class: 'ram-card__emoji' });
  const cName = h('div', { class: 'ram-card__name' });
  const cDesc = h('div', { class: 'ram-card__desc' });
  const cCount = h('div', { class: 'ram-card__count' });
  const card = h('div', { class: 'ram-card' }, [
    cEmoji,
    h('div', { class: 'ram-card__text' }, [cName, cDesc]),
    cCount,
  ]);
  const hint = h('div', { class: 'ram-gull__hint' });
  const bar = h('div', { class: 'ram-gull__bar' });
  const gull = h('div', { class: 'ram-gull' }, [
    hint,
    h('div', { class: 'ram-gull__track' }, [bar]),
  ]);
  card.hidden = true;
  gull.hidden = true;

  let sig = '';
  return {
    top,
    overlay: [feed, card, gull],
    update(d) {
      const next = JSON.stringify(d);
      if (next === sig) return;
      sig = next;
      weather.textContent = `${d.weatherEmoji} ${d.weatherName}`;
      alive.textContent = t('ram.alive', { k: d.alive, n: d.total });
      clear(feed);
      for (const line of d.feed) feed.append(h('div', { class: 'ram-feed__line' }, line));
    },
    card(d) {
      card.hidden = d === null;
      if (!d) return;
      if (cName.textContent !== d.name) {
        cEmoji.textContent = d.emoji;
        cName.textContent = d.name;
        cDesc.textContent = d.desc;
      }
      const count = String(d.count);
      if (cCount.textContent !== count) cCount.textContent = count;
    },
    gull(progress) {
      gull.hidden = progress === null;
      if (progress === null) return;
      const ready = progress >= 1;
      const text = t(ready ? 'ram.gullHint' : 'ram.gullWait');
      if (hint.textContent !== text) hint.textContent = text;
      gull.classList.toggle('ram-gull--ready', ready);
      bar.style.transform = `scaleX(${Math.max(0, Math.min(1, progress))})`;
    },
  };
}
