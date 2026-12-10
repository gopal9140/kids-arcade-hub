const { selectQuestions } = require('./questions');
const { formatRupees, getSafeMilestonePrize } = require('./ladder');

const BOT_TIMING_BY_DIFFICULTY = {
  easy: { minMs: 5500, maxMs: 12200, accuracy: 0.62 },
  medium: { minMs: 3000, maxMs: 8500, accuracy: 0.78 },
  smart: { minMs: 1500, maxMs: 5000, accuracy: 0.9 },
};

const MAX_ACHIEVEMENT_RUPEES = 70000000; // ₹7 Crore

class KbcGameEngine {
  constructor({ room, emit, onGameFinished, timingOverrides = {} }) {
    this.room = room;
    this.emit = emit;
    this.onGameFinished = onGameFinished;

    this.getReadyFallbackMs = timingOverrides.getReadyMs ?? 14000;
    this.readingFallbackMs = timingOverrides.readingFallbackMs ?? 34000;
    this.questionMs =
      timingOverrides.questionMs ?? (Number(room.gameSettings?.secondsPerQuestion) || 30) * 1000;
    this.lifelinePauseMs = timingOverrides.lifelinePauseMs ?? 5000;
    this.lockCheckMs = timingOverrides.lockCheckMs ?? 3000;
    this.jackpotWinFallbackMs = timingOverrides.jackpotWinMs ?? 28000;
    this.jackpotLoseFallbackMs = timingOverrides.jackpotLoseMs ?? 18000;
    this.roundResultFallbackMs = timingOverrides.roundResultMs ?? 18000;
    this.language = room.gameSettings?.language || 'both';

    const requestedRounds = Number(room.gameSettings?.rounds) || 16;
    this.questions = selectQuestions({
      category: room.gameSettings?.category || 'all',
      difficulty: room.gameSettings?.difficulty || 'progressive',
      count: requestedRounds,
    });

    this.ladder = this.questions.map((q) => ({
      level: q.ladderLevel,
      amount: q.prizeAmount,
      label: q.prizeLabel,
      difficulty: q.difficulty,
      milestone: q.isMilestone,
    }));

    this.currentRoundIndex = -1;
    // 'idle' | 'get_ready' | 'reading' | 'question' | 'lifeline_pause' | 'lock_check' | 'round_result' | 'finished'
    this.phase = 'idle';
    this.questionStartedAt = 0;
    this.questionSegmentStart = 0;
    this.accumulatedActiveMs = 0;
    this.activeQuestionRemainingMs = this.questionMs;
    this.pendingLifeline = null;
    this.lockCheckStartedAt = 0;
    this.submissions = new Map();
    this.claimedOptions = new Map(); // optionIndex -> { playerId, name, avatar, responseTimeMs }
    this.roundWinner = null;
    this.endAfterResult = false;
    this.endedByQuit = false;
    this.lastRoundWasJackpotFinale = false;
    this.pendingJackpotReason = null;
    this.timers = new Set();
    this.destroyed = false;

    this.playerStats = new Map();
    for (const slot of this.room.slots) {
      if (slot.occupant) {
        slot.occupant.score = 0;
        this.playerStats.set(slot.occupant.id, {
          id: slot.occupant.id,
          name: slot.occupant.name,
          avatar: slot.occupant.avatar,
          isBot: slot.occupant.isBot,
          score: 0,
          safePrize: 0,
          prizeLabel: '₹0',
          wins: 0,
          streak: 0,
          bestStreak: 0,
          fastestMs: null,
          wrongCount: 0,
          eliminated: false,
          quitWithSafe: false,
          lifelines: {
            fiftyFifty: false,
            phoneFriend: false,
            expert: false,
            audiencePoll: false,
          },
          hiddenOptionsRound: -1,
          hiddenOptions: [],
        });
      }
    }
  }

  schedule(fn, delayMs) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.destroyed) fn();
    }, delayMs);
    this.timers.add(id);
    return id;
  }

  clearAllTimers() {
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers.clear();
  }

  destroy() {
    this.destroyed = true;
    this.clearAllTimers();
  }

  start() {
    this.room.status = 'playing';
    this.nextRound();
  }

  getScoreboard() {
    return Array.from(this.playerStats.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (a.fastestMs !== null && b.fastestMs !== null) return a.fastestMs - b.fastestMs;
      if (a.fastestMs !== null) return -1;
      if (b.fastestMs !== null) return 1;
      return a.name.localeCompare(b.name);
    });
  }

  getActivePlayers() {
    return this.room.slots
      .filter((s) => {
        if (!s.occupant) return false;
        const st = this.playerStats.get(s.occupant.id);
        return Boolean(st && !st.eliminated);
      })
      .map((s) => s.occupant);
  }

  nextRound() {
    this.clearAllTimers();

    if (this.endAfterResult) {
      this.finishGame();
      return;
    }

    this.currentRoundIndex += 1;
    if (this.currentRoundIndex >= this.questions.length) {
      this.finishGame();
      return;
    }

    this.phase = 'get_ready';
    this.submissions.clear();
    this.claimedOptions.clear();
    this.roundWinner = null;
    this.lastRoundWasJackpotFinale = false;
    this.pendingJackpotReason = null;

    const q = this.questions[this.currentRoundIndex];
    this.emit('kbc:get_ready', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      category: q.category,
      difficulty: q.difficulty,
      prizeAmount: q.prizeAmount,
      prizeLabel: q.prizeLabel,
      isMilestone: q.isMilestone,
      language: this.language,
      ladder: this.ladder,
      delayMs: this.getReadyFallbackMs,
      scoreboard: this.getScoreboard(),
    });

    this.schedule(() => this.presentQuestion(), this.getReadyFallbackMs);
  }

  signalReadyDone() {
    if (this.phase === 'get_ready') {
      this.presentQuestion();
    }
  }

  presentQuestion() {
    if (this.phase !== 'get_ready') return;
    this.clearAllTimers();
    this.phase = 'reading';
    this.submissions.clear();
    this.claimedOptions.clear();

    const q = this.questions[this.currentRoundIndex];
    this.emit('kbc:question', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      prizeAmount: q.prizeAmount,
      prizeLabel: q.prizeLabel,
      isMilestone: q.isMilestone,
      language: this.language,
      ladder: this.ladder,
      question: q.question,
      questionHi: q.questionHi,
      questionHinglish: q.questionHinglish,
      options: q.options,
      optionsHi: q.optionsHi,
      timeLimitMs: this.questionMs,
      clockRunning: false,
      scoreboard: this.getScoreboard(),
    });

    this.schedule(() => this.startClock(), this.readingFallbackMs);
  }

  startClock() {
    if (this.phase !== 'reading') return;
    this.clearAllTimers();
    this.phase = 'question';
    this.questionStartedAt = Date.now();
    this.questionSegmentStart = this.questionStartedAt;
    this.accumulatedActiveMs = 0;
    this.activeQuestionRemainingMs = this.questionMs;
    this.pendingLifeline = null;

    const q = this.questions[this.currentRoundIndex];
    this.emit('kbc:clock_start', {
      roundNumber: this.currentRoundIndex + 1,
      timeLimitMs: this.questionMs,
      startedAt: this.questionStartedAt,
    });

    for (const player of this.getActivePlayers()) {
      if (player.isBot && !this.submissions.has(player.id)) {
        this.scheduleBotAttempt(player, q, this.activeQuestionRemainingMs);
      }
    }

    this.schedule(() => this.beginLockCheck('timeout'), this.activeQuestionRemainingMs);
  }

  scheduleBotAttempt(bot, question, windowMs = this.questionMs) {
    const profile = BOT_TIMING_BY_DIFFICULTY[bot.botDifficulty] || BOT_TIMING_BY_DIFFICULTY.medium;
    const maxAllowed = Math.max(300, windowMs - 400);
    const minClamped = Math.min(profile.minMs, maxAllowed * 0.35);
    const maxClamped = Math.min(profile.maxMs, maxAllowed);
    const delay = minClamped + Math.floor(Math.random() * Math.max(100, maxClamped - minClamped));

    this.schedule(() => {
      if (this.phase !== 'question') return;
      const unclaimed = [0, 1, 2, 3].filter((i) => !this.claimedOptions.has(i));
      if (unclaimed.length === 0) return;

      const picksCorrect = Math.random() < profile.accuracy;
      let chosenIndex;
      if (picksCorrect && unclaimed.includes(question.correctIndex)) {
        chosenIndex = question.correctIndex;
      } else {
        const wrongUnclaimed = unclaimed.filter((i) => i !== question.correctIndex);
        const pool = wrongUnclaimed.length > 0 ? wrongUnclaimed : unclaimed;
        chosenIndex = pool[Math.floor(Math.random() * pool.length)];
      }
      this.submitAnswer(bot.id, chosenIndex);
    }, delay);
  }

  submitAnswer(playerId, optionIndex) {
    if (this.phase !== 'question') {
      return { accepted: false, reason: 'Wait for the host to finish reading the question!' };
    }
    const stats = this.playerStats.get(playerId);
    if (!stats) {
      return { accepted: false, reason: 'Player is not in this match.' };
    }
    if (stats.eliminated) {
      return {
        accepted: false,
        reason: 'You were eliminated! Next baar aaiye aur padhai karke!',
      };
    }
    if (this.submissions.has(playerId)) {
      return { accepted: false, reason: 'Answer already locked for this question.' };
    }
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      return { accepted: false, reason: 'Invalid option.' };
    }
    if (stats.hiddenOptionsRound === this.currentRoundIndex && stats.hiddenOptions.includes(optionIndex)) {
      return { accepted: false, reason: 'That option was eliminated by 50:50!' };
    }
    if (this.playerStats.size > 1 && this.claimedOptions.has(optionIndex)) {
      const claimer = this.claimedOptions.get(optionIndex);
      return {
        accepted: false,
        reason: `Option already blocked by ${claimer.name}!`,
      };
    }

    const q = this.questions[this.currentRoundIndex];
    const responseTimeMs = Math.max(
      20,
      this.accumulatedActiveMs + (Date.now() - this.questionSegmentStart)
    );
    const isCorrect = optionIndex === q.correctIndex;

    this.submissions.set(playerId, {
      optionIndex,
      responseTimeMs,
      isCorrect,
    });
    this.claimedOptions.set(optionIndex, {
      playerId,
      name: stats.name,
      avatar: stats.avatar,
      responseTimeMs,
    });

    const activePlayers = this.getActivePlayers();
    const isSoloImmediate = this.playerStats.size === 1;
    const allActiveLocked = activePlayers.length > 0 && this.submissions.size >= activePlayers.length;
    const claimedMapObj = {};
    for (const [optIdx, info] of this.claimedOptions.entries()) {
      claimedMapObj[optIdx] = {
        playerId: info.playerId,
        name: info.name,
        avatar: info.avatar,
      };
    }

    this.emit('kbc:player_locked', {
      playerId,
      playerName: stats.name,
      avatar: stats.avatar,
      optionIndex,
      claimedOptions: claimedMapObj,
      lockedPlayerIds: Array.from(this.submissions.keys()),
      totalPlayers: activePlayers.length,
      soloImmediate: isSoloImmediate,
      allLocked: allActiveLocked,
    });

    if (isSoloImmediate) {
      // Playing alone: stop question timer, play lock-check & reveal
      this.beginLockCheck('solo_locked');
    } else if (allActiveLocked) {
      // All active multiplayer players have locked answers: proceed right into lock-check
      this.beginLockCheck('all_locked');
    }

    return {
      accepted: true,
      lockedOption: optionIndex,
      responseTimeMs,
      soloImmediate: isSoloImmediate,
      allLocked: allActiveLocked,
    };
  }

  submitLifeline(playerId, type) {
    if (this.phase !== 'question') {
      return { ok: false, error: 'Lifelines can only be used while the question timer is running!' };
    }
    const stats = this.playerStats.get(playerId);
    if (!stats || stats.eliminated) {
      return { ok: false, error: 'Player cannot use a lifeline right now.' };
    }
    if (this.submissions.has(playerId)) {
      return { ok: false, error: 'Answer already locked for this question!' };
    }
    const allowedTypes = ['fiftyFifty', 'phoneFriend', 'expert', 'audiencePoll'];
    if (!allowedTypes.includes(type)) {
      return { ok: false, error: 'Unknown lifeline.' };
    }
    if (stats.lifelines[type]) {
      return { ok: false, error: 'Lifeline already used in this game!' };
    }

    const q = this.questions[this.currentRoundIndex];
    stats.lifelines[type] = true;

    let result;
    if (type === 'fiftyFifty') {
      const wrongIndices = [0, 1, 2, 3].filter((i) => i !== q.correctIndex);
      const unclaimedWrong = wrongIndices.filter((i) => !this.claimedOptions.has(i));
      const pool = unclaimedWrong.length >= 2 ? unclaimedWrong : wrongIndices;
      const removedIndices = [...pool].sort(() => Math.random() - 0.5).slice(0, 2);
      stats.hiddenOptionsRound = this.currentRoundIndex;
      stats.hiddenOptions = removedIndices;
      result = { type, removedIndices };
    } else if (type === 'phoneFriend') {
      result = {
        type,
        correctIndex: q.correctIndex,
        correctOption: q.options[q.correctIndex],
        correctOptionHi: q.optionsHi[q.correctIndex],
      };
    } else if (type === 'expert') {
      result = {
        type,
        correctIndex: q.correctIndex,
        correctOption: q.options[q.correctIndex],
        correctOptionHi: q.optionsHi[q.correctIndex],
        funFact: q.funFact,
        funFactHi: q.funFactHi,
      };
    } else {
      // Audience Poll: highest percentage bar on real answer, 0% on any 50:50 hidden options
      const hiddenSet =
        stats.hiddenOptionsRound === this.currentRoundIndex
          ? new Set(stats.hiddenOptions)
          : new Set();
      const activeWrongs = [0, 1, 2, 3].filter((i) => i !== q.correctIndex && !hiddenSet.has(i));
      const correctPct = 62 + Math.floor(Math.random() * 15);
      let rem = 100 - correctPct;
      const votes = [0, 0, 0, 0];
      votes[q.correctIndex] = correctPct;
      activeWrongs.forEach((optIdx, idx) => {
        if (idx === activeWrongs.length - 1) {
          votes[optIdx] = rem;
        } else {
          const minLeave = (activeWrongs.length - 1 - idx) * 2;
          const maxTake = Math.max(2, rem - minLeave);
          const share = Math.max(2, Math.floor(Math.random() * maxTake));
          votes[optIdx] = share;
          rem -= share;
        }
      });
      result = {
        type,
        votes,
        correctIndex: q.correctIndex,
      };
    }

    // Multiplayer: keep each player's lifelines & timer completely independent without interrupting others
    if (this.playerStats.size > 1) {
      this.emit('kbc:player_lifeline', {
        roundNumber: this.currentRoundIndex + 1,
        playerId,
        playerName: stats.name,
        type,
        scoreboard: this.getScoreboard(),
      });
      return {
        ok: true,
        independent: true,
        paused: false,
        pauseMs: this.lifelinePauseMs,
        type,
        lifelines: { ...stats.lifelines },
        result,
        ...result,
      };
    }

    // Solo mode: pause timer & audio for 5s lifeline reveal, then resume
    const segElapsed = Math.max(0, Date.now() - this.questionSegmentStart);
    this.accumulatedActiveMs += segElapsed;
    this.activeQuestionRemainingMs = Math.max(1500, this.activeQuestionRemainingMs - segElapsed);

    this.clearAllTimers();
    this.phase = 'lifeline_pause';

    this.pendingLifeline = {
      playerId,
      playerName: stats.name,
      type,
      result,
    };

    const pausedAt = Date.now();
    this.emit('kbc:lifeline_pause', {
      roundNumber: this.currentRoundIndex + 1,
      playerId,
      playerName: stats.name,
      type,
      pauseMs: this.lifelinePauseMs,
      startedAt: pausedAt,
      remainingMs: this.activeQuestionRemainingMs,
      totalMs: this.questionMs,
      scoreboard: this.getScoreboard(),
    });

    this.schedule(() => this.resumeAfterLifeline(), this.lifelinePauseMs);

    return {
      ok: true,
      independent: false,
      type,
      paused: true,
      pauseMs: this.lifelinePauseMs,
      lifelines: { ...stats.lifelines },
      ...result,
    };
  }

  resumeAfterLifeline() {
    if (this.phase !== 'lifeline_pause' || this.destroyed) return;
    this.clearAllTimers();
    this.phase = 'question';
    this.questionSegmentStart = Date.now();

    const pending = this.pendingLifeline;
    this.pendingLifeline = null;

    const q = this.questions[this.currentRoundIndex];
    for (const player of this.getActivePlayers()) {
      if (player.isBot && !this.submissions.has(player.id)) {
        this.scheduleBotAttempt(player, q, this.activeQuestionRemainingMs);
      }
    }

    this.schedule(() => this.beginLockCheck('timeout'), this.activeQuestionRemainingMs);

    this.emit('kbc:lifeline_resume', {
      roundNumber: this.currentRoundIndex + 1,
      playerId: pending?.playerId || null,
      playerName: pending?.playerName || null,
      type: pending?.type || null,
      result: pending?.result || null,
      remainingMs: this.activeQuestionRemainingMs,
      totalMs: this.questionMs,
      resumedAt: this.questionSegmentStart,
      scoreboard: this.getScoreboard(),
    });
  }

  submitQuit(playerId) {
    if (this.phase === 'idle' || this.phase === 'finished') {
      return { ok: false, error: 'Game is not currently active.' };
    }
    const stats = this.playerStats.get(playerId);
    if (!stats) {
      return { ok: false, error: 'Player is not in this match.' };
    }
    if (stats.eliminated) {
      return { ok: false, error: 'You have already finished this match.' };
    }
    if (stats.safePrize <= 0) {
      return {
        ok: false,
        error: 'Cross at least one Safe Padav (₹40,000+) first to quit with a safe prize!',
      };
    }

    stats.score = stats.safePrize;
    stats.prizeLabel = formatRupees(stats.score);
    stats.quitWithSafe = true;
    stats.eliminated = true;

    const slot = this.room.slots.find((s) => s.occupant && s.occupant.id === playerId);
    if (slot && slot.occupant) {
      slot.occupant.score = stats.score;
    }

    const survivors = this.getActivePlayers();
    const survivingHumans = survivors.filter((p) => !p.isBot);
    if (survivors.length === 0 || survivingHumans.length === 0) {
      this.endedByQuit = true;
      this.finishGame();
    } else {
      this.emit('kbc:player_quit', {
        playerId,
        name: stats.name,
        avatar: stats.avatar,
        safePrize: stats.safePrize,
        safePrizeLabel: stats.prizeLabel,
        scoreboard: this.getScoreboard(),
      });
      if (this.phase === 'question' && this.submissions.size >= survivors.length) {
        this.beginLockCheck('all_locked');
      }
    }

    return {
      ok: true,
      safePrize: stats.safePrize,
      safePrizeLabel: stats.prizeLabel,
    };
  }

  beginLockCheck(reason = 'locked') {
    if (this.phase !== 'question') return;
    if (this.submissions.size === 0) {
      this.endRound(reason);
      return;
    }

    const q = this.questions[this.currentRoundIndex];
    if (q.prizeAmount >= MAX_ACHIEVEMENT_RUPEES) {
      this.beginJackpotFinale(reason);
      return;
    }

    this.clearAllTimers();
    this.phase = 'lock_check';
    this.lockCheckStartedAt = Date.now();

    const claimedMapObj = {};
    for (const [optIdx, info] of this.claimedOptions.entries()) {
      claimedMapObj[optIdx] = {
        playerId: info.playerId,
        name: info.name,
        avatar: info.avatar,
      };
    }

    this.emit('kbc:lock_check', {
      roundNumber: this.currentRoundIndex + 1,
      reason,
      checkMs: this.lockCheckMs,
      startedAt: this.lockCheckStartedAt,
      claimedOptions: claimedMapObj,
      lockedPlayerIds: Array.from(this.submissions.keys()),
    });

    this.schedule(() => this.endRound(reason), this.lockCheckMs);
  }

  beginJackpotFinale(reason = 'jackpot_locked') {
    this.clearAllTimers();
    this.phase = 'jackpot_wait';
    this.lastRoundWasJackpotFinale = true;
    this.pendingJackpotReason = reason;

    const q = this.questions[this.currentRoundIndex];
    let winnerEntry = null;
    for (const [pid, sub] of this.submissions.entries()) {
      if (sub.isCorrect) {
        if (!winnerEntry || sub.responseTimeMs < winnerEntry.sub.responseTimeMs) {
          winnerEntry = { pid, sub };
        }
      }
    }
    const hasWinner = Boolean(winnerEntry);
    const winnerStats = winnerEntry ? this.playerStats.get(winnerEntry.pid) : null;

    const claimedMapObj = {};
    for (const [optIdx, info] of this.claimedOptions.entries()) {
      claimedMapObj[optIdx] = {
        playerId: info.playerId,
        name: info.name,
        avatar: info.avatar,
      };
    }

    this.emit('kbc:jackpot_finale', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      isWinner: hasWinner,
      winnerId: winnerStats?.id || null,
      winnerName: winnerStats?.name || null,
      winnerAvatar: winnerStats?.avatar || null,
      prizeAmount: q.prizeAmount,
      prizeLabel: q.prizeLabel,
      revealBeforeEndMs: hasWinner ? 5000 : 0,
      correctIndex: q.correctIndex,
      correctOption: q.options[q.correctIndex],
      correctOptionHi: q.optionsHi[q.correctIndex],
      funFact: q.funFact,
      funFactHi: q.funFactHi,
      claimedOptions: claimedMapObj,
      isSolo: this.playerStats.size === 1,
      scoreboard: this.getScoreboard(),
    });

    const fallbackMs = hasWinner ? this.jackpotWinFallbackMs : this.jackpotLoseFallbackMs;
    this.schedule(() => this.endRound(reason), fallbackMs);
  }

  signalJackpotDone(expectedRound = null) {
    if (this.phase !== 'jackpot_wait') return;
    if (expectedRound && this.currentRoundIndex + 1 !== expectedRound) return;
    this.endRound(this.pendingJackpotReason || 'jackpot_done');
  }

  endRound(endedReason = 'timeout') {
    if (this.phase !== 'question' && this.phase !== 'lock_check' && this.phase !== 'jackpot_wait') {
      return;
    }
    this.clearAllTimers();
    this.phase = 'round_result';

    const q = this.questions[this.currentRoundIndex];
    const activeBeforeRound = this.getActivePlayers();
    const isSoloMatch = this.playerStats.size === 1;

    let fastestCorrectEntry = null;
    for (const [playerId, sub] of this.submissions.entries()) {
      if (sub.isCorrect) {
        if (!fastestCorrectEntry || sub.responseTimeMs < fastestCorrectEntry.sub.responseTimeMs) {
          fastestCorrectEntry = { playerId, sub };
        }
      }
    }

    const winnerId = fastestCorrectEntry ? fastestCorrectEntry.playerId : null;
    const eliminatedThisRound = [];

    for (const player of activeBeforeRound) {
      const playerId = player.id;
      const pStats = this.playerStats.get(playerId);
      const sub = this.submissions.get(playerId);

      if (playerId === winnerId) {
        pStats.wins += 1;
        pStats.score = isSoloMatch
          ? q.prizeAmount
          : Math.min(MAX_ACHIEVEMENT_RUPEES, pStats.score + q.prizeAmount);
        pStats.safePrize = Math.max(pStats.safePrize, getSafeMilestonePrize(pStats.score));
        pStats.prizeLabel = formatRupees(pStats.score);
        pStats.streak += 1;
        pStats.bestStreak = Math.max(pStats.bestStreak, pStats.streak);
        pStats.fastestMs =
          pStats.fastestMs === null
            ? fastestCorrectEntry.sub.responseTimeMs
            : Math.min(pStats.fastestMs, fastestCorrectEntry.sub.responseTimeMs);
      } else {
        pStats.streak = 0;
        if (sub && !sub.isCorrect) {
          pStats.wrongCount += 1;
        }
        if (isSoloMatch && (!sub || !sub.isCorrect)) {
          // In Solo mode, wrong answer OR no answer before timer ends ends the run & locks Safe Padav
          pStats.eliminated = true;
          pStats.score = pStats.safePrize;
          pStats.prizeLabel = formatRupees(pStats.score);
          eliminatedThisRound.push(playerId);
        }
      }

      const slot = this.room.slots.find((s) => s.occupant && s.occupant.id === playerId);
      if (slot && slot.occupant) {
        slot.occupant.score = pStats.score;
      }
    }

    if (winnerId) {
      const wStats = this.playerStats.get(winnerId);
      this.roundWinner = {
        id: wStats.id,
        name: wStats.name,
        avatar: wStats.avatar,
        isBot: wStats.isBot,
        responseTimeMs: fastestCorrectEntry.sub.responseTimeMs,
        prizeWon: q.prizeAmount,
        prizeWonLabel: q.prizeLabel,
        totalPrizeLabel: wStats.prizeLabel,
      };
    } else {
      this.roundWinner = null;
    }

    const survivors = this.getActivePlayers();
    const survivingHumans = survivors.filter((p) => !p.isBot);
    this.endAfterResult = isSoloMatch && (survivors.length === 0 || survivingHumans.length === 0);

    const roundSubmissions = activeBeforeRound
      .map((player) => {
        const sub = this.submissions.get(player.id);
        const pStats = this.playerStats.get(player.id);
        return {
          id: player.id,
          name: player.name,
          avatar: player.avatar,
          isBot: player.isBot,
          optionIndex: sub ? sub.optionIndex : null,
          responseTimeMs: sub ? sub.responseTimeMs : null,
          isCorrect: sub ? sub.isCorrect : false,
          isWinner: player.id === winnerId,
          eliminated: pStats.eliminated,
          finalPrizeLabel: pStats.prizeLabel,
        };
      })
      .sort((a, b) => {
        if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
        if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
        if (a.responseTimeMs !== null && b.responseTimeMs !== null) {
          return a.responseTimeMs - b.responseTimeMs;
        }
        if (a.responseTimeMs !== null) return -1;
        if (b.responseTimeMs !== null) return 1;
        return a.name.localeCompare(b.name);
      });

    this.emit('kbc:round_result', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      endedReason,
      prizeAmount: q.prizeAmount,
      prizeLabel: q.prizeLabel,
      language: this.language,
      correctIndex: q.correctIndex,
      correctOption: q.options[q.correctIndex],
      correctOptionHi: q.optionsHi[q.correctIndex],
      funFact: q.funFact,
      funFactHi: q.funFactHi,
      winner: this.roundWinner,
      eliminatedPlayerIds: eliminatedThisRound,
      matchEndingOnLoss: this.endAfterResult,
      afterJackpotFinale: this.lastRoundWasJackpotFinale,
      roundSubmissions,
      nextDelayMs: this.roundResultFallbackMs,
      scoreboard: this.getScoreboard(),
    });

    this.schedule(() => this.nextRound(), this.roundResultFallbackMs);
  }

  signalResultDone() {
    if (this.phase === 'round_result') {
      this.nextRound();
    }
  }

  advanceNow() {
    if (this.phase === 'round_result') {
      this.nextRound();
    }
  }

  finishGame() {
    this.clearAllTimers();
    this.phase = 'finished';
    this.room.status = 'finished';

    const scoreboard = this.getScoreboard();
    const fastestPlayer =
      [...scoreboard]
        .filter((p) => p.fastestMs !== null)
        .sort((a, b) => a.fastestMs - b.fastestMs)[0] || null;
    const streakPlayer =
      [...scoreboard]
        .filter((p) => p.bestStreak > 0)
        .sort((a, b) => b.bestStreak - a.bestStreak)[0] || null;

    this.emit('kbc:game_over', {
      scoreboard,
      winner: scoreboard[0] || null,
      endedByElimination: this.endAfterResult,
      endedByQuit: this.endedByQuit,
      maxAchievementLabel: '₹7 Crore',
      awards: {
        fastestPlayer,
        streakPlayer,
      },
    });

    if (typeof this.onGameFinished === 'function') {
      this.onGameFinished();
    }
  }
}

module.exports = {
  KbcGameEngine,
  BOT_TIMING_BY_DIFFICULTY,
  MAX_ACHIEVEMENT_RUPEES,
};
