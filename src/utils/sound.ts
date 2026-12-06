const SOUND_KEY = 'cgp_sound_enabled';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  constructor() {
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      if (saved !== null) {
        this.enabled = saved === 'true';
      }
    } catch {
      this.enabled = true;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      localStorage.setItem(SOUND_KEY, String(next));
    } catch {
      // Ignore storage access failures
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal: number, delay = 0, slideTo?: number): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSteer(): void {
    this.tone(240, 0.06, 'triangle', 0.06, 0, 320);
  }

  playOvertake(): void {
    this.tone(523.25, 0.09, 'sine', 0.08, 0);
    this.tone(659.25, 0.12, 'sine', 0.08, 0.06);
  }

  playQuizAppear(): void {
    this.tone(440, 0.08, 'sine', 0.07, 0);
    this.tone(587.33, 0.1, 'sine', 0.07, 0.08);
  }

  playNitroBoost(): void {
    this.tone(330, 0.22, 'sawtooth', 0.06, 0, 740);
    this.tone(659.25, 0.18, 'triangle', 0.07, 0.08, 987.77);
  }

  playPenalty(): void {
    this.tone(260, 0.14, 'sawtooth', 0.07, 0, 140);
  }

  playBump(): void {
    this.tone(120, 0.14, 'square', 0.08, 0, 65);
  }

  playFinish(won: boolean): void {
    if (won) {
      this.tone(523.25, 0.12, 'triangle', 0.09, 0);
      this.tone(659.25, 0.12, 'triangle', 0.09, 0.1);
      this.tone(783.99, 0.15, 'triangle', 0.09, 0.2);
      this.tone(1046.5, 0.3, 'triangle', 0.1, 0.32);
    } else {
      this.tone(392, 0.15, 'triangle', 0.08, 0);
      this.tone(349.23, 0.18, 'triangle', 0.08, 0.14);
      this.tone(293.66, 0.28, 'triangle', 0.08, 0.28);
    }
  }
}

export const soundEngine = new SoundEngine();
