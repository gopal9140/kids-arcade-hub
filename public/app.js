const AVATARS = ['🦁', '🐼', '🦊', '🐸', '🦄', '🐙', '🐯', '🐨'];
const REACTIONS = ['🎉', '⚡', '🤔', '👏', '😂', '🔥', '👑', '💡'];
const LETTERS = ['A', 'B', 'C', 'D'];
const CLOCK_CIRCUMFERENCE = 2 * Math.PI * 52; // ~326.73 for r=52

const state = {
  socket: null,
  playerId: null,
  games: [],
  selectedHomeGameId: 'kbc',
  selectedAvatar: AVATARS[0],
  room: null,
  timerInterval: null,
  lastTickSec: null,
  myLockedOption: null,
  latestScoreboard: [],
  latestLockedIds: new Set(),
};

const els = {
  homeScreen: document.getElementById('homeScreen'),
  lobbyScreen: document.getElementById('lobbyScreen'),
  kbcScreen: document.getElementById('kbcScreen'),
  podiumScreen: document.getElementById('podiumScreen'),
  toastBanner: document.getElementById('toastBanner'),
  voiceToggleBtn: document.getElementById('voiceToggleBtn'),
  soundToggleBtn: document.getElementById('soundToggleBtn'),
  leaveRoomBtn: document.getElementById('leaveRoomBtn'),

  playerNameInput: document.getElementById('playerNameInput'),
  avatarPicker: document.getElementById('avatarPicker'),
  homeGameMenu: document.getElementById('homeGameMenu'),
  quickBotsCount: document.getElementById('quickBotsCount'),
  quickBotDiff: document.getElementById('quickBotDiff'),
  quickPlayBtn: document.getElementById('quickPlayBtn'),
  createRoomBtn: document.getElementById('createRoomBtn'),
  joinCodeInput: document.getElementById('joinCodeInput'),
  joinRoomBtn: document.getElementById('joinRoomBtn'),

  lobbyGameBadge: document.getElementById('lobbyGameBadge'),
  lobbyTitle: document.getElementById('lobbyTitle'),
  lobbySubtitle: document.getElementById('lobbySubtitle'),
  lobbyRoomCode: document.getElementById('lobbyRoomCode'),
  copyCodeBtn: document.getElementById('copyCodeBtn'),
  botToolbar: document.getElementById('botToolbar'),
  lobbyBotDiff: document.getElementById('lobbyBotDiff'),
  fillBotsBtn: document.getElementById('fillBotsBtn'),
  slotsGrid: document.getElementById('slotsGrid'),
  lobbyGameSwitcher: document.getElementById('lobbyGameSwitcher'),
  kbcSettingsCard: document.getElementById('kbcSettingsCard'),
  settingDifficulty: document.getElementById('settingDifficulty'),
  settingCategory: document.getElementById('settingCategory'),
  settingRounds: document.getElementById('settingRounds'),
  settingSeconds: document.getElementById('settingSeconds'),
  startStatusText: document.getElementById('startStatusText'),
  startGameBtn: document.getElementById('startGameBtn'),

  kbcRoundBadge: document.getElementById('kbcRoundBadge'),
  kbcCatBadge: document.getElementById('kbcCatBadge'),
  kbcDiffBadge: document.getElementById('kbcDiffBadge'),
  kbcClockArc: document.getElementById('kbcClockArc'),
  kbcTimerText: document.getElementById('kbcTimerText'),
  kbcScoreboard: document.getElementById('kbcScoreboard'),
  kbcReadyPanel: document.getElementById('kbcReadyPanel'),
  kbcReadyTitle: document.getElementById('kbcReadyTitle'),
  kbcQuestionPanel: document.getElementById('kbcQuestionPanel'),
  kbcHostStatus: document.getElementById('kbcHostStatus'),
  kbcQuestionText: document.getElementById('kbcQuestionText'),
  kbcLockStatusBanner: document.getElementById('kbcLockStatusBanner'),
  kbcOptionsGrid: document.getElementById('kbcOptionsGrid'),
  kbcResultPanel: document.getElementById('kbcResultPanel'),
  kbcResultEmoji: document.getElementById('kbcResultEmoji'),
  kbcResultHeadline: document.getElementById('kbcResultHeadline'),
  kbcCorrectAnswerLine: document.getElementById('kbcCorrectAnswerLine'),
  kbcRoundBreakdown: document.getElementById('kbcRoundBreakdown'),
  kbcFunFact: document.getElementById('kbcFunFact'),
  kbcNextBtn: document.getElementById('kbcNextBtn'),
  reactionButtons: document.getElementById('reactionButtons'),
  reactionFeed: document.getElementById('reactionFeed'),

  podiumTitle: document.getElementById('podiumTitle'),
  podiumSubtitle: document.getElementById('podiumSubtitle'),
  podiumStandings: document.getElementById('podiumStandings'),
  podiumAwards: document.getElementById('podiumAwards'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  backToLobbyBtn: document.getElementById('backToLobbyBtn'),
  waitingHostNote: document.getElementById('waitingHostNote'),
  confettiCanvas: document.getElementById('confettiCanvas'),
};

function showToast(message, isError = false) {
  els.toastBanner.textContent = message;
  els.toastBanner.className = `toast ${isError ? 'error' : ''}`;
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => {
    els.toastBanner.classList.add('hidden');
  }, 3000);
}

function showScreen(name) {
  els.homeScreen.classList.toggle('hidden', name !== 'home');
  els.lobbyScreen.classList.toggle('hidden', name !== 'lobby');
  els.kbcScreen.classList.toggle('hidden', name !== 'kbc');
  els.podiumScreen.classList.toggle('hidden', name !== 'podium');
  els.leaveRoomBtn.classList.toggle('hidden', name === 'home');
  if (name !== 'kbc') {
    window.soundFX.stopSuspenseMusic();
  }
}

function isHost() {
  return Boolean(state.room && state.room.hostId === state.playerId);
}

function getPlayerName() {
  return els.playerNameInput.value.trim() || 'Player 1';
}

function renderAvatarPicker() {
  els.avatarPicker.innerHTML = '';
  for (const av of AVATARS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `avatar-btn ${av === state.selectedAvatar ? 'selected' : ''}`;
    btn.textContent = av;
    btn.addEventListener('click', () => {
      state.selectedAvatar = av;
      window.soundFX.playPop();
      renderAvatarPicker();
    });
    els.avatarPicker.appendChild(btn);
  }
}

function renderHomeGameMenu() {
  els.homeGameMenu.innerHTML = '';
  for (const game of state.games) {
    const card = document.createElement('div');
    const selected = game.id === state.selectedHomeGameId;
    card.className = `game-card ${selected ? 'selected' : ''} ${
      game.implemented ? '' : 'coming-soon'
    }`;

    const playersBadge =
      game.minPlayers === game.maxPlayers
        ? `${game.maxPlayers} Players`
        : `${game.minPlayers}–${game.maxPlayers} Players`;

    card.innerHTML = `
      <div class="game-card-top">
        <span class="game-icon">${game.icon}</span>
        <span class="badge ${game.implemented ? 'badge-green' : 'badge-purple'}">
          ${game.implemented ? 'Playable Now' : 'Next Branch'}
        </span>
      </div>
      <h3>${game.title}</h3>
      <p>${game.description}</p>
      <div class="inline-controls">
        <span class="badge badge-info">${playersBadge}</span>
        ${game.supportsSinglePlayer ? '<span class="badge badge-gold">Solo / AI Ready</span>' : ''}
      </div>
    `;

    card.addEventListener('click', () => {
      if (!game.implemented) {
        showToast(`${game.title} will be built in the next branch!`);
        return;
      }
      state.selectedHomeGameId = game.id;
      window.soundFX.playPop();
      renderHomeGameMenu();
    });

    els.homeGameMenu.appendChild(card);
  }
}

function renderLobby() {
  const room = state.room;
  if (!room) return;

  const host = isHost();
  const meta = room.gameMeta;

  els.lobbyGameBadge.textContent = `${meta.icon} ${meta.title}`;
  els.lobbyTitle.textContent = `${meta.title} Lobby`;
  els.lobbySubtitle.textContent = meta.description;
  els.lobbyRoomCode.textContent = room.code;

  els.botToolbar.classList.toggle('hidden', !host);
  els.kbcSettingsCard.classList.toggle('hidden', room.selectedGameId !== 'kbc');

  if (room.selectedGameId === 'kbc' && room.gameSettings) {
    els.settingDifficulty.value = room.gameSettings.difficulty || 'mixed';
    els.settingCategory.value = room.gameSettings.category || 'all';
    els.settingRounds.value = String(room.gameSettings.rounds || 10);
    els.settingSeconds.value = String(room.gameSettings.secondsPerQuestion || 40);
  }
  [els.settingDifficulty, els.settingCategory, els.settingRounds, els.settingSeconds].forEach(
    (el) => {
      el.disabled = !host;
    }
  );

  els.slotsGrid.innerHTML = '';
  room.slots.forEach((slot) => {
    const occ = slot.occupant;
    const card = document.createElement('div');
    const isMe = occ && occ.id === state.playerId;
    card.className = `slot-card ${occ ? '' : 'empty'} ${isMe ? 'is-me' : ''}`;

    if (occ) {
      const removeBtnHtml =
        host && occ.id !== room.hostId
          ? `<button class="icon-btn" data-remove-slot="${slot.slotIndex}" title="Remove">×</button>`
          : '';
      const roleTag = occ.isHost
        ? '<span class="badge badge-gold">👑 Host</span>'
        : occ.isBot
        ? `<span class="badge badge-purple">🤖 AI (${occ.botDifficulty})</span>`
        : '<span class="badge badge-info">Player</span>';

      card.innerHTML = `
        <div class="slot-top">
          <div class="slot-player">
            <span class="slot-avatar">${occ.avatar}</span>
            <div>
              <div class="slot-name">${escapeHtml(occ.name)}${isMe ? ' (You)' : ''}</div>
              <div class="slot-tags">${roleTag}</div>
            </div>
          </div>
          ${removeBtnHtml}
        </div>
        <div class="muted" style="font-size:0.8rem">Slot #${slot.slotIndex + 1}</div>
      `;
    } else {
      const addBotHtml = host
        ? `<button class="btn btn-pill btn-ghost" data-add-bot="${slot.slotIndex}" type="button">+ Add AI Bot</button>`
        : '';
      card.innerHTML = `
        <div class="slot-top">
          <div>
            <div class="slot-name muted">Empty Slot #${slot.slotIndex + 1}</div>
            <div class="muted" style="font-size:0.84rem">Waiting for friend...</div>
          </div>
        </div>
        <div>${addBotHtml}</div>
      `;
    }
    els.slotsGrid.appendChild(card);
  });

  els.slotsGrid.querySelectorAll('[data-add-bot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slotIndex = Number(btn.getAttribute('data-add-bot'));
      state.socket.emit('room:add_bot', {
        slotIndex,
        difficulty: els.lobbyBotDiff.value,
      });
    });
  });
  els.slotsGrid.querySelectorAll('[data-remove-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slotIndex = Number(btn.getAttribute('data-remove-slot'));
      state.socket.emit('room:remove_occupant', { slotIndex });
    });
  });

  els.lobbyGameSwitcher.innerHTML = '';
  for (const g of state.games) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mini-game-btn ${g.id === room.selectedGameId ? 'active' : ''}`;
    btn.disabled = !host || !g.implemented;
    btn.innerHTML = `
      <span>${g.icon} ${g.title}</span>
      <span class="badge ${g.implemented ? 'badge-green' : 'badge-purple'}">
        ${g.implemented ? `${g.minPlayers}–${g.maxPlayers}P` : 'Soon'}
      </span>
    `;
    btn.addEventListener('click', () => {
      state.socket.emit('room:select_game', { gameId: g.id }, (res) => {
        if (res && !res.ok) showToast(res.error, true);
      });
    });
    els.lobbyGameSwitcher.appendChild(btn);
  }

  const occupiedCount = room.slots.filter((s) => s.occupant !== null).length;
  els.startGameBtn.classList.toggle('hidden', !host);
  els.startGameBtn.disabled = !room.canStart;
  if (host) {
    els.startGameBtn.textContent = `🚀 Start ${meta.title} (${occupiedCount} ${
      occupiedCount === 1 ? 'Player' : 'Players'
    })`;
    els.startStatusText.textContent = room.canStart
      ? 'Ready! You can start now or wait for more friends.'
      : room.startReason;
  } else {
    els.startStatusText.textContent = `Waiting for host to start ${meta.title}...`;
  }
}

function renderScoreboard(scoreboard, lockedIds = state.latestLockedIds) {
  state.latestScoreboard = scoreboard;
  els.kbcScoreboard.innerHTML = '';
  const topScore = scoreboard[0]?.score || 0;

  scoreboard.forEach((p) => {
    const pill = document.createElement('div');
    const isMe = p.id === state.playerId;
    const isLeader = topScore > 0 && p.score === topScore;
    const hasLocked = lockedIds.has(p.id);
    pill.className = `score-pill ${isLeader ? 'leader' : ''} ${isMe ? 'is-me' : ''} ${
      hasLocked ? 'locked-in' : ''
    }`;
    const lockIcon = hasLocked ? '<span title="Locked in">🔒</span>' : '';
    const streakHtml = p.streak >= 2 ? `<span title="Streak">🔥${p.streak}</span>` : '';
    pill.innerHTML = `
      <span>${p.avatar}</span>
      <span>${escapeHtml(p.name)}</span>
      ${lockIcon}
      ${streakHtml}
      <span class="score-pts">⭐ ${p.score}</span>
    `;
    els.kbcScoreboard.appendChild(pill);
  });
}

function setClockDisplay(remainingMs, timeLimitMs) {
  const secLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const frac = Math.max(0, Math.min(1, remainingMs / timeLimitMs));
  const dashOffset = CLOCK_CIRCUMFERENCE * (1 - frac);

  els.kbcClockArc.style.strokeDashoffset = String(dashOffset);
  els.kbcClockArc.classList.toggle('urgent', secLeft <= 10 && secLeft > 0);
  els.kbcTimerText.textContent = String(secLeft);
  return secLeft;
}

function stopQuestionTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function startQuestionTimer(timeLimitMs, startedAt) {
  stopQuestionTimer();
  state.lastTickSec = null;

  const update = () => {
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(0, timeLimitMs - elapsed);
    const secLeft = setClockDisplay(remainingMs, timeLimitMs);

    if (secLeft > 0 && secLeft !== state.lastTickSec) {
      state.lastTickSec = secLeft;
      window.soundFX.playClockTick(secLeft);
    }

    if (remainingMs <= 0) {
      stopQuestionTimer();
    }
  };

  update();
  state.timerInterval = setInterval(update, 100);
}

function renderReactionsBar() {
  els.reactionButtons.innerHTML = '';
  for (const emoji of REACTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'react-btn';
    btn.textContent = emoji;
    btn.addEventListener('click', () => {
      state.socket.emit('room:reaction', { emoji });
    });
    els.reactionButtons.appendChild(btn);
  }
}

function launchConfetti() {
  const canvas = els.confettiCanvas;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#f6c453', '#38bdf8', '#a855f7', '#22c55e', '#fb923c', '#f43f5e'];
  const pieces = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height * 0.4,
    w: 7 + Math.random() * 6,
    h: 10 + Math.random() * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
    vy: 2.5 + Math.random() * 4.5,
    vx: (Math.random() - 0.5) * 3,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.2,
  }));

  let frame = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    frame++;
    if (frame < 130) {
      requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(tick);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function connectSocket() {
  const socket = io();
  state.socket = socket;

  socket.on('connect', () => {
    state.playerId = socket.id;
  });

  socket.on('room:state', (room) => {
    state.room = room;
    if (room.status === 'lobby') {
      stopQuestionTimer();
      window.soundFX.stopSuspenseMusic();
      renderLobby();
      showScreen('lobby');
    }
  });

  socket.on('room:kicked', (data) => {
    stopQuestionTimer();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    state.room = null;
    showScreen('home');
    showToast(data?.reason || 'Removed from room.', true);
  });

  socket.on('room:back_to_lobby', () => {
    stopQuestionTimer();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    renderLobby();
    showScreen('lobby');
  });

  socket.on('room:reaction', (data) => {
    const chip = document.createElement('span');
    chip.className = 'reaction-chip';
    chip.textContent = `${data.avatar} ${data.name}: ${data.emoji}`;
    els.reactionFeed.prepend(chip);
    while (els.reactionFeed.children.length > 4) {
      els.reactionFeed.removeChild(els.reactionFeed.lastChild);
    }
  });

  socket.on('kbc:get_ready', (data) => {
    stopQuestionTimer();
    window.soundFX.stopSuspenseMusic();
    state.myLockedOption = null;
    state.latestLockedIds = new Set();
    showScreen('kbc');

    els.kbcRoundBadge.textContent = `Q ${data.roundNumber} / ${data.totalRounds}`;
    els.kbcCatBadge.textContent = data.category.toUpperCase();
    els.kbcDiffBadge.textContent = data.difficulty.toUpperCase();
    setClockDisplay(1, 1);
    els.kbcTimerText.textContent = String(state.room?.gameSettings?.secondsPerQuestion || 40);

    renderScoreboard(data.scoreboard);
    els.kbcReadyTitle.textContent = `Question ${data.roundNumber} of ${data.totalRounds} — Get Ready!`;
    els.kbcReadyPanel.classList.remove('hidden');
    els.kbcQuestionPanel.classList.add('hidden');
    els.kbcResultPanel.classList.add('hidden');

    window.soundFX.playQuestionIntro();
    window.soundFX.speak(`Question number ${data.roundNumber}. Get ready!`);
  });

  socket.on('kbc:question', (data) => {
    state.myLockedOption = null;
    state.latestLockedIds = new Set();
    showScreen('kbc');

    els.kbcRoundBadge.textContent = `Q ${data.roundNumber} / ${data.totalRounds}`;
    els.kbcCatBadge.textContent = data.category.toUpperCase();
    els.kbcDiffBadge.textContent = data.difficulty.toUpperCase();
    renderScoreboard(data.scoreboard);

    els.kbcReadyPanel.classList.add('hidden');
    els.kbcResultPanel.classList.add('hidden');
    els.kbcQuestionPanel.classList.remove('hidden');
    els.kbcLockStatusBanner.classList.add('hidden');
    els.kbcHostStatus.textContent =
      '🎙️ Computer ji, sawaal screen par pesh kiya jaye! Pick your answer before time runs out!';

    els.kbcQuestionText.textContent = data.question;
    els.kbcOptionsGrid.innerHTML = '';

    data.options.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kbc-option-btn';
      btn.dataset.optionIndex = String(idx);
      btn.innerHTML = `
        <span class="kbc-opt-diamond">◆ ${LETTERS[idx]}:</span>
        <span>${escapeHtml(optText)}</span>
      `;
      btn.addEventListener('click', () => {
        if (state.myLockedOption !== null) return;
        state.socket.emit('kbc:answer', { optionIndex: idx }, (res) => {
          if (res && res.accepted) {
            state.myLockedOption = idx;
            btn.classList.add('locked-choice');
            els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((b) => {
              b.disabled = true;
            });
            const sec = (res.responseTimeMs / 1000).toFixed(2);
            els.kbcHostStatus.textContent = `🎙️ Option ${LETTERS[idx]} lock kiya jaye! (${sec}s)`;
            els.kbcLockStatusBanner.textContent = `🔒 Option ${LETTERS[idx]} locked in ${sec}s! Waiting for the timer to finish to reveal the winner...`;
            els.kbcLockStatusBanner.classList.remove('hidden');
            window.soundFX.playLock();
            window.soundFX.speak(`Option ${LETTERS[idx]}, lock kiya jaye!`);
          }
        });
      });
      els.kbcOptionsGrid.appendChild(btn);
    });

    window.soundFX.startSuspenseMusic();
    window.soundFX.speak(data.question);
    startQuestionTimer(data.timeLimitMs, data.startedAt);
  });

  socket.on('kbc:player_locked', (data) => {
    state.latestLockedIds = new Set(data.lockedPlayerIds || []);
    renderScoreboard(state.latestScoreboard, state.latestLockedIds);
  });

  socket.on('kbc:round_result', (data) => {
    stopQuestionTimer();
    setClockDisplay(0, 1);

    // Highlight correct answer (and user's wrong choice if any) briefly before panel
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      const idx = Number(btn.dataset.optionIndex);
      btn.disabled = true;
      btn.classList.remove('locked-choice');
      if (idx === data.correctIndex) {
        btn.classList.add('correct');
      } else if (state.myLockedOption === idx) {
        btn.classList.add('wrong');
      }
    });

    els.kbcQuestionPanel.classList.add('hidden');
    els.kbcResultPanel.classList.remove('hidden');
    renderScoreboard(data.scoreboard, new Set());

    if (data.winner) {
      const sec = (data.winner.responseTimeMs / 1000).toFixed(2);
      const isMe = data.winner.id === state.playerId;
      els.kbcResultEmoji.textContent = isMe ? '🥳' : data.winner.avatar;
      els.kbcResultHeadline.textContent = isMe
        ? `Sahi Jawab! You were fastest (${sec}s) & win +1 point!`
        : `Sahi Jawab! ${data.winner.name} answered first in ${sec}s (+1 pt)!`;

      if (isMe) {
        window.soundFX.playCorrect();
        launchConfetti();
      } else {
        window.soundFX.playCorrect();
      }
      window.soundFX.speak(
        `Time is up! Sahi jawab, Option ${LETTERS[data.correctIndex]}! ${data.winner.name} answered right first in ${sec} seconds and wins the point!`
      );
    } else {
      els.kbcResultEmoji.textContent = '⏰';
      els.kbcResultHeadline.textContent = 'Time’s Up! No one got the right answer!';
      window.soundFX.playWrong();
      window.soundFX.speak(
        `Time is up! Nobody got it right. The correct answer is Option ${LETTERS[data.correctIndex]}, ${data.correctOption}.`
      );
    }

    els.kbcCorrectAnswerLine.textContent = `Sahi Jawab: ${LETTERS[data.correctIndex]}. ${data.correctOption}`;

    // Render per-player speed & pick breakdown
    els.kbcRoundBreakdown.innerHTML = '';
    (data.roundSubmissions || []).forEach((sub) => {
      const item = document.createElement('div');
      const cls = sub.isWinner ? 'winner' : sub.isCorrect ? 'right' : 'wrong';
      item.className = `breakdown-item ${cls}`;

      const pickedText =
        sub.optionIndex !== null
          ? `${LETTERS[sub.optionIndex]} in ${(sub.responseTimeMs / 1000).toFixed(2)}s`
          : 'No answer';
      const statusBadge = sub.isWinner
        ? '<span class="badge badge-gold">🏆 +1 Pt (1st!)</span>'
        : sub.isCorrect
        ? '<span class="badge badge-green">✔ Right</span>'
        : '<span class="badge badge-purple">✖ Missed</span>';

      item.innerHTML = `
        <div>
          <strong>${sub.avatar} ${escapeHtml(sub.name)}</strong>
          <div class="muted" style="font-size:0.82rem">${pickedText}</div>
        </div>
        ${statusBadge}
      `;
      els.kbcRoundBreakdown.appendChild(item);
    });

    els.kbcFunFact.textContent = `💡 Fun Fact: ${data.funFact}`;
    els.kbcNextBtn.classList.toggle('hidden', !isHost());
  });

  socket.on('kbc:game_over', (data) => {
    stopQuestionTimer();
    showScreen('podium');
    window.soundFX.playFanfare();
    launchConfetti();

    const winner = data.winner;
    els.podiumTitle.textContent = winner
      ? `${winner.avatar} ${winner.name} Wins the Hot Seat!`
      : 'Quiz Complete!';
    els.podiumSubtitle.textContent = 'Final Leaderboard & Awards';

    if (winner) {
      window.soundFX.speak(
        `Congratulations ${winner.name}! You are today's Quiz Champion with ${winner.score} points!`
      );
    }

    els.podiumStandings.innerHTML = '';
    data.scoreboard.forEach((p, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const row = document.createElement('div');
      row.className = `podium-row ${idx === 0 ? 'rank-1' : ''}`;
      const fastText = p.fastestMs !== null ? `${(p.fastestMs / 1000).toFixed(2)}s best` : '--';
      row.innerHTML = `
        <div class="inline-controls">
          <span style="font-size:1.35rem">${medal}</span>
          <span style="font-size:1.4rem">${p.avatar}</span>
          <strong>${escapeHtml(p.name)}</strong>
        </div>
        <div class="inline-controls">
          <span class="muted">${fastText}</span>
          <span class="badge badge-gold">⭐ ${p.score} pts</span>
        </div>
      `;
      els.podiumStandings.appendChild(row);
    });

    els.podiumAwards.innerHTML = '';
    if (data.awards?.fastestPlayer) {
      const fp = data.awards.fastestPlayer;
      const chip = document.createElement('span');
      chip.className = 'badge badge-info';
      chip.textContent = `⚡ Fastest Finger: ${fp.name} (${(fp.fastestMs / 1000).toFixed(2)}s)`;
      els.podiumAwards.appendChild(chip);
    }
    if (data.awards?.streakPlayer) {
      const sp = data.awards.streakPlayer;
      const chip = document.createElement('span');
      chip.className = 'badge badge-purple';
      chip.textContent = `🔥 Best Streak: ${sp.name} (${sp.bestStreak} in a row)`;
      els.podiumAwards.appendChild(chip);
    }

    const host = isHost();
    els.playAgainBtn.classList.toggle('hidden', !host);
    els.backToLobbyBtn.classList.toggle('hidden', !host);
    els.waitingHostNote.classList.toggle('hidden', host);
  });
}

function bindEvents() {
  els.voiceToggleBtn.addEventListener('click', () => {
    window.soundFX.voiceEnabled = !window.soundFX.voiceEnabled;
    if (!window.soundFX.voiceEnabled) window.soundFX.stopVoice();
    els.voiceToggleBtn.textContent = window.soundFX.voiceEnabled ? '🎙️ Voice On' : '🎙️ Voice Off';
  });

  els.soundToggleBtn.addEventListener('click', () => {
    window.soundFX.muted = !window.soundFX.muted;
    if (window.soundFX.muted) {
      window.soundFX.stopSuspenseMusic();
      window.soundFX.stopVoice();
    }
    els.soundToggleBtn.textContent = window.soundFX.muted ? '🔇 Muted' : '🔊 Music On';
  });

  els.quickPlayBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    state.socket.emit(
      'room:create',
      {
        playerName: getPlayerName(),
        avatar: state.selectedAvatar,
        gameId: state.selectedHomeGameId,
        botCount: Number(els.quickBotsCount.value),
        botDifficulty: els.quickBotDiff.value,
      },
      (res) => {
        if (res?.ok) {
          state.room = res.room;
          renderLobby();
          showScreen('lobby');
        }
      }
    );
  });

  els.createRoomBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    state.socket.emit(
      'room:create',
      {
        playerName: getPlayerName(),
        avatar: state.selectedAvatar,
        gameId: state.selectedHomeGameId,
        botCount: 0,
      },
      (res) => {
        if (res?.ok) {
          state.room = res.room;
          renderLobby();
          showScreen('lobby');
        }
      }
    );
  });

  els.joinRoomBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    const code = els.joinCodeInput.value.trim().toUpperCase();
    if (code.length < 4) {
      showToast('Enter a 4-letter Room Code!', true);
      return;
    }
    state.socket.emit(
      'room:join',
      {
        code,
        playerName: getPlayerName(),
        avatar: state.selectedAvatar,
      },
      (res) => {
        if (!res?.ok) {
          showToast(res?.error || 'Could not join room.', true);
          return;
        }
        state.room = res.room;
        renderLobby();
        showScreen('lobby');
      }
    );
  });

  els.leaveRoomBtn.addEventListener('click', () => {
    stopQuestionTimer();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    state.socket.emit('room:leave', {}, () => {
      state.room = null;
      showScreen('home');
    });
  });

  els.copyCodeBtn.addEventListener('click', () => {
    if (!state.room) return;
    navigator.clipboard?.writeText(state.room.code).catch(() => {});
    showToast(`Copied Room Code: ${state.room.code}`);
  });

  els.fillBotsBtn.addEventListener('click', () => {
    state.socket.emit('room:fill_bots', { difficulty: els.lobbyBotDiff.value });
  });

  const pushSettings = () => {
    state.socket.emit('room:update_settings', {
      settings: {
        difficulty: els.settingDifficulty.value,
        category: els.settingCategory.value,
        rounds: Number(els.settingRounds.value),
        secondsPerQuestion: Number(els.settingSeconds.value),
      },
    });
  };
  [els.settingDifficulty, els.settingCategory, els.settingRounds, els.settingSeconds].forEach(
    (el) => el.addEventListener('change', pushSettings)
  );

  els.startGameBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    state.socket.emit('room:start_game', {}, (res) => {
      if (res && !res.ok) showToast(res.error, true);
    });
  });

  els.kbcNextBtn.addEventListener('click', () => {
    state.socket.emit('kbc:next');
  });

  els.playAgainBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    state.socket.emit('room:start_game');
  });

  els.backToLobbyBtn.addEventListener('click', () => {
    state.socket.emit('room:return_to_lobby');
  });
}

async function init() {
  renderAvatarPicker();
  renderReactionsBar();
  bindEvents();
  connectSocket();

  try {
    const resp = await fetch('/api/games');
    const data = await resp.json();
    state.games = data.games || [];
    renderHomeGameMenu();
  } catch {
    showToast('Failed to load game catalog.', true);
  }
}

init();
