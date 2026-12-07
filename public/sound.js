/**
 * KBC-inspired Web Audio sound engine + Bilingual Host Voice (Hindi + English).
 * Includes orchestral suspense drone, 15s studio clock tick-tock, lock-in chime,
 * Computer Mahashay drumroll, correct/wrong fanfares, and SpeechSynthesis host.
 */
class SoundFX {
  constructor() {
    this.muted = false;
    this.voiceEnabled = true;
    this.ctx = null;
    this.musicNodes = null;
    this.musicStepTimer = null;
    this.musicStep = 0;
    this.voices = [];

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refreshVoices = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
      };
      refreshVoices();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      }
    }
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

  tone(freq, duration = 0.14, type = 'sine', delay = 0, gainVal = 0.14, filterHz = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    if (filterHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  startSuspenseMusic() {
    this.stopSuspenseMusic();
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.45);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(440, ctx.currentTime);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(73.42, ctx.currentTime); // D2
    osc2.frequency.setValueAtTime(110.0, ctx.currentTime); // A2

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    this.musicNodes = { osc1, osc2, masterGain };

    const motif = [293.66, 349.23, 440.0, 415.3, 349.23, 329.63, 293.66, 220.0];
    this.musicStep = 0;
    this.musicStepTimer = setInterval(() => {
      if (this.muted) return;
      const note = motif[this.musicStep % motif.length];
      this.tone(note, 0.34, 'triangle', 0, 0.048, 950);
      this.musicStep += 1;
    }, 450);
  }

  stopSuspenseMusic() {
    if (this.musicStepTimer) {
      clearInterval(this.musicStepTimer);
      this.musicStepTimer = null;
    }
    if (this.musicNodes && this.ctx) {
      const { osc1, osc2, masterGain } = this.musicNodes;
      try {
        masterGain.gain.setValueAtTime(masterGain.gain.value || 0.02, this.ctx.currentTime);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
        osc1.stop(this.ctx.currentTime + 0.15);
        osc2.stop(this.ctx.currentTime + 0.15);
      } catch {
        // Ignore already stopped oscillators
      }
      this.musicNodes = null;
    }
  }

  playQuestionIntro() {
    this.tone(293.66, 0.2, 'sawtooth', 0, 0.1, 1200);
    this.tone(349.23, 0.2, 'sawtooth', 0.13, 0.1, 1400);
    this.tone(440.0, 0.26, 'sawtooth', 0.26, 0.12, 1600);
    this.tone(587.33, 0.45, 'triangle', 0.4, 0.16, 2200);
  }

  playClockTick(secondsLeft) {
    if (secondsLeft <= 5) {
      // Intense final-5-seconds double heartbeat + sharp tick
      this.tone(92, 0.09, 'sine', 0, 0.16);
      this.tone(1280, 0.055, 'triangle', 0.01, 0.09);
      this.tone(1420, 0.05, 'triangle', 0.25, 0.06);
    } else {
      this.tone(secondsLeft % 2 === 0 ? 840 : 690, 0.05, 'sine', 0, 0.06);
      this.tone(78, 0.08, 'sine', 0, 0.075);
    }
  }

  playLock() {
    this.tone(587.33, 0.11, 'triangle', 0, 0.16);
    this.tone(880.0, 0.24, 'triangle', 0.09, 0.19);
  }

  playDrumroll() {
    this.stopSuspenseMusic();
    for (let i = 0; i < 8; i++) {
      this.tone(110 + i * 12, 0.09, 'triangle', i * 0.14, 0.11, 700);
    }
  }

  playCorrect() {
    this.stopSuspenseMusic();
    this.tone(523.25, 0.16, 'triangle', 0, 0.18);
    this.tone(659.25, 0.16, 'triangle', 0.11, 0.18);
    this.tone(783.99, 0.18, 'triangle', 0.22, 0.2);
    this.tone(1046.5, 0.48, 'triangle', 0.34, 0.22);
  }

  playWrong() {
    this.stopSuspenseMusic();
    this.tone(246.94, 0.22, 'sawtooth', 0, 0.11, 900);
    this.tone(207.65, 0.24, 'sawtooth', 0.18, 0.11, 800);
    this.tone(164.81, 0.45, 'sawtooth', 0.36, 0.12, 700);
  }

  playPop() {
    this.tone(620, 0.07, 'sine', 0, 0.09);
  }

  playFanfare() {
    this.stopSuspenseMusic();
    this.tone(523.25, 0.15, 'triangle', 0, 0.18);
    this.tone(659.25, 0.15, 'triangle', 0.12, 0.18);
    this.tone(783.99, 0.15, 'triangle', 0.24, 0.18);
    this.tone(1046.5, 0.25, 'triangle', 0.36, 0.2);
    this.tone(1318.5, 0.52, 'triangle', 0.52, 0.22);
  }

  hasHindiVoice() {
    const list =
      this.voices.length > 0
        ? this.voices
        : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices() || []
        : [];
    return list.some((v) => v.lang && v.lang.toLowerCase().startsWith('hi'));
  }

  speak(text, { lang = 'hi-IN', queue = false } = {}) {
    if (this.muted || !this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      if (!queue) window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices =
        this.voices.length > 0 ? this.voices : window.speechSynthesis.getVoices() || [];

      let preferred = null;
      if (lang.toLowerCase().startsWith('hi')) {
        preferred =
          voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('hi')) ||
          voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en-in')) ||
          voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
      } else {
        preferred =
          voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en-in')) ||
          voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
      }

      if (preferred) {
        utter.voice = preferred;
        utter.lang = preferred.lang;
      } else {
        utter.lang = lang;
      }
      utter.rate = 0.96;
      utter.pitch = 0.92;
      utter.volume = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech errors if browser blocks autoplay
    }
  }

  stopVoice() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }
}

window.soundFX = new SoundFX();
