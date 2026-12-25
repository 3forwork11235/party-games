import { h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import { RULES } from '../shared/config.js';
import { MSG_SHOUT, type ShoutMessage } from '../shared/messages.js';
import type { Order, SubPanicPublicState } from '../shared/types.js';
import { avatarEl, commandKey } from './util.js';

const FEED_SIZE = 3;

export interface OrderCard {
  el: HTMLElement;
  update(order: Order | null, ready: boolean): void;
  /** Каждый кадр: полоса времени. */
  frame(now: number): void;
  destroy(): void;
}

/** Крупная карточка «Кричи: …» с полосой времени и кнопкой «Крикнуть». */
export function createOrderCard(ctx: GameContext<SubPanicPublicState>): OrderCard {
  const { t } = ctx;
  const label = h('div', { class: 'sp-card__label' }, t('sp.yell'));
  const text = h('div', { class: 'sp-card__text' });
  const fill = h('div', { class: 'sp-card__fill' });
  const shout = h('button', { type: 'button', class: 'p-btn sp-card__shout' }, t('sp.shout'));
  const el = h('div', { class: 'sp-card' }, [
    label,
    text,
    h('div', { class: 'sp-card__time' }, fill),
    shout,
  ]);
  let order: Order | null = null;
  let cooldown: ReturnType<typeof setTimeout> | undefined;

  shout.addEventListener('click', () => {
    if (!order) return;
    ctx.client.sendGame(MSG_SHOUT, {});
    shout.disabled = true;
    cooldown = setTimeout(() => {
      cooldown = undefined;
      shout.disabled = !order;
    }, RULES.shoutGapMs);
  });

  return {
    el,
    update(next, ready) {
      const changed = next?.id !== order?.id;
      order = next;
      const value = next
        ? t(commandKey(next.kind, next.value), { name: next.name, value: next.value })
        : t(ready ? 'sp.waitOrder' : 'sp.loading');
      if (text.textContent !== value) text.textContent = value;
      label.hidden = !next;
      shout.disabled = !next || cooldown !== undefined;
      if (changed) {
        el.classList.remove('sp-card--new');
        void el.offsetWidth;
        if (next) el.classList.add('sp-card--new');
      }
    },
    frame(now) {
      const k = order ? Math.min(1, Math.max(0, (order.endsAt - now) / order.totalMs)) : 0;
      fill.style.transform = `scaleX(${k})`;
      fill.style.backgroundColor = `hsl(${Math.round(k * 120)} 80% 50%)`;
    },
    destroy() {
      if (cooldown !== undefined) clearTimeout(cooldown);
      el.remove();
    },
  };
}

export interface Feed {
  el: HTMLElement;
  add(msg: ShoutMessage, mine: boolean, state: SubPanicPublicState): void;
}

/** Последние крики пузырьками; крик про мой прибор подсвечен. */
export function createFeed(ctx: GameContext<SubPanicPublicState>): Feed {
  const el = h('div', { class: 'sp-feed', 'aria-live': 'polite' });
  return {
    el,
    add(msg, mine, state) {
      const p = state.players.get(msg.by);
      const bubble = ctx.t(commandKey(msg.kind, msg.value), { name: msg.name, value: msg.value });
      el.append(
        h('div', { class: `sp-shout${mine ? ' sp-shout--mine' : ''}` }, [
          avatarEl(p),
          h('span', { class: 'sp-shout__bubble' }, bubble),
        ]),
      );
      while (el.children.length > FEED_SIZE) el.firstElementChild?.remove();
    },
  };
}
