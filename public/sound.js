/**
 * KBC-inspired Web Audio sound engine + Deep Baritone Host Voice (English + Hindi).
 * Avoids Chrome's cancel()+speak() stall bug by deferring speak() after cancel(),
 * polling speechSynthesis.speaking as an onend backup, and auto-falling back to
 * Hinglish when no hi-IN OS voice pack is installed.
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
    this._activeUtterances = [];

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

  prizeToSpeech(amount, label) {
    const num = Number(amount) || 0;
    if (num >= 10000000) {
      const cr = num / 10000000;
      const clean = Number.isInteger(cr) ? String(cr) : cr.toFixed(1).replace(/\.0$/, '');
      return `${clean} crore rupaye`;
    }
    if (num >= 100000) {
      const lakh = Math.floor(num / 100000);
      const remHazar = Math.floor((num % 100000) / 1000);
      return remHazar > 0 ? `${lakh} lakh ${remHazar} hazar rupaye` : `${lakh} lakh rupaye`;
    }
    if (num >= 1000) {
      return `${Math.floor(num / 1000)} hazar rupaye`;
    }
    if (label) {
      return String(label).replace('₹', '') + ' rupaye';
    }
    return 'agle padav';
  }

  getVoiceList() {
    if (this.voices.length > 0) return this.voices;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }
    return this.voices;
  }

  hasHindiVoice() {
    return this.getVoiceList().some((v) => v.lang && v.lang.toLowerCase().startsWith('hi'));
  }

  pickHeavyVoice(lang = 'hi-IN') {
    const voices = this.getVoiceList();
    const lower = lang.toLowerCase();
    const isMaleHint = (v) =>
      /madhur|hemant|prabhat|ravi|male|daniel|david|george|mark|richard|google हिन्दी/i.test(
        v.name || ''
      );

    if (lower.startsWith('hi')) {
      const hiVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('hi'));
      const maleHi = hiVoices.find(isMaleHint);
      if (maleHi) return { voice: maleHi, isHindi: true };
      if (hiVoices[0]) return { voice: hiVoices[0], isHindi: true };
    }

    const enInVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en-in'));
    const maleEnIn = enInVoices.find(isMaleHint);
    if (maleEnIn) return { voice: maleEnIn, isHindi: false };
    if (enInVoices[0]) return { voice: enInVoices[0], isHindi: false };

    const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    return { voice: enVoices.find(isMaleHint) || enVoices[0] || null, isHindi: false };
  }

  speak(text, { lang = 'hi-IN', rate = 0.84, pitch = 0.65, queue = false } = {}) {
    if (this.muted || !this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const mySeqId = queue ? this.sequenceId : ++this.sequenceId;
    if (!queue) {
      this._activeUtterances = [];
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    setTimeout(() => {
      if (mySeqId !== this.sequenceId || this.muted || !this.voiceEnabled) return;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(text);
        const { voice } = this.pickHeavyVoice(lang);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = lang;
        }
        utter.rate = rate;
        utter.pitch = pitch;
        utter.volume = 1.0;

        this._activeUtterances.push(utter);
        utter.onend = () => {
          this._activeUtterances = this._activeUtterances.filter((u) => u !== utter);
        };
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore
      }
    }, queue ? 0 : 70);
  }

  /**
   * Speaks utterances sequentially at a calm pace, then pauses `pauseAfterMs` before calling `onDone`.
   * Handles browsers with zero TTS voices (like headless Chromium) gracefully without hanging.
   */
  speakSequence(
    items,
    onDone,
    { pauseAfterMs = 2000, mutedWaitMs = 1500, safetyMs = 20000 } = {}
  ) {
    const mySeqId = ++this.sequenceId;

    const voices = this.getVoiceList();
    const canSpeak =
      !this.muted &&
      this.voiceEnabled &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function';

    if (!canSpeak || !items || items.length === 0) {
      setTimeout(() => {
        if (mySeqId === this.sequenceId && typeof onDone === 'function') onDone();
      }, mutedWaitMs);
      return;
    }

    try {
      this._activeUtterances = [];
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }

    let idx = 0;
    let finished = false;
    let pauseTid = null;
    let utterGuardTid = null;
    let utterPollTid = null;

    const completeNow = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safetyTid);
      clearTimeout(pauseTid);
      clearTimeout(utterGuardTid);
      clearInterval(utterPollTid);
      if (mySeqId === this.sequenceId && typeof onDone === 'function') {
        onDone();
      }
    };

    const schedulePauseAndDone = () => {
      if (finished || mySeqId !== this.sequenceId) return;
      pauseTid = setTimeout(completeNow, pauseAfterMs);
    };

    const safetyTid = setTimeout(completeNow, safetyMs);

    const speakNext = () => {
      clearTimeout(utterGuardTid);
      clearInterval(utterPollTid);
      if (finished || mySeqId !== this.sequenceId) return;

      if (idx >= items.length) {
        schedulePauseAndDone();
        return;
      }

      const item = items[idx++];
      if (!item) {
        speakNext();
        return;
      }

      const targetLang = item.lang || 'en-IN';
      const { voice, isHindi } = this.pickHeavyVoice(targetLang);

      // If no OS voice exists at all (e.g. headless browser), wait briefly and advance
      if (voices.length === 0 && !voice) {
        setTimeout(() => speakNext(), 400);
        return;
      }

      const spokenText =
        targetLang.toLowerCase().startsWith('hi') && !isHindi && item.hinglishText
          ? item.hinglishText
          : item.text;

      if (!spokenText) {
        speakNext();
        return;
      }

      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(spokenText);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = isHindi ? 'hi-IN' : 'en-IN';
        }
        utter.rate = item.rate ?? 0.84;
        utter.pitch = item.pitch ?? 0.65;
        utter.volume = 1.0;

        let settled = false;
        const advance = () => {
          if (settled) return;
          settled = true;
          clearTimeout(utterGuardTid);
          clearInterval(utterPollTid);
          this._activeUtterances = this._activeUtterances.filter((u) => u !== utter);
          setTimeout(speakNext, 350);
        };

        this._activeUtterances.push(utter);
        utter.onend = advance;
        utter.onerror = advance;

        // Per-utterance watchdog + Chrome poll fallback if onend fails to fire
        const wordCount = spokenText.split(/\s+/).length;
        const estMs = Math.max(3500, Math.min(10000, wordCount * 550));
        utterGuardTid = setTimeout(advance, estMs);

        let startedSpeaking = false;
        const spokenAt = Date.now();
        utterPollTid = setInterval(() => {
          if (window.speechSynthesis.speaking) {
            startedSpeaking = true;
          } else if (startedSpeaking || Date.now() - spokenAt > 1800) {
            if (!window.speechSynthesis.pending) {
              advance();
            }
          }
        }, 250);

        window.speechSynthesis.speak(utter);
      } catch {
        speakNext();
      }
    };

    // Defer 80ms after cancel() so Chrome/Edge never silently drops the utterance
    setTimeout(() => {
      if (mySeqId === this.sequenceId && !finished) {
        speakNext();
      }
    }, 80);
  }

  stopVoice() {
    this.sequenceId += 1;
    this._activeUtterances = [];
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
