/**
 * KBC-inspired Web Audio sound engine + Deep Baritone Host Voice (Hindi + English).
 * Supports sequential Hindi + English question narration with completion callback
 * so the 15-second clock begins only AFTER the host finishes reading.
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
    this.sequenceId = 0;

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
    masterGain.gain.exponentialRampToValueAtTime(0.065, ctx.currentTime + 0.45);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(440, ctx.currentTime);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(73.42, ctx.currentTime);
    osc2.frequency.setValueAtTime(110.0, ctx.currentTime);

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
        // Ignore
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

  pickHeavyVoice(lang = 'hi-IN') {
    const voices =
      this.voices.length > 0
        ? this.voices
        : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices() || []
        : [];

    const lower = lang.toLowerCase();
    const isMaleHint = (v) =>
      /madhur|hemant|prabhat|ravi|male|daniel|david|george|mark|google हिन्दी/i.test(v.name || '');

    if (lower.startsWith('hi')) {
      const hiVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('hi'));
      const maleHi = hiVoices.find(isMaleHint);
      if (maleHi) return maleHi;
      if (hiVoices[0]) return hiVoices[0];
    }

    const enInVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en-in'));
    const maleEnIn = enInVoices.find(isMaleHint);
    if (maleEnIn) return maleEnIn;
    if (enInVoices[0]) return enInVoices[0];

    const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    return enVoices.find(isMaleHint) || enVoices[0] || null;
  }

  /**
   * Speaks a single utterance in a deep, measured baritone voice.
   */
  speak(text, { lang = 'hi-IN', rate = 0.87, pitch = 0.68, queue = false } = {}) {
    if (this.muted || !this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    try {
      if (!queue) {
        this.sequenceId += 1;
        window.speechSynthesis.cancel();
      }
      const utter = new SpeechSynthesisUtterance(text);
      const voice = this.pickHeavyVoice(lang);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = lang;
      }
      utter.rate = rate;
      utter.pitch = pitch;
      utter.volume = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech errors
    }
  }

  /**
   * Speaks a sequence of utterances (e.g. Hindi then English question) at a calm,
   * unhurried pace, and calls onDone() once the last utterance finishes.
   */
  speakSequence(items, onDone) {
    const mySeqId = ++this.sequenceId;

    if (
      this.muted ||
      !this.voiceEnabled ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      !items ||
      items.length === 0
    ) {
      setTimeout(() => {
        if (mySeqId === this.sequenceId && typeof onDone === 'function') onDone();
      }, 2200);
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }

    let idx = 0;
    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safetyTid);
      if (mySeqId === this.sequenceId && typeof onDone === 'function') {
        onDone();
      }
    };

    // Safety timeout in case browser speech engine stalls
    const safetyTid = setTimeout(finishOnce, 14500);

    const speakNext = () => {
      if (mySeqId !== this.sequenceId) return;
      if (idx >= items.length) {
        finishOnce();
        return;
      }
      const item = items[idx++];
      if (!item || !item.text) {
        speakNext();
        return;
      }

      try {
        const utter = new SpeechSynthesisUtterance(item.text);
        const voice = this.pickHeavyVoice(item.lang || 'hi-IN');
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = item.lang || 'hi-IN';
        }
        utter.rate = item.rate ?? 0.86;
        utter.pitch = item.pitch ?? 0.68;
        utter.volume = 0.98;
        utter.onend = () => speakNext();
        utter.onerror = () => speakNext();
        window.speechSynthesis.speak(utter);
      } catch {
        speakNext();
      }
    };

    speakNext();
  }

  stopVoice() {
    this.sequenceId += 1;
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
