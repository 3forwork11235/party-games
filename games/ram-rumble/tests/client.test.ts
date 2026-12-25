import { describe, expect, it } from 'vitest';
import { feedLines } from '../client/feed.js';
import { FrameBuffer, RENDER_DELAY_MS, lerpAngle } from '../client/interp.js';
import { buildPlaces } from '../client/places.js';
import { fitCamera, toWorld } from '../client/render/camera.js';
import { InputSender, keysVector, stickVector, type InputState } from '../client/sender.js';
import type { Frame } from '../shared/messages.js';

const frame = (t: number, x: number): Frame => ({
  t,
  r: 6,
  w: [0, 0],
  p: [[0, x, 0, 0, 0, 0]],
  i: [],
  s: [],
});

describe('интерполяция', () => {
  it('рисует с задержкой между двумя кадрами', () => {
    const buffer = new FrameBuffer();
    expect(buffer.sample(0)).toBeNull();
    buffer.push(frame(1000, 0), 0);
    buffer.push(frame(1050, 1), 50);
    buffer.push(frame(1100, 2), 100);
    const view = buffer.sample(25 + RENDER_DELAY_MS)!;
    expect(view.rams[0]!.x).toBeCloseTo(0.5);
    expect(view.rams[0]!.vx).toBeCloseTo(20);
    expect(buffer.sample(1000)!.rams[0]!.x).toBeCloseTo(2);
  });

  it('угол идёт по короткой дуге', () => {
    expect(Math.abs(lerpAngle(3.1, -3.1, 0.5))).toBeCloseTo(Math.PI, 1);
  });
});

describe('ввод', () => {
  it('движение не чаще 10/с, нажатие рывка — сразу', () => {
    const sent: InputState[] = [];
    const sender = new InputSender((s) => sent.push(s));
    for (let t = 0; t < 1000; t += 16) sender.update({ x: Math.sin(t), y: 0, charge: false }, t);
    expect(sent.length).toBeLessThanOrEqual(10);
    const before = sent.length;
    sender.update({ x: 0, y: 0, charge: true }, 1001);
    sender.update({ x: 0, y: 0, charge: false }, 1010);
    expect(sent.length).toBe(before + 2);
  });

  it('покой не шлётся', () => {
    const sent: InputState[] = [];
    const sender = new InputSender((s) => sent.push(s));
    for (let t = 0; t < 3000; t += 16) sender.update({ x: 0, y: 0, charge: false }, t);
    expect(sent).toHaveLength(0);
  });

  it('джойстик и клавиши дают вектор не длиннее 1', () => {
    expect(stickVector(2, 0, 56)).toEqual({ x: 0, y: 0 });
    expect(stickVector(200, 0, 56).x).toBeCloseTo(1);
    const v = keysVector(new Set(['KeyW', 'ArrowRight']));
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
    expect(v.y).toBeLessThan(0);
  });
});

describe('камера и итоги', () => {
  it('льдина влезает по ширине, клик переводится в метры', () => {
    const cam = fitCamera(328, 470, 8, 120);
    expect(cam.scale * 16).toBeLessThanOrEqual(328);
    expect(toWorld(cam, cam.cx + cam.scale * 2, cam.cy)).toEqual({ x: 2, y: 0 });
  });

  it('места: выживший первый, дальше по порядку падения', () => {
    const places = buildPlaces({
      order: ['A', 'B', 'C'],
      alive: ['A'],
      falls: ['B', 'C'],
      lastKnocker: new Map([['B', 'C']]),
      knocks: new Map([['C', 1]]),
    });
    expect(places.map((p) => [p.id, p.place, p.reason])).toEqual([
      ['A', 1, 'survived'],
      ['C', 2, 'self'],
      ['B', 3, 'knocked'],
    ]);
    const lines = feedLines(
      { falls: ['B', 'C'], lastKnocker: new Map([['B', 'C']]), nick: (id) => id },
      (k, p) => `${k}:${p?.a ?? ''}>${p?.b ?? ''}`,
    );
    expect(lines).toEqual(['ram.feed.knocked:C>B', 'ram.feed.self:>C']);
  });
});
