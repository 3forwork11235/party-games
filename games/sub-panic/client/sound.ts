/** Звук на Web Audio без файлов. AudioContext создаётся лениво после первого жеста. */
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private readonly arm = (): void => {
    void this.ensure()?.resume();
  };

  constructor() {
    window.addEventListener('pointerdown', this.arm);
    window.addEventListener('keydown', this.arm);
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window.AudioContext !== 'function') return null;
    try {
      this.ctx = new window.AudioContext();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private tone(f0: number, f1: number, at: number, dur: number, type: OscillatorType): void {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.muted) return;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** Дзынь: выполнено. */
  ding(): void {
    this.tone(880, 880, 0, 0.18, 'sine');
    this.tone(1320, 1320, 0.08, 0.3, 'sine');
  }

  /** Гудок: ошибка. */
  honk(): void {
    this.tone(150, 110, 0, 0.3, 'sawtooth');
  }

  /** Сирена: событие. */
  siren(): void {
    for (let i = 0; i < 3; i++) {
      this.tone(500, 900, i * 0.4, 0.2, 'square');
      this.tone(900, 500, i * 0.4 + 0.2, 0.2, 'square');
    }
  }

  destroy(): void {
    window.removeEventListener('pointerdown', this.arm);
    window.removeEventListener('keydown', this.arm);
    void this.ctx?.close();
    this.ctx = null;
  }
}
