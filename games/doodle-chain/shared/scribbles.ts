/** Процедурные каракули ботов и заглушек. Фигуры описаны в квадрате 100×100. */
import { BOARD, chunkLine, type Stroke } from './drawing.js';

type Line = number[];

const circle = (x: number, y: number, rx: number, ry = rx, from = 0, to = 1): Line => {
  const out: Line = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const a = (from + ((to - from) * i) / steps) * Math.PI * 2;
    out.push(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
  }
  return out;
};
const box = (x: number, y: number, w: number, h: number): Line => [
  x,
  y,
  x + w,
  y,
  x + w,
  y + h,
  x,
  y + h,
  x,
  y,
];
const rays = (x: number, y: number, r1: number, r2: number, n: number): Line[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a) * r2, y + Math.sin(a) * r2];
  });
const eyes = (y: number, dx: number): Line[] => [circle(50 - dx, y, 3), circle(50 + dx, y, 3)];
const smile = (y: number, r: number): Line => circle(50, y, r, r * 0.6, 0.07, 0.43);

export const SHAPES: Record<string, () => Line[]> = {
  cat: () => [
    circle(50, 55, 30, 26),
    [25, 42, 24, 14, 42, 31],
    [58, 31, 76, 14, 75, 42],
    ...eyes(50, 12),
    [46, 61, 50, 65, 54, 61, 46, 61],
    [20, 58, 40, 64],
    [20, 72, 40, 68],
    [80, 58, 60, 64],
    [80, 72, 60, 68],
  ],
  house: () => [
    box(22, 45, 56, 45),
    [16, 47, 50, 14, 84, 47],
    box(42, 66, 16, 24),
    box(28, 54, 12, 12),
    [66, 30, 66, 18, 74, 18, 74, 38],
  ],
  sun: () => [circle(50, 50, 20), ...rays(50, 50, 26, 44, 10), ...eyes(44, 7), smile(52, 10)],
  fish: () => [
    circle(44, 50, 30, 18),
    [72, 50, 92, 32, 92, 68, 72, 50],
    circle(28, 45, 3),
    [44, 34, 54, 20, 62, 36],
    circle(8, 30, 3),
    circle(12, 18, 5),
  ],
  ghost: () => [
    [
      22,
      90,
      22,
      45,
      ...circle(50, 45, 28, 28, 0.5, 1),
      78,
      90,
      68,
      80,
      59,
      90,
      50,
      80,
      41,
      90,
      32,
      80,
      22,
      90,
    ],
    ...eyes(42, 11),
    circle(50, 60, 6, 9),
  ],
  rocket: () => [
    [38, 72, 38, 36, 50, 10, 62, 36, 62, 72, 38, 72],
    circle(50, 42, 7),
    [38, 58, 22, 78, 38, 72],
    [62, 58, 78, 78, 62, 72],
    [42, 74, 46, 92, 50, 80, 55, 94, 58, 74],
  ],
  mushroom: () => [
    [16, 52, ...circle(50, 52, 34, 34, 0.5, 1), 16, 52],
    [38, 52, 36, 86, 64, 86, 62, 52],
    circle(36, 38, 6),
    circle(58, 30, 5),
    circle(68, 45, 4),
  ],
  car: () => [
    [10, 70, 12, 52, 30, 50, 40, 34, 68, 34, 78, 50, 90, 54, 90, 70, 10, 70],
    circle(28, 72, 10),
    circle(72, 72, 10),
    [44, 40, 42, 50, 54, 50, 54, 40, 44, 40],
    [59, 40, 59, 50, 70, 50, 64, 40, 59, 40],
  ],
  tree: () => [
    [44, 92, 46, 58],
    [56, 92, 54, 58],
    circle(50, 36, 24, 22),
    circle(34, 46, 14),
    circle(66, 46, 14),
    [20, 92, 80, 92],
  ],
  face: () => [
    circle(50, 50, 36),
    ...eyes(40, 13),
    smile(58, 18),
    [50, 44, 45, 56, 52, 56],
    [34, 18, 38, 6, 46, 15, 52, 3, 58, 15, 68, 8, 66, 19],
  ],
  flower: () => [
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return circle(50 + Math.cos(a) * 17, 32 + Math.sin(a) * 17, 10);
    }),
    circle(50, 32, 8),
    [50, 58, 52, 94],
    [52, 78, 68, 66, 62, 80, 52, 80],
  ],
  snowman: () => [
    circle(50, 74, 22),
    circle(50, 40, 15),
    circle(50, 17, 10),
    [36, 40, 14, 26],
    [64, 40, 86, 30],
    ...eyes(14, 4),
    [50, 18, 62, 21, 50, 22],
    circle(50, 66, 2),
    circle(50, 78, 2),
  ],
  crown: () => [
    [16, 76, 12, 30, 32, 52, 50, 20, 68, 52, 88, 30, 84, 76, 16, 76],
    [18, 66, 82, 66],
    circle(12, 24, 5),
    circle(50, 14, 5),
    circle(88, 24, 5),
  ],
  robot: () => [
    box(30, 14, 40, 30),
    box(24, 48, 52, 34),
    [50, 14, 50, 4],
    circle(50, 4, 3),
    box(36, 22, 8, 8),
    box(56, 22, 8, 8),
    [38, 37, 44, 34, 50, 37, 56, 34, 62, 37],
    [24, 54, 10, 72],
    [76, 54, 90, 40],
    [36, 82, 36, 96],
    [64, 82, 64, 96],
  ],
};

/** Цвета без белого (ластика). */
const INK = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const pick = <T>(list: readonly T[], rnd: () => number): T =>
  list[Math.min(list.length - 1, Math.floor(rnd() * list.length))] as T;

const clamp = (v: number): number => Math.max(0, Math.min(BOARD, Math.round(v)));

/** Одна фигура в квадрате (left, top, size) с дрожанием и двумя случайными цветами. */
function place(name: string, left: number, top: number, size: number, rnd: () => number): Stroke[] {
  const main = pick(INK, rnd);
  const alt = pick(INK, rnd);
  const k = size / 100;
  return (SHAPES[name]?.() ?? []).flatMap((line, i) => {
    const p: number[] = [];
    for (let j = 0; j < line.length; j += 2) {
      p.push(
        clamp(left + (line[j] as number) * k + (rnd() - 0.5) * 16),
        clamp(top + (line[j + 1] as number) * k + (rnd() - 0.5) * 16),
      );
    }
    return chunkLine(i < 2 ? main : alt, 1, p);
  });
}

/** Случайный рисунок из 1–2 фигур. */
export function makeScribble(rnd: () => number): Stroke[] {
  const names = Object.keys(SHAPES);
  const first = pick(names, rnd);
  if (rnd() < 0.55) {
    const size = 620 + rnd() * 250;
    const slack = BOARD - size;
    return place(first, rnd() * slack, rnd() * slack, size, rnd);
  }
  const second = pick(
    names.filter((n) => n !== first),
    rnd,
  );
  const size = 440 + rnd() * 50;
  const slack = BOARD - size;
  return [
    ...place(first, rnd() * 20, rnd() * slack, size, rnd),
    ...place(second, BOARD - size - rnd() * 20, rnd() * slack, size, rnd),
  ];
}
