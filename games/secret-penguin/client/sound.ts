/** Короткие синтезированные звуки. Один AudioContext на всё приложение, после первого жеста. */
let ctx: AudioContext | null = null;
let armed = false;

function unlock(): void {
  const Ctor: typeof AudioContext | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  try {
    ctx ??= new Ctor();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** Повесить разблокировку звука на жесты (повторные вызовы безопасны). */
export function armSound(): void {
  if (armed) return;
  armed = true;
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

function note(f0: number, f1: number, at: number, dur: number, type: OscillatorType, vol = 0.18) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Мелодия «замри» — около 3 секунд. */
export function playMusic(): void {
  const tune = [523, 659, 784, 659, 880, 784, 659, 523, 587, 698, 880, 1047];
  tune.forEach((f, i) => {
    note(f, f, i * 0.23, 0.2, 'triangle', 0.2);
    if (i % 2 === 0) note(f / 4, f / 4, i * 0.23, 0.3, 'sine', 0.22);
  });
}

export function playMiss(): void {
  note(220, 90, 0.35, 0.18, 'sine', 0.35);
}

export function playCatch(): void {
  note(220, 90, 0.35, 0.18, 'sine', 0.35);
  [660, 880, 1320].forEach((f, i) => note(f, f, 0.45 + i * 0.09, 0.14, 'square', 0.1));
}

export function playFish(): void {
  note(500, 1100, 0, 0.14, 'sine', 0.14);
}
