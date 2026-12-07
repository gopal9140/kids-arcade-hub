const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { symbol: board[a], line };
    }
  }
  return null;
}

class TikTakEngine {
  constructor({ room, emit, onGameFinished, timingOverrides = {} }) {
    this.room = room;
    this.emit = emit;
    this.onGameFinished = onGameFinished;

    this.totalRounds = Math.max(1, Math.min(7, Number(room.gameSettings?.rounds) || 3));
    const rawTurnSec = room.gameSettings?.turnSeconds;
    this.turnSeconds = rawTurnSec === 0 ? 0 : Math.max(5, Math.min(60, Number(rawTurnSec) || 15));

    this.roundResultMs = timingOverrides.roundResultMs ?? 2400;
    this.botThinkMinMs = timingOverrides.botThinkMinMs ?? 450;
    this.botThinkMaxMs = timingOverrides.botThinkMaxMs ?? 950;

    const occupants = room.slots
      .map((s) => s.occupant)
      .filter(Boolean)
      .slice(0, 2);

    const occ0Sym = occupants[0]?.symbol;
    const occ1Sym = occupants[1]?.symbol;
    let sym0 = 'X';
    let sym1 = 'O';
    if (occ0Sym === 'O' && occ1Sym !== 'O') {
      sym0 = 'O';
      sym1 = 'X';
    } else if (occ1Sym === 'X' && occ0Sym !== 'X') {
      sym0 = 'O';
      sym1 = 'X';
    } else if (occ0Sym === 'O' && occ1Sym === 'X') {
      sym0 = 'O';
      sym1 = 'X';
    }
    const resolvedSymbols = [sym0, sym1];

    this.players = occupants.map((occ, idx) => ({
      id: occ.id,
      name: occ.name,
      avatar: occ.avatar,
      isBot: Boolean(occ.isBot),
      isLocal: Boolean(occ.isLocal),
      botDifficulty: occ.botDifficulty || 'medium',
      symbol: resolvedSymbols[idx] || (idx === 0 ? 'X' : 'O'),
      score: 0,
      wins: 0,
    }));

    for (const slot of room.slots) {
      if (slot.occupant) slot.occupant.score = 0;
    }

    this.currentRoundNumber = 0;
    this.phase = 'idle'; // 'playing' | 'round_result' | 'finished'
    this.board = Array(9).fill(null);
    this.currentTurnIndex = 0;
    this.turnStartedAt = 0;
    this.lastMove = null;
    this.roundWinnerId = null;
    this.roundDraw = false;
    this.winningLine = null;
    this.moveCount = 0;

    this.timers = new Set();
    this.destroyed = false;
  }

  schedule(fn, ms) {
    if (this.destroyed) return null;
    const tid = setTimeout(() => {
      this.timers.delete(tid);
      if (!this.destroyed) fn();
    }, ms);
    this.timers.add(tid);
    return tid;
  }

  clearAllTimers() {
    for (const tid of this.timers) {
      clearTimeout(tid);
    }
    this.timers.clear();
  }

  start() {
    this.room.status = 'playing';
    this.currentRoundNumber = 0;
    this.startNextRound();
  }

  startNextRound() {
    if (this.destroyed) return;
    this.clearAllTimers();

    if (this.currentRoundNumber >= this.totalRounds) {
      this.finishMatch();
      return;
    }

    this.currentRoundNumber += 1;
    this.phase = 'playing';
    this.board = Array(9).fill(null);
    this.lastMove = null;
    this.roundWinnerId = null;
    this.roundDraw = false;
    this.winningLine = null;
    this.moveCount = 0;

    // X moves first on odd rounds (1, 3, ...), O moves first on even rounds (2, 4, ...)
    const starterSymbol = this.currentRoundNumber % 2 === 1 ? 'X' : 'O';
    const starterIdx = this.players.findIndex((p) => p.symbol === starterSymbol);
    this.currentTurnIndex = starterIdx !== -1 ? starterIdx : 0;
    this.beginTurn();
  }

  beginTurn() {
    if (this.destroyed || this.phase !== 'playing') return;
    this.clearAllTimers();
    this.turnStartedAt = Date.now();
    this.emitState();

    const currentPlayer = this.players[this.currentTurnIndex];
    if (currentPlayer && currentPlayer.isBot) {
      const span = Math.max(40, this.botThinkMaxMs - this.botThinkMinMs);
      const delay = this.botThinkMinMs + Math.floor(Math.random() * span);
      this.schedule(() => {
        if (this.phase === 'playing' && this.players[this.currentTurnIndex]?.id === currentPlayer.id) {
          const cellIndex = this.chooseBotCell(currentPlayer);
          if (cellIndex !== null) {
            this.submitMove(currentPlayer.id, cellIndex);
          }
        }
      }, delay);
      return;
    }

    if (this.turnSeconds > 0) {
      const limitMs = this.turnSeconds * 1000;
      this.schedule(() => {
        if (this.phase !== 'playing') return;
        const active = this.players[this.currentTurnIndex];
        if (!active) return;
        const fallbackCell = this.pickRandomEmptyCell();
        if (fallbackCell !== null) {
          this.submitMove(active.id, fallbackCell, { timedOutAuto: true });
        }
      }, limitMs);
    }
  }

  getEmptyCells() {
    const empty = [];
    for (let i = 0; i < 9; i++) {
      if (this.board[i] === null) empty.push(i);
    }
    return empty;
  }

  pickRandomEmptyCell() {
    const empty = this.getEmptyCells();
    if (empty.length === 0) return null;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  chooseBotCell(botPlayer) {
    const empty = this.getEmptyCells();
    if (empty.length === 0) return null;

    const mySym = botPlayer.symbol;
    const oppSym = mySym === 'X' ? 'O' : 'X';
    const diff = botPlayer.botDifficulty || 'medium';

    if (diff === 'easy' && Math.random() < 0.65) {
      return empty[Math.floor(Math.random() * empty.length)];
    }

    // 1. Take immediate winning cell
    for (const idx of empty) {
      const sim = [...this.board];
      sim[idx] = mySym;
      if (checkWinner(sim)?.symbol === mySym) return idx;
    }

    // 2. Block opponent's immediate winning cell
    if (diff === 'smart' || Math.random() < 0.85) {
      for (const idx of empty) {
        const sim = [...this.board];
        sim[idx] = oppSym;
        if (checkWinner(sim)?.symbol === oppSym) return idx;
      }
    }

    // 3. Center or corners for medium/smart
    if (diff === 'smart' || Math.random() < 0.65) {
      if (this.board[4] === null) return 4;
      const corners = [0, 2, 6, 8].filter((c) => this.board[c] === null);
      if (corners.length > 0) {
        return corners[Math.floor(Math.random() * corners.length)];
      }
    }

    return empty[Math.floor(Math.random() * empty.length)];
  }

  submitMove(actorId, cellIndex, { isHostOverrideForLocal = false, timedOutAuto = false } = {}) {
    if (this.phase !== 'playing') {
      return { accepted: false, reason: 'Round is not active.' };
    }
    const activePlayer = this.players[this.currentTurnIndex];
    if (!activePlayer) {
      return { accepted: false, reason: 'No active player.' };
    }

    const authorized =
      activePlayer.id === actorId || (isHostOverrideForLocal && activePlayer.isLocal);
    if (!authorized) {
      return { accepted: false, reason: `Wait! It is ${activePlayer.name}'s turn.` };
    }

    if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
      return { accepted: false, reason: 'Invalid board cell.' };
    }
    if (this.board[cellIndex] !== null) {
      return { accepted: false, reason: 'That square is already occupied!' };
    }

    const sym = activePlayer.symbol;
    this.board[cellIndex] = sym;
    this.moveCount += 1;
    this.lastMove = {
      cellIndex,
      symbol: sym,
      playerId: activePlayer.id,
      timedOutAuto,
    };

    const win = checkWinner(this.board);
    if (win) {
      this.clearAllTimers();
      this.phase = 'round_result';
      this.roundWinnerId = activePlayer.id;
      this.roundDraw = false;
      this.winningLine = win.line;
      activePlayer.wins += 1;
      activePlayer.score += 1;

      const slot = this.room.slots.find((s) => s.occupant && s.occupant.id === activePlayer.id);
      if (slot && slot.occupant) {
        slot.occupant.score = activePlayer.score;
      }

      this.emitState();
      this.schedule(() => this.startNextRound(), this.roundResultMs);
      return { accepted: true, winnerId: activePlayer.id };
    }

    const isBoardFull = this.board.every((cell) => cell !== null);
    if (isBoardFull) {
      this.clearAllTimers();
      this.phase = 'round_result';
      this.roundWinnerId = null;
      this.roundDraw = true;
      this.winningLine = null;
      this.emitState();
      this.schedule(() => this.startNextRound(), this.roundResultMs);
      return { accepted: true, draw: true };
    }

    this.currentTurnIndex = (this.currentTurnIndex + 1) % this.players.length;
    this.beginTurn();
    return { accepted: true };
  }

  advanceNow() {
    if (this.phase === 'round_result') {
      this.startNextRound();
    }
  }

  finishMatch() {
    if (this.destroyed) return;
    this.clearAllTimers();
    this.phase = 'finished';
    this.room.status = 'finished';

    const sorted = [...this.players].sort((a, b) => b.score - a.score);
    const isTie = sorted.length >= 2 && sorted[0].score === sorted[1].score;
    const winner = isTie ? null : sorted[0] || null;

    this.emit('tt:game_over', {
      winner,
      isTie,
      roundsPlayed: this.currentRoundNumber,
      scoreboard: sorted,
    });

    if (typeof this.onGameFinished === 'function') {
      this.onGameFinished();
    }
  }

  getStateSnapshot() {
    const activePlayer = this.players[this.currentTurnIndex] || null;
    const activeSym = activePlayer ? activePlayer.symbol : null;

    return {
      roundNumber: this.currentRoundNumber,
      totalRounds: this.totalRounds,
      turnSeconds: this.turnSeconds,
      phase: this.phase,
      board: [...this.board],
      players: this.players.map((p) => ({ ...p })),
      currentTurnPlayerId: activePlayer ? activePlayer.id : null,
      currentTurnSymbol: activeSym,
      turnStartedAt: this.turnStartedAt,
      turnLimitMs: this.turnSeconds > 0 ? this.turnSeconds * 1000 : 0,
      lastMove: this.lastMove,
      roundWinnerId: this.roundWinnerId,
      roundDraw: this.roundDraw,
      winningLine: this.winningLine,
      moveCount: this.moveCount,
    };
  }

  emitState() {
    this.emit('tt:state', this.getStateSnapshot());
  }

  destroy() {
    this.destroyed = true;
    this.clearAllTimers();
  }
}

module.exports = {
  TikTakEngine,
  checkWinner,
  WIN_LINES,
};
