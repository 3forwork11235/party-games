import { describe, expect, it, vi } from 'vitest';
import { DELAY_MS, FrameBuffer } from '../client/interp.js';
import { BODY_DY, clampToField, pickTarget, toWorld, VIEW } from '../client/view.js';
import { createYouTracker, parseYou } from '../client/you.js';

describe('клиент', () => {
  it('интерполяция между кадрами с задержкой', () => {
    const buf = new FrameBuffer();
    expect(buf.sample(0)).toEqual([]);
    buf.push({ t: 1000, p: [[0, 1, 1]] }, 5000);
    buf.push({ t: 1100, p: [[0, 2, 1]] }, 5130);
    expect(buf.sample(5000 + 50 + DELAY_MS)[0]?.x).toBeCloseTo(1.5, 1);
    expect(buf.sample(9000)[0]?.x).toBe(2);
    buf.push({ t: 1100, p: [[0, 9, 9]] }, 5140);
    expect(buf.sample(9000)[0]?.x).toBe(2);
  });

  it('перевод касания в координаты поля', () => {
    expect(toWorld(0, 0, 328)).toEqual({ x: VIEW.x0, y: VIEW.y0 });
    expect(toWorld(164, 164, 328).x).toBeCloseTo(6);
    expect(clampToField({ x: -3, y: 99 })).toEqual({ x: 0.4, y: 11.6 });
  });

  it('прицел липнет к ближайшему телу, пропуская себя и лежащих', () => {
    const birds = [
      { x: 5, y: 5 },
      { x: 5.5, y: 5 },
      { x: 9, y: 9 },
    ];
    const at = { x: 5.1, y: 5 - BODY_DY };
    expect(pickTarget(at, birds, () => false)).toBe(0);
    expect(pickTarget(at, birds, (id) => id === 0)).toBe(1);
    expect(pickTarget({ x: 1, y: 1 }, birds, () => false)).toBeNull();
  });

  it('you: разбор и повторный hello не чаще раза в 2 с', () => {
    expect(parseYou(null)).toBeNull();
    expect(parseYou({ round: 1, id: 3, fish: [1, 'x'], balls: 2 })).toEqual({
      round: 1,
      id: 3,
      fish: [1],
      balls: 2,
      caught: false,
    });
    let now = 0;
    const send = vi.fn();
    const you = createYouTracker(
      { onGame: () => () => undefined, sendGame: send },
      () => undefined,
      () => now,
    );
    you.sync('countdown', 1);
    you.sync('round', 1);
    you.sync('round', 1);
    now = 2000;
    you.sync('round', 1);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
