/**
 * KBC Audio Engine:
 * - Synthesizes studio suspense music, 15s clock ticks, drumroll, lock chime, and fanfare.
 * - Uses our free /api/tts endpoint (real Hindi & Indian-English MP3 speech) shaped with
 *   Web Audio detune (-250 cents) for a deep, unhurried baritone KBC host voice,
 *   with automatic fallback to browser speechSynthesis if offline.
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
    this._activeSource = null;
    this._activeAbort = null;
    this._decodedCache = new Map();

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
      return `${clean} करोड़ रुपये`;
    }
    if (num >= 100000) {
      const lakh = Math.floor(num / 100000);
      const remHazar = Math.floor((num % 100000) / 1000);
      return remHazar > 0 ? `${lakh} लाख ${remHazar} हज़ार रुपये` : `${lakh} लाख रुपये`;
    }
    if (num >= 1000) {
      return `${Math.floor(num / 1000)} हज़ार रुपये`;
    }
    if (label) {
      return String(label).replace('₹', '') + ' रुपये';
    }
    return 'अगले पड़ाव';
  }

  getVoiceList() {
    if (this.voices.length > 0) return this.voices;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }
    return this.voices;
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
      return { voice: hiVoices.find(isMaleHint) || hiVoices[0] || null, isHindi: hiVoices.length > 0 };
    }

    const enInVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en-in'));
    if (enInVoices.length > 0) {
      return { voice: enInVoices.find(isMaleHint) || enInVoices[0], isHindi: false };
    }

    const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    return { voice: enVoices.find(isMaleHint) || enVoices[0] || null, isHindi: false };
  }

  stopCurrentAudio() {
    if (this._activeAbort) {
      try {
        this._activeAbort.abort();
      } catch {
        // Ignore
      }
      this._activeAbort = null;
    }
    if (this._activeSource) {
      try {
        this._activeSource.onended = null;
        this._activeSource.stop();
      } catch {
        // Ignore
      }
      this._activeSource = null;
    }
    this._activeUtterances = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  async fetchTtsAudioBuffer(text, lang, signal) {
    const cacheKey = `${lang}|${text}`;
    const ctx = this.ensureCtx();
    if (!ctx) return null;

    if (this._decodedCache.has(cacheKey)) {
      return this._decodedCache.get(cacheKey);
    }

    const url = `/api/tts?text=${encodeURIComponent(text)}&lang=${encodeURIComponent(lang)}`;
    const resp = await fetch(url, { signal });
    if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
    const arrayBuf = await resp.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuf);
    this._decodedCache.set(cacheKey, audioBuffer);
    if (this._decodedCache.size > 40) {
      const oldest = this._decodedCache.keys().next().value;
      this._decodedCache.delete(oldest);
    }
    return audioBuffer;
  }

  /**
   * Plays an AudioBuffer through Web Audio with baritone pitch shaping (`detune` in cents).
   */
  playDecodedBuffer(audioBuffer, { detuneCents = -240, playbackRate = 0.95 } = {}, seqId) {
    return new Promise((resolve) => {
      if (seqId !== this.sequenceId || this.muted || !this.voiceEnabled) {
        resolve();
        return;
      }
      const ctx = this.ensureCtx();
      if (!ctx || !audioBuffer) {
        resolve();
        return;
      }

      try {
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = playbackRate;
        if (typeof source.detune !== 'undefined') {
          source.detune.value = detuneCents;
        }

        const gain = ctx.createGain();
        gain.gain.value = 1.18;
        source.connect(gain);
        gain.connect(ctx.destination);

        this._activeSource = source;
        source.onended = () => {
          if (this._activeSource === source) this._activeSource = null;
          resolve();
        };
        source.start(0);
      } catch {
        resolve();
      }
    });
  }

  playBrowserSpeechFallback(item, seqId) {
    return new Promise((resolve) => {
      if (
        seqId !== this.sequenceId ||
        this.muted ||
        !this.voiceEnabled ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        resolve();
        return;
      }

      const targetLang = item.lang || 'en-IN';
      const { voice, isHindi } = this.pickHeavyVoice(targetLang);
      if (this.getVoiceList().length === 0 && !voice) {
        setTimeout(resolve, 400);
        return;
      }

      const spokenText =
        targetLang.toLowerCase().startsWith('hi') && !isHindi && item.hinglishText
          ? item.hinglishText
          : item.text;

      if (!spokenText) {
        resolve();
        return;
      }

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(guardTid);
        resolve();
      };
      const guardTid = setTimeout(done, 7500);

      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(spokenText);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = isHindi ? 'hi-IN' : 'en-IN';
        }
        utter.rate = item.rate ?? 0.85;
        utter.pitch = item.pitch ?? 0.65;
        utter.volume = 1.0;
        this._activeUtterances.push(utter);
        utter.onend = done;
        utter.onerror = done;
        window.speechSynthesis.speak(utter);
      } catch {
        done();
      }
    });
  }

  async speak(text, { lang = 'hi-IN', detuneCents = -240, playbackRate = 0.95, hinglishText } = {}) {
    if (this.muted || !this.voiceEnabled || !text) return;
    const mySeqId = ++this.sequenceId;
    this.stopCurrentAudio();

    const controller = new AbortController();
    this._activeAbort = controller;

    try {
      const buf = await this.fetchTtsAudioBuffer(text, lang, controller.signal);
      if (mySeqId !== this.sequenceId) return;
      await this.playDecodedBuffer(buf, { detuneCents, playbackRate }, mySeqId);
    } catch {
      if (mySeqId !== this.sequenceId) return;
      await this.playBrowserSpeechFallback({ text, hinglishText, lang }, mySeqId);
    }
  }

  /**
   * Speaks utterances sequentially using real /api/tts MP3 audio (falling back to
   * browser speechSynthesis if offline), then pauses `pauseAfterMs` before calling `onDone`.
   */
  async speakSequence(
    items,
    onDone,
    { pauseAfterMs = 2000, mutedWaitMs = 1500, safetyMs = 26000 } = {}
  ) {
    const mySeqId = ++this.sequenceId;
    this.stopCurrentAudio();

    if (this.muted || !this.voiceEnabled || !items || items.length === 0) {
      setTimeout(() => {
        if (mySeqId === this.sequenceId && typeof onDone === 'function') onDone();
      }, mutedWaitMs);
      return;
    }

    let finished = false;
    let pauseTid = null;

    const completeNow = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safetyTid);
      clearTimeout(pauseTid);
      if (mySeqId === this.sequenceId && typeof onDone === 'function') {
        onDone();
      }
    };

    const safetyTid = setTimeout(completeNow, safetyMs);
    const controller = new AbortController();
    this._activeAbort = controller;

    // Pre-fetch all clips in parallel so English -> Hindi transitions smoothly with zero lag
    const prefetchPromises = items.map((item) =>
      this.fetchTtsAudioBuffer(item.text, item.lang || 'hi-IN', controller.signal).catch(() => null)
    );

    for (let i = 0; i < items.length; i++) {
      if (finished || mySeqId !== this.sequenceId) return;
      const item = items[i];
      const decodedBuf = await prefetchPromises[i];
      if (finished || mySeqId !== this.sequenceId) return;

      if (decodedBuf) {
        await this.playDecodedBuffer(
          decodedBuf,
          {
            detuneCents: item.detuneCents ?? -240,
            playbackRate: item.playbackRate ?? 0.95,
          },
          mySeqId
        );
      } else {
        await this.playBrowserSpeechFallback(item, mySeqId);
      }

      if (i < items.length - 1 && !finished && mySeqId === this.sequenceId) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }

    if (!finished && mySeqId === this.sequenceId) {
      pauseTid = setTimeout(completeNow, pauseAfterMs);
    }
  }

  stopVoice() {
    this.sequenceId += 1;
    this.stopCurrentAudio();
  }
}

window.soundFX = new SoundFX();
