/**
 * KBC Audio Engine:
 * - Synthesizes studio suspense music, 15s clock ticks, drumroll, lock chime, and fanfare.
 * - Uses our free /api/tts endpoint (real Hindi & Indian-English MP3 speech) processed
 *   with WSOLA (waveform-similarity overlap-add) + warm baritone EQ + DynamicsCompressor
 *   so the voice is LOUD, brisk (1.18x), and naturally deep male without robotic artifacts.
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

  tone(freq, duration = 0.14, type = 'sine', delay = 0, gainVal = 0.12, filterHz = null) {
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
    masterGain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.45);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, ctx.currentTime);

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
      this.tone(note, 0.3, 'triangle', 0, 0.03, 900);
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
        masterGain.gain.setValueAtTime(masterGain.gain.value || 0.015, this.ctx.currentTime);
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
    this.tone(293.66, 0.18, 'sawtooth', 0, 0.08, 1200);
    this.tone(349.23, 0.18, 'sawtooth', 0.12, 0.08, 1400);
    this.tone(440.0, 0.24, 'sawtooth', 0.24, 0.1, 1600);
    this.tone(587.33, 0.4, 'triangle', 0.36, 0.13, 2200);
  }

  playClockTick(secondsLeft) {
    if (secondsLeft <= 5) {
      this.tone(92, 0.09, 'sine', 0, 0.14);
      this.tone(1280, 0.055, 'triangle', 0.01, 0.08);
      this.tone(1420, 0.05, 'triangle', 0.25, 0.05);
    } else {
      this.tone(secondsLeft % 2 === 0 ? 840 : 690, 0.05, 'sine', 0, 0.05);
      this.tone(78, 0.08, 'sine', 0, 0.065);
    }
  }

  playLock() {
    this.tone(587.33, 0.11, 'triangle', 0, 0.14);
    this.tone(880.0, 0.22, 'triangle', 0.09, 0.16);
  }

  playDrumroll() {
    this.stopSuspenseMusic();
    for (let i = 0; i < 8; i++) {
      this.tone(110 + i * 12, 0.09, 'triangle', i * 0.14, 0.09, 700);
    }
  }

  playCorrect() {
    this.stopSuspenseMusic();
    this.tone(523.25, 0.16, 'triangle', 0, 0.16);
    this.tone(659.25, 0.16, 'triangle', 0.11, 0.16);
    this.tone(783.99, 0.18, 'triangle', 0.22, 0.18);
    this.tone(1046.5, 0.45, 'triangle', 0.34, 0.2);
  }

  playWrong() {
    this.stopSuspenseMusic();
    this.tone(246.94, 0.22, 'sawtooth', 0, 0.1, 900);
    this.tone(207.65, 0.24, 'sawtooth', 0.18, 0.1, 800);
    this.tone(164.81, 0.42, 'sawtooth', 0.36, 0.11, 700);
  }

  playPop() {
    this.tone(620, 0.07, 'sine', 0, 0.08);
  }

  playFanfare() {
    this.stopSuspenseMusic();
    this.tone(523.25, 0.15, 'triangle', 0, 0.16);
    this.tone(659.25, 0.15, 'triangle', 0.12, 0.16);
    this.tone(783.99, 0.15, 'triangle', 0.24, 0.16);
    this.tone(1046.5, 0.25, 'triangle', 0.36, 0.18);
    this.tone(1318.5, 0.5, 'triangle', 0.52, 0.2);
  }

  prizeToSpeech(amount, label) {
    const num = Number(amount) || 0;
    if (num <= 0) return 'शून्य रुपये';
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
    return 'शून्य रुपये';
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

  /**
   * Waveform-Similarity Overlap-Add (WSOLA) time-stretching: aligns waveform phase
   * between overlapping frames via cross-correlation so pitch-shifting sounds smooth
   * and natural rather than robotic.
   */
  wsolaStretchBuffer(ctx, inputBuf, compressRatio) {
    if (!inputBuf || Math.abs(compressRatio - 1) < 0.04 || inputBuf.length < 3000) {
      return inputBuf;
    }
    const sr = inputBuf.sampleRate;
    const frameSize = Math.round(0.036 * sr); // 36ms frame
    const hopOut = Math.round(frameSize / 2); // 50% overlap
    const hopIn = Math.round(hopOut * compressRatio);
    const searchRadius = Math.round(0.008 * sr); // ±8ms phase search
    const inLen = inputBuf.length;

    if (inLen <= frameSize + hopIn + searchRadius) return inputBuf;

    const maxFrames = Math.floor((inLen - frameSize - searchRadius) / hopIn) + 1;
    const outLen = (maxFrames - 1) * hopOut + frameSize;
    const outBuf = ctx.createBuffer(inputBuf.numberOfChannels, outLen, sr);

    const fadeIn = new Float32Array(hopOut);
    const fadeOut = new Float32Array(hopOut);
    for (let i = 0; i < hopOut; i++) {
      const a = 0.5 * (1 - Math.cos((Math.PI * i) / hopOut));
      fadeIn[i] = a;
      fadeOut[i] = 1 - a;
    }

    // Use channel 0 to find optimal phase alignment offset per frame
    const refData = inputBuf.getChannelData(0);
    const chosenStarts = new Int32Array(maxFrames);
    chosenStarts[0] = 0;

    // Temporary reference buffer for frame-to-frame overlap matching
    const refOut = new Float32Array(outLen);
    for (let i = 0; i < frameSize; i++) {
      refOut[i] = refData[i];
    }

    for (let f = 1; f < maxFrames; f++) {
      const idealStart = f * hopIn;
      const outOverlapStart = f * hopOut;
      const minDelta = Math.max(-searchRadius, -idealStart);
      const maxDelta = Math.min(searchRadius, inLen - frameSize - idealStart);

      let bestStart = idealStart;
      let bestScore = -Infinity;

      for (let d = minDelta; d <= maxDelta; d += 2) {
        const candStart = idealStart + d;
        let score = 0;
        for (let i = 0; i < hopOut; i += 2) {
          score += refOut[outOverlapStart + i] * refData[candStart + i];
        }
        if (score > bestScore) {
          bestScore = score;
          bestStart = candStart;
        }
      }

      chosenStarts[f] = bestStart;
      for (let i = 0; i < hopOut; i++) {
        refOut[outOverlapStart + i] =
          refOut[outOverlapStart + i] * fadeOut[i] + refData[bestStart + i] * fadeIn[i];
      }
      for (let i = hopOut; i < frameSize; i++) {
        refOut[outOverlapStart + i] = refData[bestStart + i];
      }
    }

    for (let ch = 0; ch < inputBuf.numberOfChannels; ch++) {
      const inData = inputBuf.getChannelData(ch);
      const outData = outBuf.getChannelData(ch);
      for (let i = 0; i < frameSize; i++) {
        outData[i] = inData[i];
      }
      for (let f = 1; f < maxFrames; f++) {
        const start = chosenStarts[f];
        const outStart = f * hopOut;
        for (let i = 0; i < hopOut; i++) {
          outData[outStart + i] =
            outData[outStart + i] * fadeOut[i] + inData[start + i] * fadeIn[i];
        }
        for (let i = hopOut; i < frameSize; i++) {
          outData[outStart + i] = inData[start + i];
        }
      }
    }

    return outBuf;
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
   * Plays an AudioBuffer loudly through a compressor + warm male EQ at natural brisk speed.
   */
  playDecodedBuffer(audioBuffer, { semitones = -3.4, speed = 1.16 } = {}, seqId) {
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
        const pitchRate = Math.pow(2, semitones / 12); // -3.4 semitones -> ~0.822x pitch
        const compressRatio = speed / pitchRate;
        const processedBuf = this.wsolaStretchBuffer(ctx, audioBuffer, compressRatio);

        const source = ctx.createBufferSource();
        source.buffer = processedBuf;
        source.playbackRate.value = pitchRate;

        // Warm deep male vocal chest + clear studio presence
        const lowShelf = ctx.createBiquadFilter();
        lowShelf.type = 'lowshelf';
        lowShelf.frequency.value = 165;
        lowShelf.gain.value = 5.0;

        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2600;
        presence.Q.value = 1.1;
        presence.gain.value = 2.5;

        // Boost gain loudly through DynamicsCompressor so voice is loud & clear without clipping
        const boostGain = ctx.createGain();
        boostGain.gain.value = 2.6;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 10;
        compressor.ratio.value = 6;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.14;

        source.connect(lowShelf);
        lowShelf.connect(presence);
        presence.connect(boostGain);
        boostGain.connect(compressor);
        compressor.connect(ctx.destination);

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
        setTimeout(resolve, 350);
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
      const guardTid = setTimeout(done, 6500);

      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(spokenText);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = isHindi ? 'hi-IN' : 'en-IN';
        }
        utter.rate = item.rate ?? 1.05;
        utter.pitch = item.pitch ?? 0.68;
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

  async speak(text, { lang = 'hi-IN', semitones = -3.4, speed = 1.16, hinglishText } = {}) {
    if (this.muted || !this.voiceEnabled || !text) return;
    const mySeqId = ++this.sequenceId;
    this.stopCurrentAudio();

    const controller = new AbortController();
    this._activeAbort = controller;

    try {
      const buf = await this.fetchTtsAudioBuffer(text, lang, controller.signal);
      if (mySeqId !== this.sequenceId) return;
      await this.playDecodedBuffer(buf, { semitones, speed }, mySeqId);
    } catch {
      if (mySeqId !== this.sequenceId) return;
      await this.playBrowserSpeechFallback({ text, hinglishText, lang }, mySeqId);
    }
  }

  async speakSequence(
    items,
    onDone,
    { pauseAfterMs = 2000, mutedWaitMs = 1500, safetyMs = 24000 } = {}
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
            semitones: item.semitones ?? -3.4,
            speed: item.speed ?? 1.16,
          },
          mySeqId
        );
      } else {
        await this.playBrowserSpeechFallback(item, mySeqId);
      }

      if (i < items.length - 1 && !finished && mySeqId === this.sequenceId) {
        await new Promise((r) => setTimeout(r, 250));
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
