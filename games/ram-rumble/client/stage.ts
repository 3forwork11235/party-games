/** Canvas во всю доступную площадь: dpr ≤ 2, ResizeObserver. */
export interface Stage {
  el: HTMLElement;
  g: CanvasRenderingContext2D | null;
  size(): { w: number; h: number };
  destroy(): void;
}

export function createStage(): Stage {
  const el = document.createElement('div');
  el.className = 'ram-stage p-no-context';
  const canvas = document.createElement('canvas');
  canvas.className = 'ram-canvas';
  el.append(canvas);
  const g = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  const resize = (): void => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = el.clientWidth;
    h = el.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  return {
    el,
    g,
    size: () => ({ w, h }),
    destroy() {
      observer.disconnect();
      el.remove();
    },
  };
}
