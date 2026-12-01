// Lightweight Web Audio API sound synthesizer for UI micro-interactions

class SoundManager {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.4;

  configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = 0.14 * this.volume;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone(540, 0.055, 'sine');
  }

  success() {
    this.playTone(523.25, 0.12, 'triangle', 0);
    this.playTone(659.25, 0.12, 'triangle', 0.07);
    this.playTone(783.99, 0.2, 'triangle', 0.14);
  }

  correct() {
    this.playTone(587.33, 0.1, 'sine', 0);
    this.playTone(880, 0.18, 'sine', 0.08);
  }

  wrong() {
    this.playTone(260, 0.15, 'sawtooth', 0);
    this.playTone(210, 0.2, 'sawtooth', 0.1);
  }

  flip() {
    this.playTone(420, 0.07, 'sine');
  }

  achievement() {
    this.playTone(523.25, 0.11, 'triangle', 0);
    this.playTone(659.25, 0.11, 'triangle', 0.09);
    this.playTone(783.99, 0.11, 'triangle', 0.18);
    this.playTone(1046.5, 0.3, 'triangle', 0.27);
  }
}

export const soundFX = new SoundManager();
