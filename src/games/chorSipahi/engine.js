const ROLES = {
  raja: { key: 'raja', label: 'Raja', labelHi: 'राजा', icon: '👑', points: 1000 },
  mantri: { key: 'mantri', label: 'Mantri', labelHi: 'मंत्री', icon: '📜', points: 800 },
  sipahi: { key: 'sipahi', label: 'Sipahi', labelHi: 'सिपाही', icon: '🛡️', points: 500 },
  chor: { key: 'chor', label: 'Chor', labelHi: 'चोर', icon: '🥷', points: 0 },
};

const ROLE_KEYS = ['raja', 'mantri', 'sipahi', 'chor'];

const BLUFF_PRESETS = {
  innocent: { text: '😇 Main Sipahi hoon, sach mein!', textHi: '😇 मैं सिपाही हूँ, सच में!' },
  pointing: { text: '👉 Dusra wala pakka Chor hai!', textHi: '👉 दूसरा वाला पक्का चोर है!' },
  nervous: { text: '🤔 Mujh par shaq mat karo!', textHi: '🤔 मुझ पर शक मत करो!' },
  hurry: { text: '⏱️ Jaldi pakdo Mantri ji!', textHi: '⏱️ जल्दी पकड़ो मंत्री जी!' },
};

const BOT_MANTRI_ACCURACY = {
  easy: 0.5,
  medium: 0.65,
  smart: 0.8,
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

class ChorSipahiEngine {
  constructor({ room, emitToRoom, emitToPlayer, onGameFinished, timingOverrides = {} }) {
    this.room = room;
    this.emitToRoom = emitToRoom;
    this.emitToPlayer = emitToPlayer || (() => {});
    this.onGameFinished = onGameFinished;

    this.dealingMs = timingOverrides.dealingMs ?? 2400;
    this.rajaAutoMs = timingOverrides.rajaAutoMs ?? 9000;
    this.guessMs =
      timingOverrides.guessMs ?? (Number(room.gameSettings?.guessSeconds) || 20) * 1000;
    this.roundResultMs = timingOverrides.roundResultMs ?? 5500;
    this.botActionMinMs = timingOverrides.botActionMinMs ?? 1600;
    this.botActionMaxMs = timingOverrides.botActionMaxMs ?? 3600;

    this.totalRounds = Math.max(1, Math.min(15, Number(room.gameSettings?.rounds) || 5));
    this.currentRound = 0;
    this.phase = 'idle'; // 'dealing' | 'raja_reveal' | 'mantri_guess' | 'round_result' | 'finished'
    this.assignments = new Map(); // playerId -> roleKey
    this.suspectIds = [];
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
          botDifficulty: slot.occupant.botDifficulty || 'medium',
          score: 0,
          rajaCount: 0,
          chorCaughtCount: 0,
          chorEscapedCount: 0,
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
    for (const id of this.timers) clearTimeout(id);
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

  getParticipants() {
    return this.room.slots
      .filter((s) => s.occupant && this.playerStats.has(s.occupant.id))
      .map((s) => s.occupant);
  }

  getScoreboard() {
    return Array.from(this.playerStats.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.chorCaughtCount !== a.chorCaughtCount) return b.chorCaughtCount - a.chorCaughtCount;
      return a.name.localeCompare(b.name);
    });
  }

  findPlayerByRole(roleKey) {
    for (const [playerId, rKey] of this.assignments.entries()) {
      if (rKey === roleKey) return playerId;
    }
    return null;
  }

  nextRound() {
    this.clearAllTimers();
    this.currentRound += 1;

    if (this.currentRound > this.totalRounds) {
      this.finishGame();
      return;
    }

    const participants = this.getParticipants();
    if (participants.length !== 4) {
      this.finishGame();
      return;
    }

    this.phase = 'dealing';
    this.assignments.clear();

    const shuffledRoles = shuffleArray(ROLE_KEYS);
    participants.forEach((p, idx) => {
      const roleKey = shuffledRoles[idx];
      this.assignments.set(p.id, roleKey);
      if (roleKey === 'raja') {
        const st = this.playerStats.get(p.id);
        if (st) st.rajaCount += 1;
      }
    });

    this.emitToRoom('cs:dealing', {
      roundNumber: this.currentRound,
      totalRounds: this.totalRounds,
      scoreboard: this.getScoreboard(),
      delayMs: this.dealingMs,
    });

    // Deliver each player's secret chit privately ONLY to their socket
    for (const p of participants) {
      if (!p.isBot) {
        const roleKey = this.assignments.get(p.id);
        this.emitToPlayer(p.id, 'cs:your_chit', {
          roundNumber: this.currentRound,
          roleKey,
          role: ROLES[roleKey],
        });
      }
    }

    this.schedule(() => this.startRajaRevealPhase(), this.dealingMs);
  }

  startRajaRevealPhase() {
    this.clearAllTimers();
    this.phase = 'raja_reveal';

    const rajaId = this.findPlayerByRole('raja');
    const rajaStats = this.playerStats.get(rajaId);

    this.emitToRoom('cs:raja_phase', {
      roundNumber: this.currentRound,
      totalRounds: this.totalRounds,
      rajaId,
      scoreboard: this.getScoreboard(),
    });

    if (rajaStats && rajaStats.isBot) {
      const delay = Math.min(this.botActionMinMs, Math.max(40, this.rajaAutoMs - 50));
      this.schedule(() => this.declareRaja(rajaId), delay);
    }

    // Safety fallback if human Raja doesn't click
    this.schedule(() => {
      if (this.phase === 'raja_reveal') {
        this.declareRaja(rajaId);
      }
    }, this.rajaAutoMs);
  }

  declareRaja(playerId) {
    if (this.phase !== 'raja_reveal') {
      return { accepted: false, reason: 'Not in Raja reveal phase.' };
    }
    const rajaId = this.findPlayerByRole('raja');
    if (playerId !== rajaId) {
      return { accepted: false, reason: 'Only the Raja can reveal!' };
    }

    this.startMantriGuessPhase();
    return { accepted: true };
  }

  startMantriGuessPhase() {
    this.clearAllTimers();
    this.phase = 'mantri_guess';

    const rajaId = this.findPlayerByRole('raja');
    const mantriId = this.findPlayerByRole('mantri');
    const sipahiId = this.findPlayerByRole('sipahi');
    const chorId = this.findPlayerByRole('chor');

    // Shuffle the 2 mystery suspects so position never leaks Chor
    this.suspectIds = shuffleArray([sipahiId, chorId]);
    const startedAt = Date.now();

    this.emitToRoom('cs:mantri_phase', {
      roundNumber: this.currentRound,
      totalRounds: this.totalRounds,
      rajaId,
      mantriId,
      suspectIds: this.suspectIds,
      timeLimitMs: this.guessMs,
      startedAt,
      scoreboard: this.getScoreboard(),
    });

    // AI suspects send playful bluffs
    for (const sId of this.suspectIds) {
      const st = this.playerStats.get(sId);
      if (st && st.isBot) {
        const bluffKeys = Object.keys(BLUFF_PRESETS);
        const key = bluffKeys[Math.floor(Math.random() * bluffKeys.length)];
        const bluffDelay = Math.min(900, Math.max(40, Math.floor(this.guessMs * 0.2)));
        this.schedule(() => {
          if (this.phase === 'mantri_guess') {
            this.sendBluff(sId, key);
          }
        }, bluffDelay);
      }
    }

    const mantriStats = this.playerStats.get(mantriId);
    if (mantriStats && mantriStats.isBot) {
      const acc = BOT_MANTRI_ACCURACY[mantriStats.botDifficulty] || BOT_MANTRI_ACCURACY.medium;
      const delay = Math.min(
        Math.max(40, this.guessMs - 200),
        this.botActionMinMs +
          Math.floor(Math.random() * Math.max(50, this.botActionMaxMs - this.botActionMinMs))
      );
      this.schedule(() => {
        if (this.phase !== 'mantri_guess') return;
        const guessCorrect = Math.random() < acc;
        const chosen = guessCorrect ? chorId : sipahiId;
        this.submitGuess(mantriId, chosen);
      }, delay);
    }

    this.schedule(() => {
      if (this.phase === 'mantri_guess') {
        this.resolveRound(null, 'timeout');
      }
    }, this.guessMs);
  }

  sendBluff(playerId, presetKey) {
    if (this.phase !== 'mantri_guess' && this.phase !== 'raja_reveal') return;
    const preset = BLUFF_PRESETS[presetKey];
    const st = this.playerStats.get(playerId);
    if (!preset || !st) return;

    this.emitToRoom('cs:bluff', {
      playerId,
      name: st.name,
      avatar: st.avatar,
      text: preset.text,
      textHi: preset.textHi,
    });
  }

  submitGuess(playerId, suspectId) {
    if (this.phase !== 'mantri_guess') {
      return { accepted: false, reason: 'Guessing is not active right now.' };
    }
    const mantriId = this.findPlayerByRole('mantri');
    if (playerId !== mantriId) {
      return { accepted: false, reason: 'Only the Mantri can catch the Chor!' };
    }
    if (!this.suspectIds.includes(suspectId)) {
      return { accepted: false, reason: 'Pick one of the two mystery suspects!' };
    }

    this.resolveRound(suspectId, 'guessed');
    return { accepted: true };
  }

  resolveRound(guessedId, reason) {
    if (this.phase !== 'mantri_guess') return;
    this.clearAllTimers();
    this.phase = 'round_result';

    const rajaId = this.findPlayerByRole('raja');
    const mantriId = this.findPlayerByRole('mantri');
    const sipahiId = this.findPlayerByRole('sipahi');
    const chorId = this.findPlayerByRole('chor');

    const caught = guessedId === chorId;
    const roundPoints = new Map();

    roundPoints.set(rajaId, ROLES.raja.points);
    roundPoints.set(sipahiId, ROLES.sipahi.points);

    if (caught) {
      roundPoints.set(mantriId, ROLES.mantri.points);
      roundPoints.set(chorId, 0);
      const mStats = this.playerStats.get(mantriId);
      if (mStats) mStats.chorCaughtCount += 1;
    } else {
      // Classic steal: Chor steals Mantri's 800 points!
      roundPoints.set(mantriId, 0);
      roundPoints.set(chorId, ROLES.mantri.points);
      const cStats = this.playerStats.get(chorId);
      if (cStats) cStats.chorEscapedCount += 1;
    }

    for (const [playerId, delta] of roundPoints.entries()) {
      const pStats = this.playerStats.get(playerId);
      if (pStats) pStats.score += delta;
      const slot = this.room.slots.find((s) => s.occupant && s.occupant.id === playerId);
      if (slot && slot.occupant && pStats) {
        slot.occupant.score = pStats.score;
      }
    }

    const reveals = this.getParticipants().map((p) => {
      const roleKey = this.assignments.get(p.id);
      const pStats = this.playerStats.get(p.id);
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        isBot: p.isBot,
        roleKey,
        role: ROLES[roleKey],
        deltaPoints: roundPoints.get(p.id) || 0,
        totalScore: pStats ? pStats.score : 0,
        wasGuessed: p.id === guessedId,
      };
    });

    this.emitToRoom('cs:round_result', {
      roundNumber: this.currentRound,
      totalRounds: this.totalRounds,
      reason, // 'guessed' | 'timeout'
      caught,
      guessedId,
      rajaId,
      mantriId,
      sipahiId,
      chorId,
      reveals,
      scoreboard: this.getScoreboard(),
      nextDelayMs: this.roundResultMs,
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
    const bestDetective =
      [...scoreboard]
        .filter((p) => p.chorCaughtCount > 0)
        .sort((a, b) => b.chorCaughtCount - a.chorCaughtCount)[0] || null;
    const sneakiestChor =
      [...scoreboard]
        .filter((p) => p.chorEscapedCount > 0)
        .sort((a, b) => b.chorEscapedCount - a.chorEscapedCount)[0] || null;

    this.emitToRoom('cs:game_over', {
      scoreboard,
      winner: scoreboard[0] || null,
      awards: {
        bestDetective,
        sneakiestChor,
      },
    });

    if (typeof this.onGameFinished === 'function') {
      this.onGameFinished();
    }
  }
}

module.exports = {
  ChorSipahiEngine,
  ROLES,
  BLUFF_PRESETS,
};
