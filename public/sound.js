/**
 * KBC Audio Engine:
 * - Synthesizes studio suspense music, clock ticks, drumroll, lock chime, and fanfare.
 * - Uses /api/tts (Edge Neural Indian Female voices: hi-IN-SwaraNeural & en-IN-NeerjaNeural)
 *   processed with WSOLA time-stretching + clean vocal presence EQ + DynamicsCompressor.
 */
const MP3_TRACKS = {
  suspense: '/audio/kbc-suspense.mp3',
  win: '/audio/kbc-win.mp3',
  tiktik: '/audio/kbc-tiktik.mp3',
  questionIntro: '/audio/kbc-question-intro.mp3',
  finalWinner: '/audio/kbc-final-winner.mp3',
  caution: '/audio/kbc-caution.mp3',
  finalLoser: '/audio/kbc-final-loser.mp3',
};

// Track gain targets: <= 1.0 sets HTMLAudioElement volume; > 1.0 adds Web Audio GainNode + limiter.
const MP3_VOLUMES = {
  suspense: 0.16,
  suspenseHold: 0.12,
  win: 0.2,
  winIntro: 0.18,
  tiktik: 0.78,
  questionIntro: 0.45,
  finalWinner: 3.2,
  caution: 3.2,
  finalLoser: 3.2,
};

class SoundFX {
  constructor() {
    this.muted = false;
    this.voiceEnabled = true;
    this.voiceSpeed = 1.2;
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = Number(localStorage.getItem('kbc_voice_speed_v2'));
        if (Number.isFinite(saved) && saved >= 1.0 && saved <= 1.8) {
          this.voiceSpeed = saved;
        }
      }
    } catch {
      // Ignore storage access errors
    }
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
    this._activeLoopAudio = null;
    this._pausedLoopAudio = null;
    this._tiktikRawBuf = null;
    this._tiktikBuffer = null;
    this._tiktikLoading = null;
    this._tiktikNode = null;
    this._tiktikGain = null;
    this._preloadedAudioEls = new Map();
    this._activeClipAudio = null;
    this._pausedClipAudio = null;
    this._lifelineHoldAudio = null;
    this._jackpotMonitorId = null;
    this._jackpotTids = [];
    this._parallelAudios = [];
    this._lockCheckSession = 0;
    this._audioNodes = new WeakMap();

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

  setVoiceSpeed(rate) {
    const val = Number(rate);
    if (!Number.isFinite(val)) return this.voiceSpeed;
    this.voiceSpeed = Math.max(1.0, Math.min(1.8, Math.round(val * 100) / 100));
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('kbc_voice_speed_v2', String(this.voiceSpeed));
      }
    } catch {
      // Ignore storage errors
    }
    return this.voiceSpeed;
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

  _releaseAudioNodes(audio) {
    if (!audio) return;
    const node = this._audioNodes.get(audio);
    if (node) {
      try {
        node.source.disconnect();
        node.gainNode.disconnect();
        node.compressor.disconnect();
      } catch {
        // Ignore
      }
      this._audioNodes.delete(audio);
    }
  }

  /** Creates an HTMLAudioElement and applies track gain (with Web Audio boost above 1.0). */
  createTrackAudio(key, volumeOverride = null) {
    const src = MP3_TRACKS[key];
    if (!src || typeof Audio === 'undefined') return null;
    const targetGain = volumeOverride ?? MP3_VOLUMES[key] ?? 0.92;
    const audio = new Audio(src);

    if (targetGain <= 1.0) {
      audio.volume = Math.max(0, Math.min(1, targetGain));
      return audio;
    }

    audio.volume = 1.0;
    const ctx = this.ensureCtx();
    if (ctx && typeof ctx.createMediaElementSource === 'function') {
      try {
        const source = ctx.createMediaElementSource(audio);
        const gainNode = ctx.createGain();
        gainNode.gain.value = targetGain;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -8;
        compressor.knee.value = 10;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.14;

        source.connect(gainNode);
        gainNode.connect(compressor);
        compressor.connect(ctx.destination);
        this._audioNodes.set(audio, { source, gainNode, compressor });
      } catch {
        audio.volume = 1.0;
      }
    }
    return audio;
  }

  stopMp3Clip() {
    if (this._activeClipAudio) {
      try {
        this._activeClipAudio.onended = null;
        this._activeClipAudio.pause();
        this._activeClipAudio.currentTime = 0;
        this._releaseAudioNodes(this._activeClipAudio);
      } catch {
        // Ignore
      }
      this._activeClipAudio = null;
    }
  }

  stopParallelAudios() {
    if (this._parallelAudios && this._parallelAudios.length > 0) {
      for (const a of this._parallelAudios) {
        try {
          a.pause();
          a.currentTime = 0;
          this._releaseAudioNodes(a);
        } catch {
          // Ignore
        }
      }
      this._parallelAudios = [];
    }
  }

  isTikTikPlaying() {
    return Boolean(this._tiktikNode || this._activeLoopAudio);
  }

  setTikTikVolume(vol) {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this._tiktikGain && this.ctx) {
      try {
        this._tiktikGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.03);
      } catch {
        this._tiktikGain.gain.value = clamped;
      }
    }
    if (this._activeLoopAudio) {
      this._activeLoopAudio.volume = clamped;
    }
  }

  async preloadKbcTracks() {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (typeof Audio !== 'undefined') {
      ['tiktik', 'suspense', 'questionIntro'].forEach((key) => {
        if (!this._preloadedAudioEls.has(key) && MP3_TRACKS[key]) {
          const el = new Audio(MP3_TRACKS[key]);
          el.preload = 'auto';
          try {
            el.load();
          } catch {
            // Ignore
          }
          this._preloadedAudioEls.set(key, el);
        }
      });
    }
    if (this._tiktikBuffer) return;
    if (!this._tiktikLoading) {
      this._tiktikLoading = (async () => {
        try {
          if (!this._tiktikRawBuf) {
            const resp = await fetch(MP3_TRACKS.tiktik);
            if (!resp.ok) return;
            this._tiktikRawBuf = await resp.arrayBuffer();
          }
          const ctx = this.ctx;
          if (ctx && this._tiktikRawBuf && !this._tiktikBuffer) {
            this._tiktikBuffer = await ctx.decodeAudioData(this._tiktikRawBuf.slice(0));
          }
        } catch {
          // Ignore preload failure; HTMLAudio fallback still works
        } finally {
          this._tiktikLoading = null;
        }
      })();
    }
    await this._tiktikLoading;
  }

  stopTikTikLoop() {
    this._lockCheckSession += 1;
    if (this._tiktikNode) {
      try {
        this._tiktikNode.onended = null;
        this._tiktikNode.stop();
        this._tiktikNode.disconnect();
      } catch {
        // Ignore
      }
      this._tiktikNode = null;
    }
    if (this._tiktikGain) {
      try {
        this._tiktikGain.disconnect();
      } catch {
        // Ignore
      }
      this._tiktikGain = null;
    }
    if (this._activeLoopAudio) {
      try {
        this._activeLoopAudio.pause();
        this._activeLoopAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this._activeLoopAudio = null;
    }
  }

  stopAllMp3() {
    this.stopTikTikLoop();
    this.stopMp3Clip();
    this.stopParallelAudios();
    this.stopLifelineHoldAudio();
    this.stopJackpotTimers();
    this._pausedLoopAudio = null;
    this._pausedClipAudio = null;
  }

  stopJackpotTimers() {
    if (this._jackpotMonitorId) {
      clearInterval(this._jackpotMonitorId);
      this._jackpotMonitorId = null;
    }
    if (this._jackpotTids && this._jackpotTids.length > 0) {
      this._jackpotTids.forEach((tid) => clearTimeout(tid));
      this._jackpotTids = [];
    }
  }

  stopLifelineHoldAudio() {
    if (this._lifelineHoldAudio) {
      try {
        this._lifelineHoldAudio.pause();
        this._lifelineHoldAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this._lifelineHoldAudio = null;
    }
  }

  pauseClockAudio() {
    this._pausedLoopAudio = null;
    this._pausedClipAudio = null;
    this.stopTikTikLoop();
    if (this._activeClipAudio && !this._activeClipAudio.paused) {
      try {
        this._activeClipAudio.pause();
        this._pausedClipAudio = this._activeClipAudio;
      } catch {
        // Ignore
      }
    }
    this.stopLifelineHoldAudio();
    if (!this.muted && typeof Audio !== 'undefined') {
      const hold = this.createTrackAudio('suspense', MP3_VOLUMES.suspenseHold);
      if (hold) {
        hold.loop = true;
        this._lifelineHoldAudio = hold;
        hold.play().catch(() => {});
      }
    }
  }

  resumeClockAudio({ isMilestone = false, remainingMs = null, totalMs = null } = {}) {
    this.stopLifelineHoldAudio();
    if (this.muted) return;
    this.startTikTikLoop({
      volume: isMilestone ? 0.36 : 0.78,
      remainingMs,
      totalMs,
    });
    if (this._pausedClipAudio) {
      const clipA = this._pausedClipAudio;
      this._pausedClipAudio = null;
      this._activeClipAudio = clipA;
      clipA.play().catch(() => {});
    }
  }

  playMp3Clip(key, { volume = null, loop = false, asVoice = false, onEnded = null, onError = null } = {}) {
    if (this.muted || (asVoice && !this.voiceEnabled) || typeof Audio === 'undefined') {
      return null;
    }
    this.stopMp3Clip();
    const audio = this.createTrackAudio(key, volume);
    if (!audio) return null;
    audio.loop = loop;
    this._activeClipAudio = audio;
    audio.onended = () => {
      if (this._activeClipAudio === audio) this._activeClipAudio = null;
      this._releaseAudioNodes(audio);
      if (typeof onEnded === 'function') onEnded();
    };
    audio.play().catch(() => {
      if (this._activeClipAudio === audio) this._activeClipAudio = null;
      this._releaseAudioNodes(audio);
      if (typeof onError === 'function') onError();
    });
    return audio;
  }

  startTikTikLoop({ volume = 0.78, remainingMs = null, totalMs = null } = {}) {
    this.stopTikTikLoop();
    if (this.muted) return;

    const totalSec = Math.max(1, (Number(totalMs) || 30000) / 1000);
    const remSec = remainingMs != null ? Math.max(0, Number(remainingMs) / 1000) : totalSec;
    const elapsedSec = Math.max(0, totalSec - remSec);

    const ctx = this.ensureCtx();
    if (ctx && !this._tiktikBuffer && this._tiktikRawBuf) {
      // Decode lazily in background if preload fetched bytes before ctx was unlocked
      this.preloadKbcTracks().catch(() => {});
    }

    if (ctx && this._tiktikBuffer && ctx.state === 'running') {
      try {
        const dur = this._tiktikBuffer.duration || 29.7;
        const rate = dur >= 28 && dur <= 32 ? dur / 30 : 1;
        const offsetSec = (elapsedSec * rate) % dur;

        const source = ctx.createBufferSource();
        source.buffer = this._tiktikBuffer;
        source.loop = true;
        source.playbackRate.value = rate;

        const gain = ctx.createGain();
        gain.gain.value = volume;

        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0, offsetSec);

        this._tiktikNode = source;
        this._tiktikGain = gain;
        return;
      } catch {
        this.stopTikTikLoop();
      }
    }

    if (typeof Audio === 'undefined') {
      this.startSuspenseMusic();
      return;
    }

    const pre = this._preloadedAudioEls.get('tiktik');
    const audio = pre || new Audio(MP3_TRACKS.tiktik);
    if (pre) this._preloadedAudioEls.delete('tiktik');
    audio.loop = true;
    audio.volume = volume;

    const applySeekAndRate = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 1 ? audio.duration : 29.7;
      const rate = dur >= 28 && dur <= 32 ? dur / 30 : 1;
      try {
        audio.playbackRate = rate;
        audio.currentTime = (elapsedSec * rate) % dur;
      } catch {
        // Ignore seek constraints before metadata loads
      }
    };

    if (audio.readyState >= 1) {
      applySeekAndRate();
    } else {
      audio.addEventListener('loadedmetadata', applySeekAndRate, { once: true });
    }

    this._activeLoopAudio = audio;
    audio.play().catch(() => {
      if (this._activeLoopAudio === audio) {
        this._activeLoopAudio = null;
        this.startSuspenseMusic();
      }
    });
  }

  playLockSuspenseSequence() {
    this.stopSuspenseMusic();
    const session = ++this._lockCheckSession;
    if (this.muted) return;
    if (typeof Audio === 'undefined') {
      this.startSuspenseMusic();
      return;
    }
    const audio = this.playMp3Clip('suspense', {
      volume: MP3_VOLUMES.suspense,
      onEnded: () => {
        if (this._lockCheckSession === session && !this.muted) {
          this.startTikTikLoop({ volume: 0.55 });
        }
      },
    });
    if (!audio) {
      this.startTikTikLoop({ volume: 0.55 });
    }
  }

  playIntroWinBg() {
    return this.playMp3Clip('win', { volume: MP3_VOLUMES.winIntro });
  }

  playQuestionBg() {
    const a = this.playMp3Clip('questionIntro', { volume: MP3_VOLUMES.questionIntro, loop: false });
    if (!a) this.playQuestionIntro();
    return a;
  }

  playCautionMp3() {
    this.setTikTikVolume(0.18);
    const restoreLoop = () => {
      this.setTikTikVolume(0.36);
    };
    const fallback = () => {
      restoreLoop();
      this.speak('सावधान! यह सुरक्षित पड़ाव है। सोच-समझकर जवाब दीजिए।', {
        lang: 'hi-IN',
      });
    };
    const audio = this.playMp3Clip('caution', {
      volume: MP3_VOLUMES.caution,
      asVoice: true,
      onEnded: restoreLoop,
      onError: fallback,
    });
    if (!audio) fallback();
    return audio;
  }

  playWinMp3() {
    this.stopAllMp3();
    const a = this.playMp3Clip('win', { volume: MP3_VOLUMES.win });
    if (!a) this.playCorrect();
  }

  playFinalJackpotParallel() {
    this.stopAllMp3();
    if (this.muted) return;
    if (typeof Audio === 'undefined') {
      this.playFanfare();
      return;
    }
    const finalAudio = this.createTrackAudio('finalWinner', MP3_VOLUMES.finalWinner);
    const winAudio = this.createTrackAudio('win', MP3_VOLUMES.win);
    this._parallelAudios = [finalAudio, winAudio].filter(Boolean);
    if (finalAudio) finalAudio.play().catch(() => {});
    if (winAudio) winAudio.play().catch(() => {});
  }

  playJackpotWinnerFinale({ onRevealFiveSecLeft, onRevealThreeSecLeft, onEnded } = {}) {
    this.stopVoice();
    this.stopAllMp3();
    let revealed = false;
    let finished = false;
    const revealHandler = onRevealFiveSecLeft || onRevealThreeSecLeft;

    const triggerReveal = () => {
      if (revealed) return;
      revealed = true;
      if (typeof revealHandler === 'function') revealHandler();
    };
    const triggerEnd = () => {
      if (finished) return;
      finished = true;
      this.stopJackpotTimers();
      triggerReveal();
      if (typeof onEnded === 'function') onEnded();
    };

    if (this.muted || typeof Audio === 'undefined') {
      this._jackpotTids.push(setTimeout(triggerReveal, 1200));
      this._jackpotTids.push(setTimeout(triggerEnd, 6200));
      return;
    }

    const audio = this.createTrackAudio('finalWinner', MP3_VOLUMES.finalWinner);
    this._activeClipAudio = audio;

    const checkThreshold = () => {
      if (finished || revealed) return;
      if (Number.isFinite(audio.duration) && audio.duration > 5.5) {
        if (audio.duration - audio.currentTime <= 5.05) {
          triggerReveal();
        }
      } else if (audio.currentTime >= 18.5) {
        triggerReveal();
      }
    };

    audio.addEventListener('timeupdate', checkThreshold);
    this._jackpotMonitorId = setInterval(checkThreshold, 150);
    audio.onended = () => {
      if (this._activeClipAudio === audio) this._activeClipAudio = null;
      this._releaseAudioNodes(audio);
      triggerEnd();
    };

    audio.play().catch(() => {
      if (this._activeClipAudio === audio) this._activeClipAudio = null;
      this._releaseAudioNodes(audio);
      this._jackpotTids.push(setTimeout(triggerReveal, 1500));
      this._jackpotTids.push(setTimeout(triggerEnd, 4500));
    });
  }

  playJackpotLoserFinale({ onEnded } = {}) {
    this.stopVoice();
    this.stopAllMp3();
    let finished = false;
    const triggerEnd = () => {
      if (finished) return;
      finished = true;
      this.stopJackpotTimers();
      if (typeof onEnded === 'function') onEnded();
    };

    const fallback = () =>
      this.speakSequence(
        [{ text: 'अफ़सोस! इस बार दिया गया जवाब सही नहीं था।', lang: 'hi-IN' }],
        triggerEnd,
        { pauseAfterMs: 0, mutedWaitMs: 1800, safetyMs: 8000 }
      );
    const audio = this.playMp3Clip('finalLoser', {
      volume: MP3_VOLUMES.finalLoser,
      asVoice: true,
      onEnded: triggerEnd,
      onError: fallback,
    });
    if (!audio) fallback();
  }

  playSuspenseMp3() {
    this.stopAllMp3();
    return this.playMp3Clip('suspense', { volume: MP3_VOLUMES.suspense });
  }

  stopSuspenseMusic() {
    this.stopTikTikLoop();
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
    const isKnownFemale = (voice) =>
      /(?:^|[^a-z])(?:female|woman|swara|neerja|kalpana|heera|lekha|zira|samantha|victoria|karen|veena|aditi|ananya|susan|jenny|aria|sonia|hazel|libby|google\s*(?:hindi|हिन्दी)|google\s*uk\s*english\s*female)(?:$|[^a-z])/i.test(
        `${voice.name || ''} ${voice.voiceURI || ''}`
      );
    const languageVoices = voices.filter((voice) => {
      const voiceLang = String(voice.lang || '').toLowerCase();
      return lower.startsWith('hi') ? voiceLang.startsWith('hi') : voiceLang.startsWith('en');
    });
    const voice = languageVoices.find(isKnownFemale) || null;

    return {
      voice,
      isHindi: Boolean(voice && String(voice.lang || '').toLowerCase().startsWith('hi')),
    };
  }

  splitSpeechChunks(text, maxLen = 185) {
    const clean = String(text || '').trim().replace(/\s+/g, ' ');
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];

    const sentences = clean
      .split(/(?<=[।.?!])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const chunks = [];
    let current = '';

    const pushPiece = (piece) => {
      if (piece.length <= maxLen) {
        chunks.push(piece);
        return;
      }
      let rem = piece;
      while (rem.length > maxLen) {
        let splitIdx = rem.lastIndexOf(',', maxLen);
        if (splitIdx < Math.floor(maxLen * 0.45)) {
          splitIdx = rem.lastIndexOf(' ', maxLen);
        }
        if (splitIdx <= 0) splitIdx = maxLen;
        const head = rem.slice(0, splitIdx + (rem[splitIdx] === ',' ? 1 : 0)).trim();
        if (head) chunks.push(head);
        rem = rem.slice(splitIdx + 1).trim();
      }
      if (rem) chunks.push(rem);
    };

    for (const s of sentences) {
      if (!current) {
        if (s.length <= maxLen) {
          current = s;
        } else {
          pushPiece(s);
        }
      } else if (current.length + 1 + s.length <= maxLen) {
        current = `${current} ${s}`;
      } else {
        chunks.push(current);
        if (s.length <= maxLen) {
          current = s;
        } else {
          current = '';
          pushPiece(s);
        }
      }
    }
    if (current) chunks.push(current);
    return chunks.length > 0 ? chunks : [clean];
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
    const baseOutLen = (maxFrames - 1) * hopOut + frameSize;
    const lastUsedEnd = chosenStartsSampleCount(maxFrames, hopIn, frameSize, inLen, searchRadius);
    const tailLen = Math.max(0, Math.min(Math.round(0.08 * sr), inLen - lastUsedEnd));
    const outLen = baseOutLen + tailLen;
    const outBuf = ctx.createBuffer(inputBuf.numberOfChannels, outLen, sr);

    function chosenStartsSampleCount(frames, hIn, fSize, len, radius) {
      return Math.min(len, (frames - 1) * hIn + fSize + radius);
    }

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

    const actualTailStart = chosenStarts[maxFrames - 1] + frameSize;
    const actualTailLen = Math.max(0, Math.min(tailLen, inLen - actualTailStart));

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
      for (let i = 0; i < actualTailLen; i++) {
        const fade = i > actualTailLen - 160 ? (actualTailLen - i) / 160 : 1;
        outData[baseOutLen + i] = inData[actualTailStart + i] * Math.max(0, fade);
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
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal?.aborted) throw new Error('Aborted');
      try {
        const resp = await fetch(url, { signal });
        if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
        const arrayBuf = await resp.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuf);
        this._decodedCache.set(cacheKey, audioBuffer);
        if (this._decodedCache.size > 60) {
          const oldest = this._decodedCache.keys().next().value;
          this._decodedCache.delete(oldest);
        }
        return audioBuffer;
      } catch (err) {
        lastErr = err;
        if (signal?.aborted || attempt === 1) break;
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    throw lastErr || new Error('TTS failed');
  }

  /**
   * Plays an AudioBuffer at the configured speed (default 1.57x) with clear,
   * natural studio female vocal EQ and compression.
   */
  playDecodedBuffer(audioBuffer, { semitones = 0, speed = null } = {}, seqId) {
    return new Promise(async (resolve) => {
      if (seqId !== this.sequenceId || this.muted || !this.voiceEnabled) {
        resolve();
        return;
      }
      const ctx = this.ensureCtx();
      if (!ctx || !audioBuffer) {
        resolve();
        return;
      }

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (seqId !== this.sequenceId || this.muted || !this.voiceEnabled) {
        resolve();
        return;
      }

      let settled = false;
      let fallbackTid = null;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (fallbackTid) clearTimeout(fallbackTid);
        resolve();
      };

      try {
        const activeSpeed = speed ?? this.voiceSpeed ?? 1.2;
        const pitchRate = Math.pow(2, semitones / 12);
        const compressRatio = activeSpeed / pitchRate;
        const processedBuf = this.wsolaStretchBuffer(ctx, audioBuffer, compressRatio);

        const source = ctx.createBufferSource();
        source.buffer = processedBuf;
        source.playbackRate.value = pitchRate;

        // Warm, natural vocal body without muddy bass
        const warmth = ctx.createBiquadFilter();
        warmth.type = 'lowshelf';
        warmth.frequency.value = 110;
        warmth.gain.value = 1.5;

        // Clear Hindi/English studio articulation
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 1.0;
        presence.gain.value = 2.8;

        // Gentle high rolloff to prevent sibilance
        const highCut = ctx.createBiquadFilter();
        highCut.type = 'lowpass';
        highCut.frequency.value = 9500;
        highCut.Q.value = 0.7;

        const boostGain = ctx.createGain();
        boostGain.gain.value = 2.0;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 12;
        compressor.ratio.value = 5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.16;

        source.connect(warmth);
        warmth.connect(presence);
        presence.connect(highCut);
        highCut.connect(boostGain);
        boostGain.connect(compressor);
        compressor.connect(ctx.destination);

        this._activeSource = source;
        source.onended = () => {
          if (this._activeSource === source) this._activeSource = null;
          finish();
        };
        const expectedMs = Math.ceil((processedBuf.duration / Math.max(0.5, pitchRate)) * 1000);
        fallbackTid = setTimeout(() => {
          if (this._activeSource === source) this._activeSource = null;
          finish();
        }, expectedMs + 3000);
        source.start(0);
      } catch {
        finish();
      }
    });
  }

  playBrowserSpeechChunk(spokenText, targetLang, voice, isHindi, item, seqId) {
    return new Promise((resolve) => {
      if (seqId !== this.sequenceId || this.muted || !this.voiceEnabled || !spokenText) {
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
      const rate = Math.max(0.75, Number(item.rate ?? this.voiceSpeed ?? 1.2));
      const guardMs = Math.max(12000, (spokenText.length / (9 * rate)) * 1000 + 4000);
      const guardTid = setTimeout(done, guardMs);

      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const utter = new SpeechSynthesisUtterance(spokenText);
        utter.voice = voice;
        utter.lang = voice.lang || (isHindi ? 'hi-IN' : 'en-IN');
        utter.rate = item.rate ?? this.voiceSpeed ?? 1.2;
        utter.pitch = item.pitch ?? 1.05;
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

  async playBrowserSpeechFallback(item, seqId) {
    if (
      seqId !== this.sequenceId ||
      this.muted ||
      !this.voiceEnabled ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }

    const targetLang = item.lang || 'en-IN';
    const { voice, isHindi } = this.pickHeavyVoice(targetLang);
    // Never allow the browser to choose its default voice: it may be male.
    if (!voice) {
      await new Promise((r) => setTimeout(r, 350));
      return;
    }

    const spokenText =
      targetLang.toLowerCase().startsWith('hi') && !isHindi && item.hinglishText
        ? item.hinglishText
        : item.text;

    if (!spokenText) return;
    const chunks = this.splitSpeechChunks(spokenText, 135);
    for (const chunk of chunks) {
      if (seqId !== this.sequenceId || this.muted || !this.voiceEnabled) return;
      await this.playBrowserSpeechChunk(chunk, targetLang, voice, isHindi, item, seqId);
    }
  }

  expandSpeechItems(items = []) {
    const expanded = [];
    for (const item of items) {
      if (!item || !item.text) continue;
      const parts = this.splitSpeechChunks(item.text, 200);
      if (parts.length <= 1) {
        expanded.push(item);
      } else {
        const hiParts = item.hinglishText ? this.splitSpeechChunks(item.hinglishText, 200) : [];
        parts.forEach((part, idx) => {
          expanded.push({
            ...item,
            text: part,
            hinglishText: hiParts[idx] || (idx === 0 ? item.hinglishText : ''),
          });
        });
      }
    }
    return expanded;
  }

  async speak(text, { lang = 'hi-IN', semitones = 0, speed = null, hinglishText } = {}) {
    if (this.muted || !this.voiceEnabled || !text) return;
    const mySeqId = ++this.sequenceId;
    this.stopCurrentAudio();

    const controller = new AbortController();
    this._activeAbort = controller;
    const chunks = this.expandSpeechItems([{ text, lang, semitones, speed, hinglishText }]);
    const prefetches = chunks.map((chunk) =>
      this.fetchTtsAudioBuffer(chunk.text, chunk.lang || 'hi-IN', controller.signal).catch(() => null)
    );

    for (let i = 0; i < chunks.length; i++) {
      if (mySeqId !== this.sequenceId || this.muted || !this.voiceEnabled) return;
      const chunk = chunks[i];
      const buf = await prefetches[i];
      if (mySeqId !== this.sequenceId || this.muted || !this.voiceEnabled) return;
      if (buf) {
        await this.playDecodedBuffer(buf, { semitones: chunk.semitones ?? 0, speed: chunk.speed ?? null }, mySeqId);
      } else {
        await this.playBrowserSpeechFallback(chunk, mySeqId);
      }
    }
  }

  async speakSequence(
    items,
    onDone,
    { pauseAfterMs = 0, mutedWaitMs = 1200, safetyMs = 120000 } = {}
  ) {
    const mySeqId = ++this.sequenceId;
    this.stopCurrentAudio();

    const expandedItems = this.expandSpeechItems(items);
    if (this.muted || !this.voiceEnabled || expandedItems.length === 0) {
      setTimeout(() => {
        if (mySeqId === this.sequenceId && typeof onDone === 'function') onDone();
      }, mutedWaitMs);
      return;
    }

    let finished = false;
    let pauseTid = null;
    let safetyTid = null;

    const completeNow = () => {
      if (finished) return;
      finished = true;
      clearTimeout(safetyTid);
      clearTimeout(pauseTid);
      if (mySeqId === this.sequenceId && typeof onDone === 'function') {
        onDone();
      }
    };

    const armStallWatchdog = (budgetMs) => {
      clearTimeout(safetyTid);
      safetyTid = setTimeout(completeNow, Math.max(15000, budgetMs));
    };

    armStallWatchdog(Math.max(45000, safetyMs));
    const controller = new AbortController();
    this._activeAbort = controller;

    const prefetchPromises = expandedItems.map((item) =>
      this.fetchTtsAudioBuffer(item.text, item.lang || 'hi-IN', controller.signal).catch(() => null)
    );

    for (let i = 0; i < expandedItems.length; i++) {
      if (finished || mySeqId !== this.sequenceId) return;
      const item = expandedItems[i];
      armStallWatchdog(30000);
      const decodedBuf = await prefetchPromises[i];
      if (finished || mySeqId !== this.sequenceId) return;

      if (decodedBuf) {
        const rate = item.speed ?? this.voiceSpeed ?? 1.2;
        const estMs = Math.ceil((decodedBuf.duration / Math.max(0.6, rate)) * 1000);
        armStallWatchdog(estMs + 12000);
        await this.playDecodedBuffer(
          decodedBuf,
          {
            semitones: item.semitones ?? 0,
            speed: item.speed ?? null,
          },
          mySeqId
        );
      } else {
        const rate = Math.max(0.75, Number(item.rate ?? this.voiceSpeed ?? 1.2));
        const estMs = Math.ceil((item.text.length / (8 * rate)) * 1000);
        armStallWatchdog(estMs + 15000);
        await this.playBrowserSpeechFallback(item, mySeqId);
      }

      if (i < expandedItems.length - 1 && !finished && mySeqId === this.sequenceId) {
        await new Promise((r) => setTimeout(r, 60));
      }
    }

    if (!finished && mySeqId === this.sequenceId) {
      if (pauseAfterMs <= 0) {
        completeNow();
      } else {
        armStallWatchdog(pauseAfterMs + 5000);
        pauseTid = setTimeout(completeNow, pauseAfterMs);
      }
    }
  }

  stopVoice() {
    this.sequenceId += 1;
    this._lockCheckSession += 1;
    this.stopCurrentAudio();
    this.stopMp3Clip();
  }
}

window.soundFX = new SoundFX();
