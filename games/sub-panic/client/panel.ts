import { clear, h } from '@party/ui';
import type { GameContext } from '@party/ui/app-shell';
import { MSG_ACT } from '../shared/messages.js';
import type { Device, SubPanicPublicState } from '../shared/types.js';
import { createControl, type Control } from './controls.js';

export interface Panel {
  el: HTMLElement;
  update(devices: readonly Device[]): void;
  destroy(): void;
}

/** Пульт: пересобирается только при смене набора приборов (новое погружение). */
export function createPanel(ctx: GameContext<SubPanicPublicState>): Panel {
  const skin = ctx.cosmetics().skin;
  const el = h('div', {
    class: `sp-panel${skin ? ` sp-skin--${skin}` : ''}`,
    'aria-label': ctx.t('sp.panel'),
  });
  const controls = new Map<string, Control>();
  let sig = '';

  const drop = (): void => {
    for (const c of controls.values()) c.destroy();
    controls.clear();
    clear(el);
  };

  return {
    el,
    update(devices) {
      const next = devices.map((d) => d.id).join();
      if (next !== sig) {
        sig = next;
        drop();
        for (const d of devices) {
          const control = createControl(d, ctx.t, (value) =>
            ctx.client.sendGame(MSG_ACT, { deviceId: d.id, value }),
          );
          controls.set(d.id, control);
          el.append(
            h('div', { class: `sp-device sp-device--${d.kind}` }, [
              h('div', { class: 'sp-device__name' }, d.name),
              control.el,
            ]),
          );
        }
        return;
      }
      for (const d of devices) controls.get(d.id)?.set(d.value);
    },
    destroy() {
      drop();
      el.remove();
    },
  };
}
