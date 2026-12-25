/** Синтезированные звуки (Web Audio). Контекст создаётся лениво после первого жеста. */
export class Sound {
  private ctx: AudioContext | null = null;
  muted = false;

  constructor() {
    if (typeof window === 'undefined') return;
    const arm = (): void => {
      void this.ensure()?.resume();
    };
    window.addEventListener('pointerdown', arm, { capture: true });
    window.addEventListener('keydown', arm, { capture: true });
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    delay = 0,
  ): void {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.muted) return;
    const at = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(c.destination);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  creak(): void {
    this.tone(90, 260, 0.45, 0.08, 'sawtooth');
    this.tone(240, 130, 0.5, 0.06, 'sawtooth', 0.45);
  }

  ding(): void {
    this.tone(880, 880, 0.18, 0.18, 'sine');
    this.tone(1320, 1320, 0.3, 0.14, 'sine', 0.09);
  }

  oops(): void {
    this.tone(520, 300, 0.18, 0.2, 'triangle');
    this.tone(330, 160, 0.3, 0.2, 'triangle', 0.18);
  }

  granny(): void {
    for (let i = 0; i < 4; i++) {
      this.tone(740, 520, 0.16, 0.2, 'square', i * 0.2);
    }
    this.tone(110, 50, 0.7, 0.3, 'sawtooth', 0.8);
  }

  swipe(): void {
    this.tone(300, 1400, 0.18, 0.16, 'triangle');
  }

  door(): void {
    this.tone(180, 70, 0.14, 0.25, 'sine');
  }

  tap(): void {
    this.tone(600, 400, 0.06, 0.12, 'triangle');
  }

  heartbeat(): void {
    this.tone(75, 45, 0.14, 0.4, 'sine');
    this.tone(68, 40, 0.16, 0.3, 'sine', 0.2);
  }
}

/** Один на всё приложение: экран раунда пересоздаётся каждую ночь. */
export const sound = new Sound();
