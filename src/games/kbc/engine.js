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

    this.getReadyFallbackMs = timingOverrides.getReadyMs ?? 12000;
    this.readingFallbackMs = timingOverrides.readingFallbackMs ?? 26000;
    this.questionMs =
      timingOverrides.questionMs ?? (Number(room.gameSettings?.secondsPerQuestion) || 15) * 1000;
    this.soloLockDelayMs = timingOverrides.soloLockDelayMs ?? 1700;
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
    // 'idle' | 'get_ready' | 'reading' | 'question' | 'round_result' | 'finished'
    this.phase = 'idle';
    this.questionStartedAt = 0;
    this.submissions = new Map();
    this.claimedOptions = new Map(); // optionIndex -> { playerId, name, avatar, responseTimeMs }
    this.roundWinner = null;
    this.endAfterResult = false;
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

    const q = this.questions[this.currentRoundIndex];
    this.emit('kbc:clock_start', {
      roundNumber: this.currentRoundIndex + 1,
      timeLimitMs: this.questionMs,
      startedAt: this.questionStartedAt,
    });

    for (const player of this.getActivePlayers()) {
      if (player.isBot) {
        this.scheduleBotAttempt(player, q);
      }
    }

    this.schedule(() => this.endRound(), this.questionMs);
  }

  scheduleBotAttempt(bot, question) {
    const profile = BOT_TIMING_BY_DIFFICULTY[bot.botDifficulty] || BOT_TIMING_BY_DIFFICULTY.medium;
    const maxAllowed = Math.max(300, this.questionMs - 400);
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
    if (this.playerStats.size > 1 && this.claimedOptions.has(optionIndex)) {
      const claimer = this.claimedOptions.get(optionIndex);
      return {
        accepted: false,
        reason: `Option already blocked by ${claimer.name}!`,
      };
    }

    const q = this.questions[this.currentRoundIndex];
    const responseTimeMs = Math.max(20, Date.now() - this.questionStartedAt);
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

    const isSoloImmediate = this.playerStats.size === 1;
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
      totalPlayers: this.getActivePlayers().length,
      soloImmediate: isSoloImmediate,
    });

    if (isSoloImmediate) {
      // Playing alone: stop the countdown timer and proceed to reveal after lock voice
      this.clearAllTimers();
      this.schedule(() => this.endRound('solo_locked'), this.soloLockDelayMs);
    }

    return { accepted: true, lockedOption: optionIndex, responseTimeMs, soloImmediate: isSoloImmediate };
  }

  endRound(endedReason = 'timeout') {
    if (this.phase !== 'question') return;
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
          if (isSoloMatch) {
            // In Solo mode, wrong answer ends run & drops payout to highest Safe Padav
            pStats.eliminated = true;
            pStats.score = pStats.safePrize;
            pStats.prizeLabel = formatRupees(pStats.score);
            eliminatedThisRound.push(playerId);
          }
          // In Multiplayer mode, players are NOT eliminated — they keep playing & whoever wins most ₹ wins!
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
