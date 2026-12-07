/**
 * Synthesizes kid-friendly arcade sound effects via Web Audio API
 * so zero external audio files are needed.
 */
class SoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.12, type = 'sine', delay = 0, gainVal = 0.16) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCorrect() {
    this.tone(523.25, 0.12, 'triangle', 0, 0.18);
    this.tone(659.25, 0.12, 'triangle', 0.09, 0.18);
    this.tone(783.99, 0.24, 'triangle', 0.18, 0.2);
  }

  playWrong() {
    this.tone(240, 0.16, 'sawtooth', 0, 0.12);
    this.tone(175, 0.24, 'sawtooth', 0.12, 0.12);
  }

  playTick() {
    this.tone(880, 0.05, 'sine', 0, 0.06);
  }

  playPop() {
    this.tone(600, 0.07, 'sine', 0, 0.1);
  }

  playFanfare() {
    this.tone(523.25, 0.14, 'triangle', 0, 0.18);
    this.tone(659.25, 0.14, 'triangle', 0.12, 0.18);
    this.tone(783.99, 0.14, 'triangle', 0.24, 0.18);
    this.tone(1046.5, 0.4, 'triangle', 0.36, 0.22);
  }
}

window.soundFX = new SoundFX();
