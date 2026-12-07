const { selectQuestions } = require('./questions');

const BOT_TIMING_BY_DIFFICULTY = {
  easy: { minMs: 5200, maxMs: 9500, accuracy: 0.65 },
  medium: { minMs: 2800, maxMs: 6200, accuracy: 0.82 },
  smart: { minMs: 1400, maxMs: 3600, accuracy: 0.94 },
};

class KbcGameEngine {
  constructor({ room, emit, onGameFinished, timingOverrides = {} }) {
    this.room = room;
    this.emit = emit;
    this.onGameFinished = onGameFinished;

    this.getReadyMs = timingOverrides.getReadyMs ?? 2400;
    this.questionMs =
      timingOverrides.questionMs ?? (Number(room.gameSettings?.secondsPerQuestion) || 15) * 1000;
    this.roundResultMs = timingOverrides.roundResultMs ?? 4200;

    const requestedRounds = Number(room.gameSettings?.rounds) || 10;
    this.questions = selectQuestions({
      category: room.gameSettings?.category || 'all',
      difficulty: room.gameSettings?.difficulty || 'mixed',
      count: requestedRounds,
    });

    this.currentRoundIndex = -1;
    this.phase = 'idle'; // 'get_ready' | 'question' | 'round_result' | 'finished'
    this.questionStartedAt = 0;
    this.lockedPlayerIds = new Set();
    this.roundWinner = null;
    this.timers = new Set();
    this.destroyed = false;

    // Initialize per-player KBC stats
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
          streak: 0,
          bestStreak: 0,
          fastestMs: null,
          wrongCount: 0,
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
      if (a.fastestMs !== null && b.fastestMs !== null) return a.fastestMs - b.fastestMs;
      if (a.fastestMs !== null) return -1;
      if (b.fastestMs !== null) return 1;
      return a.name.localeCompare(b.name);
    });
  }

  getActivePlayers() {
    return this.room.slots
      .filter((s) => s.occupant && this.playerStats.has(s.occupant.id))
      .map((s) => s.occupant);
  }

  nextRound() {
    this.clearAllTimers();
    this.currentRoundIndex += 1;

    if (this.currentRoundIndex >= this.questions.length) {
      this.finishGame();
      return;
    }

    this.phase = 'get_ready';
    this.lockedPlayerIds.clear();
    this.roundWinner = null;

    const q = this.questions[this.currentRoundIndex];
    this.emit('kbc:get_ready', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      category: q.category,
      difficulty: q.difficulty,
      delayMs: this.getReadyMs,
      scoreboard: this.getScoreboard(),
    });

    this.schedule(() => this.startQuestion(), this.getReadyMs);
  }

  startQuestion() {
    this.clearAllTimers();
    this.phase = 'question';
    this.questionStartedAt = Date.now();

    const q = this.questions[this.currentRoundIndex];
    this.emit('kbc:question', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      question: q.question,
      options: q.options,
      timeLimitMs: this.questionMs,
      startedAt: this.questionStartedAt,
      scoreboard: this.getScoreboard(),
    });

    // Schedule AI bot guesses
    for (const player of this.getActivePlayers()) {
      if (player.isBot) {
        this.scheduleBotAttempt(player, q);
      }
    }

    // Question timeout
    this.schedule(() => this.endRound({ reason: 'timeout' }), this.questionMs);
  }

  scheduleBotAttempt(bot, question) {
    const profile = BOT_TIMING_BY_DIFFICULTY[bot.botDifficulty] || BOT_TIMING_BY_DIFFICULTY.medium;
    const delay =
      profile.minMs + Math.floor(Math.random() * Math.max(200, profile.maxMs - profile.minMs));

    if (delay >= this.questionMs - 250) return;

    this.schedule(() => {
      if (this.phase !== 'question') return;
      const picksCorrect = Math.random() < profile.accuracy;
      let chosenIndex = question.correctIndex;
      if (!picksCorrect) {
        const wrongIndices = [0, 1, 2, 3].filter((i) => i !== question.correctIndex);
        chosenIndex = wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
      }
      this.submitAnswer(bot.id, chosenIndex);
    }, delay);
  }

  submitAnswer(playerId, optionIndex) {
    if (this.phase !== 'question') {
      return { accepted: false, reason: 'Question is not active.' };
    }
    if (!this.playerStats.has(playerId)) {
      return { accepted: false, reason: 'Player is not in this match.' };
    }
    if (this.lockedPlayerIds.has(playerId)) {
      return { accepted: false, reason: 'Already locked out for this question.' };
    }
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      return { accepted: false, reason: 'Invalid option.' };
    }

    const q = this.questions[this.currentRoundIndex];
    const stats = this.playerStats.get(playerId);

    if (optionIndex === q.correctIndex) {
      const responseTimeMs = Math.max(50, Date.now() - this.questionStartedAt);

      // Update winner stats; reset streaks for everyone else
      for (const [id, pStats] of this.playerStats.entries()) {
        if (id === playerId) {
          pStats.score += 1;
          pStats.streak += 1;
          pStats.bestStreak = Math.max(pStats.bestStreak, pStats.streak);
          pStats.fastestMs =
            pStats.fastestMs === null ? responseTimeMs : Math.min(pStats.fastestMs, responseTimeMs);
        } else {
          pStats.streak = 0;
        }
      }

      // Sync room slot score
      const slot = this.room.slots.find((s) => s.occupant && s.occupant.id === playerId);
      if (slot && slot.occupant) slot.occupant.score = stats.score;

      this.roundWinner = {
        id: stats.id,
        name: stats.name,
        avatar: stats.avatar,
        isBot: stats.isBot,
        responseTimeMs,
      };

      this.endRound({ reason: 'answered' });
      return { accepted: true, correct: true, responseTimeMs };
    }

    // Wrong guess: lock this player out for the remainder of the question
    this.lockedPlayerIds.add(playerId);
    stats.wrongCount += 1;
    stats.streak = 0;

    this.emit('kbc:wrong_attempt', {
      playerId,
      playerName: stats.name,
      avatar: stats.avatar,
      lockedPlayerIds: Array.from(this.lockedPlayerIds),
    });

    const activePlayers = this.getActivePlayers();
    const everyoneLocked = activePlayers.every((p) => this.lockedPlayerIds.has(p.id));
    if (everyoneLocked) {
      this.endRound({ reason: 'all_wrong' });
    }

    return { accepted: true, correct: false };
  }

  endRound({ reason }) {
    if (this.phase !== 'question') return;
    this.clearAllTimers();
    this.phase = 'round_result';

    const q = this.questions[this.currentRoundIndex];
    if (!this.roundWinner) {
      for (const pStats of this.playerStats.values()) {
        pStats.streak = 0;
      }
    }

    this.emit('kbc:round_result', {
      roundNumber: this.currentRoundIndex + 1,
      totalRounds: this.questions.length,
      reason, // 'answered' | 'timeout' | 'all_wrong'
      correctIndex: q.correctIndex,
      correctOption: q.options[q.correctIndex],
      funFact: q.funFact,
      winner: this.roundWinner,
      nextDelayMs: this.roundResultMs,
      scoreboard: this.getScoreboard(),
    });

    this.schedule(() => this.nextRound(), this.roundResultMs);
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
    const fastestPlayer = [...scoreboard]
      .filter((p) => p.fastestMs !== null)
      .sort((a, b) => a.fastestMs - b.fastestMs)[0] || null;
    const streakPlayer = [...scoreboard]
      .filter((p) => p.bestStreak > 0)
      .sort((a, b) => b.bestStreak - a.bestStreak)[0] || null;

    this.emit('kbc:game_over', {
      scoreboard,
      winner: scoreboard[0] || null,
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
};
