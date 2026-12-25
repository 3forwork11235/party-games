/** Метры льдины → пиксели CSS. Камера держит всю льдину и приближается по мере таяния. */
export interface Camera {
  cx: number;
  cy: number;
  scale: number;
}

const MARGIN = 1.1;
const MIN_VIEW = 4;

export const viewRadius = (iceR: number): number => Math.max(MIN_VIEW, iceR + MARGIN);

/** reserve — высота под кнопками внизу, чтобы льдина не пряталась под пальцем. */
export function fitCamera(w: number, height: number, viewR: number, reserve: number): Camera {
  const free = Math.max(height - reserve, Math.min(w, height));
  const scale = Math.min(w, free) / (2 * viewR);
  return { cx: w / 2, cy: free / 2, scale };
}

export const toWorld = (cam: Camera, px: number, py: number): { x: number; y: number } => ({
  x: (px - cam.cx) / cam.scale,
  y: (py - cam.cy) / cam.scale,
});
