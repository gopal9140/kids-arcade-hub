const AVATARS = ['🦁', '🐼', '🦊', '🐸', '🦄', '🐙', '🐯', '🐨'];
const REACTIONS = ['🎉', '⚡', '🤔', '👏', '😂', '🔥', '👑', '💡'];
const LETTERS = ['A', 'B', 'C', 'D'];
const CLOCK_CIRCUMFERENCE = 2 * Math.PI * 52;

const state = {
  socket: null,
  playerId: null,
  games: [],
  selectedHomeGameId: 'kbc',
  selectedAvatar: AVATARS[0],
  room: null,
  csTimerInterval: null,
  csLastTickSec: null,
  csSecretChit: null,
  csChitHidden: false,
  csBluffsByPlayer: new Map(),
  csLatestScoreboard: [],
  csPhaseState: null,
  ttTimerInterval: null,
  ttLastTickSec: null,
  ttState: null,
  timerInterval: null,
  revealTimeout: null,
  lastTickSec: null,
  clockRunning: false,
  myLockedOption: null,
  claimedOptions: {},
  latestScoreboard: [],
  latestLockedIds: new Set(),
};

const els = {
  homeScreen: document.getElementById('homeScreen'),
  lobbyScreen: document.getElementById('lobbyScreen'),
  kbcScreen: document.getElementById('kbcScreen'),
  chorSipahiScreen: document.getElementById('chorSipahiScreen'),
  tiktakScreen: document.getElementById('tiktakScreen'),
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
  addLocalPlayerBtn: document.getElementById('addLocalPlayerBtn'),
  fillBotsBtn: document.getElementById('fillBotsBtn'),
  slotsGrid: document.getElementById('slotsGrid'),
  lobbyGameSwitcher: document.getElementById('lobbyGameSwitcher'),
  kbcSettingsCard: document.getElementById('kbcSettingsCard'),
  chorSipahiSettingsCard: document.getElementById('chorSipahiSettingsCard'),
  ttSymbolCard: document.getElementById('ttSymbolCard'),
  ttReserveXBtn: document.getElementById('ttReserveXBtn'),
  ttReserveXStatus: document.getElementById('ttReserveXStatus'),
  ttReserveOBtn: document.getElementById('ttReserveOBtn'),
  ttReserveOStatus: document.getElementById('ttReserveOStatus'),
  tiktakSettingsCard: document.getElementById('tiktakSettingsCard'),
  csSettingRounds: document.getElementById('csSettingRounds'),
  csSettingSeconds: document.getElementById('csSettingSeconds'),
  ttSettingRounds: document.getElementById('ttSettingRounds'),
  ttSettingSeconds: document.getElementById('ttSettingSeconds'),
  settingLanguage: document.getElementById('settingLanguage'),
  settingDifficulty: document.getElementById('settingDifficulty'),
  settingCategory: document.getElementById('settingCategory'),
  settingRounds: document.getElementById('settingRounds'),
  settingSeconds: document.getElementById('settingSeconds'),
  startStatusText: document.getElementById('startStatusText'),
  startGameBtn: document.getElementById('startGameBtn'),

  kbcRoundBadge: document.getElementById('kbcRoundBadge'),
  kbcPrizeBadge: document.getElementById('kbcPrizeBadge'),
  kbcCatBadge: document.getElementById('kbcCatBadge'),
  kbcDiffBadge: document.getElementById('kbcDiffBadge'),
  kbcClockArc: document.getElementById('kbcClockArc'),
  kbcTimerText: document.getElementById('kbcTimerText'),
  kbcScoreboard: document.getElementById('kbcScoreboard'),
  kbcLadderList: document.getElementById('kbcLadderList'),
  kbcVoiceWave: document.getElementById('kbcVoiceWave'),
  kbcHostStatus: document.getElementById('kbcHostStatus'),
  kbcStartClockNowBtn: document.getElementById('kbcStartClockNowBtn'),
  kbcReadyPanel: document.getElementById('kbcReadyPanel'),
  kbcReadyPrize: document.getElementById('kbcReadyPrize'),
  kbcReadyTitle: document.getElementById('kbcReadyTitle'),
  kbcQuestionPanel: document.getElementById('kbcQuestionPanel'),
  kbcQuestionText: document.getElementById('kbcQuestionText'),
  kbcQuestionTextHi: document.getElementById('kbcQuestionTextHi'),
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

  csRoundBadge: document.getElementById('csRoundBadge'),
  csPhaseBadge: document.getElementById('csPhaseBadge'),
  csTimerBar: document.getElementById('csTimerBar'),
  csTimerText: document.getElementById('csTimerText'),
  csMyChitIcon: document.getElementById('csMyChitIcon'),
  csMyChitTitle: document.getElementById('csMyChitTitle'),
  csToggleHideBtn: document.getElementById('csToggleHideBtn'),
  csDeclareRajaBtn: document.getElementById('csDeclareRajaBtn'),
  csBannerMessage: document.getElementById('csBannerMessage'),
  csTossStage: document.getElementById('csTossStage'),
  csKnownRow: document.getElementById('csKnownRow'),
  csCourtGrid: document.getElementById('csCourtGrid'),
  csRoundResultBox: document.getElementById('csRoundResultBox'),
  csResultHeadline: document.getElementById('csResultHeadline'),
  csResultSub: document.getElementById('csResultSub'),
  csNextRoundBtn: document.getElementById('csNextRoundBtn'),
  csBluffButtons: document.getElementById('csBluffButtons'),

  ttRoundBadge: document.getElementById('ttRoundBadge'),
  ttModeBadge: document.getElementById('ttModeBadge'),
  ttTimerWrap: document.getElementById('ttTimerWrap'),
  ttTimerBar: document.getElementById('ttTimerBar'),
  ttTimerText: document.getElementById('ttTimerText'),
  ttPlayerXCard: document.getElementById('ttPlayerXCard'),
  ttPlayerOCard: document.getElementById('ttPlayerOCard'),
  ttVsPill: document.getElementById('ttVsPill'),
  ttStatusBanner: document.getElementById('ttStatusBanner'),
  ttBoard: document.getElementById('ttBoard'),
  ttRoundResultBox: document.getElementById('ttRoundResultBox'),
  ttResultHeadline: document.getElementById('ttResultHeadline'),
  ttResultSub: document.getElementById('ttResultSub'),
  ttNextRoundBtn: document.getElementById('ttNextRoundBtn'),

  podiumTitle: document.getElementById('podiumTitle'),
  podiumSubtitle: document.getElementById('podiumSubtitle'),
  podiumStandings: document.getElementById('podiumStandings'),
  podiumAwards: document.getElementById('podiumAwards'),
  playAgainBtn: document.getElementById('playAgainBtn'),
  backToLobbyBtn: document.getElementById('backToLobbyBtn'),
  waitingHostNote: document.getElementById('waitingHostNote'),
  confettiCanvas: document.getElementById('confettiCanvas'),
};

function formatRupeesSafe(amount, fallbackLabel) {
  if (fallbackLabel) return fallbackLabel;
  const num = Number(amount) || 0;
  if (num >= 10000000) {
    const cr = num / 10000000;
    const clean = Number.isInteger(cr) ? String(cr) : cr.toFixed(2).replace(/\.?0+$/, '');
    return `₹${clean} Crore`;
  }
  if (num >= 100000) {
    const lakh = num / 100000;
    const clean = Number.isInteger(lakh) ? String(lakh) : lakh.toFixed(2).replace(/\.?0+$/, '');
    return `₹${clean} Lakh`;
  }
  if (num > 0) return `₹${num.toLocaleString('en-IN')}`;
  return '₹0';
}

function showToast(message, isError = false) {
  els.toastBanner.textContent = message;
  els.toastBanner.className = `toast ${isError ? 'error' : ''}`;
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => {
    els.toastBanner.classList.add('hidden');
  }, 3000);
}

function clearTimers() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  if (state.csTimerInterval) {
    clearInterval(state.csTimerInterval);
    state.csTimerInterval = null;
  }
  if (state.ttTimerInterval) {
    clearInterval(state.ttTimerInterval);
    state.ttTimerInterval = null;
  }
  if (state.revealTimeout) {
    clearTimeout(state.revealTimeout);
    state.revealTimeout = null;
  }
}

function setHostSpeaking(isSpeaking) {
  els.kbcVoiceWave.classList.toggle('hidden', !isSpeaking);
}

function showScreen(name) {
  els.homeScreen.classList.toggle('hidden', name !== 'home');
  els.lobbyScreen.classList.toggle('hidden', name !== 'lobby');
  els.kbcScreen.classList.toggle('hidden', name !== 'kbc');
  els.chorSipahiScreen.classList.toggle('hidden', name !== 'chor_sipahi');
  els.tiktakScreen.classList.toggle('hidden', name !== 'tiktak');
  els.podiumScreen.classList.toggle('hidden', name !== 'podium');
  els.leaveRoomBtn.classList.toggle('hidden', name === 'home');
  if (name !== 'kbc') {
    window.soundFX.stopSuspenseMusic();
    setHostSpeaking(false);
  }
}

function isHost() {
  return Boolean(state.room && state.room.hostId === state.playerId);
}

function getPlayerName() {
  return els.playerNameInput.value.trim() || 'Player 1';
}

function withJi(name) {
  const clean = String(name || 'Player').trim();
  if (/(\bji|जी)$/i.test(clean)) return clean;
  return `${clean} ji`;
}

function withJiHi(name) {
  const clean = String(name || 'Player').trim();
  if (/(\bji|जी)$/i.test(clean)) return clean;
  return `${clean} जी`;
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
      if (game.id === 'chor_sipahi') {
        els.quickBotsCount.value = '3';
      } else if (game.id === 'tiktak') {
        els.quickBotsCount.value = 'local';
      } else if (game.id === 'kbc') {
        els.quickBotsCount.value = '0';
      }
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

  const hasEmptySlot = room.slots.some((s) => s.occupant === null);
  els.botToolbar.classList.toggle('hidden', !host);
  els.addLocalPlayerBtn.classList.toggle(
    'hidden',
    !host || room.selectedGameId !== 'tiktak' || !hasEmptySlot
  );
  els.kbcSettingsCard.classList.toggle('hidden', room.selectedGameId !== 'kbc');
  els.chorSipahiSettingsCard.classList.toggle('hidden', room.selectedGameId !== 'chor_sipahi');
  els.ttSymbolCard.classList.toggle('hidden', room.selectedGameId !== 'tiktak');
  els.tiktakSettingsCard.classList.toggle('hidden', room.selectedGameId !== 'tiktak');

  if (room.selectedGameId === 'tiktak') {
    const occupants = room.slots.map((s) => s.occupant).filter(Boolean);
    const renderReserveBtn = (sym, btnEl, statusEl) => {
      const holder = occupants.find((o) => o.symbol === sym);
      const isMe = Boolean(holder && holder.id === state.playerId);
      const isOtherPerson = Boolean(holder && !isMe && !holder.isBot && !holder.isLocal);
      const isAutoCompanion = Boolean(holder && (holder.isBot || holder.isLocal));

      btnEl.classList.toggle('reserved-me', isMe);
      btnEl.classList.toggle('reserved-other', isOtherPerson);
      btnEl.disabled = isOtherPerson;

      if (isMe) {
        statusEl.textContent = '✓ Reserved by You (Tap to clear)';
      } else if (isOtherPerson) {
        statusEl.textContent = `🔒 Reserved by ${holder.name}`;
      } else if (isAutoCompanion) {
        statusEl.textContent = `${holder.name} (${sym === 'X' ? '✕' : '◯'}) — Tap to take`;
      } else {
        statusEl.textContent = `Tap to Reserve ${sym === 'X' ? '✕' : '◯'}`;
      }
    };
    renderReserveBtn('X', els.ttReserveXBtn, els.ttReserveXStatus);
    renderReserveBtn('O', els.ttReserveOBtn, els.ttReserveOStatus);
  }

  if (room.selectedGameId === 'kbc' && room.gameSettings) {
    els.settingLanguage.value = room.gameSettings.language || 'both';
    els.settingDifficulty.value = room.gameSettings.difficulty || 'progressive';
    els.settingCategory.value = room.gameSettings.category || 'all';
    els.settingRounds.value = String(room.gameSettings.rounds || 16);
    els.settingSeconds.value = String(room.gameSettings.secondsPerQuestion || 15);
  }
  if (room.selectedGameId === 'chor_sipahi' && room.gameSettings) {
    els.csSettingRounds.value = String(room.gameSettings.rounds || 5);
    els.csSettingSeconds.value = String(room.gameSettings.guessSeconds || 20);
  }
  if (room.selectedGameId === 'tiktak' && room.gameSettings) {
    els.ttSettingRounds.value = String(room.gameSettings.rounds || 3);
    els.ttSettingSeconds.value = String(
      room.gameSettings.turnSeconds === 0 ? 0 : room.gameSettings.turnSeconds || 15
    );
  }
  [
    els.settingLanguage,
    els.settingDifficulty,
    els.settingCategory,
    els.settingRounds,
    els.settingSeconds,
    els.csSettingRounds,
    els.csSettingSeconds,
    els.ttSettingRounds,
    els.ttSettingSeconds,
  ].forEach((el) => {
    el.disabled = !host;
  });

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
        : occ.isLocal
        ? '<span class="badge badge-green">🤝 Same Device</span>'
        : '<span class="badge badge-info">Player</span>';
      const symTag =
        room.selectedGameId === 'tiktak' && occ.symbol
          ? `<span class="badge ${occ.symbol === 'X' ? 'badge-gold' : 'badge-info'}">${
              occ.symbol === 'X' ? '✕ X' : '◯ O'
            }</span>`
          : '';

      card.innerHTML = `
        <div class="slot-top">
          <div class="slot-player">
            <span class="slot-avatar">${occ.avatar}</span>
            <div>
              <div class="slot-name">${escapeHtml(occ.name)}${isMe ? ' (You)' : ''}</div>
              <div class="slot-tags">${roleTag} ${symTag}</div>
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
  const botCount = room.slots.filter((s) => s.occupant && s.occupant.isBot).length;
  els.startGameBtn.classList.toggle('hidden', !host);
  els.startGameBtn.disabled = !room.canStart;
  if (host) {
    const modeNote =
      occupiedCount === 1
        ? 'Solo Mode — No Bots'
        : `${occupiedCount} Players (${botCount} AI)`;
    els.startGameBtn.textContent = `🚀 Start ${meta.title} (${modeNote})`;
    els.startStatusText.textContent = room.canStart
      ? occupiedCount === 1
        ? 'Solo mode ready! Only you will play and answer.'
        : 'Ready! Start now or wait for more friends.'
      : `${room.startReason} (Click 🤖 Fill Empty Slots to add AI bots!)`;
  } else {
    els.startStatusText.textContent = `Waiting for host to start ${meta.title}...`;
  }
}

function renderLadder(ladder = [], currentRoundNumber = 1) {
  els.kbcLadderList.innerHTML = '';
  const reversed = [...ladder].reverse();
  reversed.forEach((step) => {
    const li = document.createElement('li');
    const isCurrent = step.level === currentRoundNumber;
    const isPassed = step.level < currentRoundNumber;
    li.className = `kbc-ladder-step ${step.milestone ? 'milestone' : ''} ${
      isCurrent ? 'current' : isPassed ? 'passed' : ''
    }`;
    li.innerHTML = `
      <span>Q${step.level}</span>
      <span>${step.milestone ? '💎 ' : ''}${step.label}</span>
    `;
    els.kbcLadderList.appendChild(li);
  });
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
    const lockIcon = p.eliminated
      ? '<span title="Eliminated">❌</span>'
      : hasLocked
      ? '<span title="Locked in">🔒</span>'
      : '';
    pill.innerHTML = `
      <span>${p.avatar}</span>
      <span>${escapeHtml(p.name)}</span>
      ${lockIcon}
      <span class="score-pts">${p.prizeLabel || '₹0'}</span>
    `;
    els.kbcScoreboard.appendChild(pill);
  });
}

function setClockDisplay(remainingMs, timeLimitMs) {
  const secLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const frac = Math.max(0, Math.min(1, remainingMs / timeLimitMs));
  const dashOffset = CLOCK_CIRCUMFERENCE * (1 - frac);

  els.kbcClockArc.style.strokeDashoffset = String(dashOffset);
  els.kbcClockArc.classList.toggle('urgent', secLeft <= 5 && secLeft > 0);
  els.kbcTimerText.textContent = String(secLeft);
  return secLeft;
}

function startQuestionTimer(timeLimitMs, startedAt) {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  state.lastTickSec = null;

  const update = () => {
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(0, timeLimitMs - elapsed);
    const secLeft = setClockDisplay(remainingMs, timeLimitMs);

    if (secLeft > 0 && secLeft !== state.lastTickSec) {
      state.lastTickSec = secLeft;
      window.soundFX.playClockTick(secLeft);
    }

    if (remainingMs <= 0 && state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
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

const CS_BLUFFS = [
  { key: 'innocent', label: '😇 Main Sipahi hoon!' },
  { key: 'pointing', label: '👉 Dusra Chor hai!' },
  { key: 'nervous', label: '🤔 Mujh par shaq mat karo!' },
  { key: 'hurry', label: '⏱️ Jaldi pakdo!' },
];

function renderCsBluffButtons() {
  els.csBluffButtons.innerHTML = '';
  CS_BLUFFS.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-pill btn-ghost';
    btn.textContent = b.label;
    btn.addEventListener('click', () => {
      state.socket.emit('cs:bluff', { presetKey: b.key });
    });
    els.csBluffButtons.appendChild(btn);
  });
}

function renderCsSecretChit() {
  if (!state.csSecretChit) {
    els.csMyChitIcon.textContent = '📜';
    els.csMyChitTitle.textContent = 'Waiting for chit...';
    return;
  }
  if (state.csChitHidden) {
    els.csMyChitIcon.textContent = '🙈';
    els.csMyChitTitle.textContent = 'Hidden (Tap Peek to view)';
    els.csToggleHideBtn.textContent = '👁️ Peek';
  } else {
    const r = state.csSecretChit.role;
    els.csMyChitIcon.textContent = r.icon;
    els.csMyChitTitle.textContent = `${r.label} (${r.labelHi}) — ${r.points} pts`;
    els.csToggleHideBtn.textContent = '🙈 Hide';
  }
}

function startCsTimer(timeLimitMs, startedAt) {
  if (state.csTimerInterval) {
    clearInterval(state.csTimerInterval);
    state.csTimerInterval = null;
  }
  state.csLastTickSec = null;
  const update = () => {
    const remaining = Math.max(0, timeLimitMs - (Date.now() - startedAt));
    const pct = Math.max(0, Math.min(100, (remaining / timeLimitMs) * 100));
    const sec = Math.max(0, Math.ceil(remaining / 1000));
    els.csTimerBar.style.width = `${pct}%`;
    els.csTimerText.textContent = `${sec}s`;

    if (sec > 0 && sec !== state.csLastTickSec) {
      state.csLastTickSec = sec;
      window.soundFX.playClockTick(sec);
    }

    if (remaining <= 0 && state.csTimerInterval) {
      clearInterval(state.csTimerInterval);
      state.csTimerInterval = null;
    }
  };
  update();
  state.csTimerInterval = setInterval(update, 100);
}

function renderCsCourt() {
  const ps = state.csPhaseState;
  if (!ps) return;
  const scoreboard = ps.scoreboard || state.csLatestScoreboard || [];
  els.csCourtGrid.innerHTML = '';
  els.csKnownRow.innerHTML = '';

  const iAmMantri = ps.phase === 'mantri_guess' && ps.mantriId === state.playerId;

  if (ps.phase === 'mantri_guess') {
    // Phone-friendly split: Raja & Mantri go into compact Known strip at top;
    // the 2 mystery Suspects get large spotlight cards right in the center!
    els.csKnownRow.classList.remove('hidden');
    els.csCourtGrid.classList.add('suspects-only');

    const rajaPlayer = scoreboard.find((p) => p.id === ps.rajaId);
    const mantriPlayer = scoreboard.find((p) => p.id === ps.mantriId);
    [
      { p: rajaPlayer, cls: 'role-raja', badge: '👑 Raja (+1000)' },
      { p: mantriPlayer, cls: 'role-mantri', badge: '📜 Mantri (+800)' },
    ].forEach(({ p, cls, badge }) => {
      if (!p) return;
      const chip = document.createElement('div');
      chip.className = `cs-known-chip ${cls}`;
      const isMeTag = p.id === state.playerId ? ' (You)' : '';
      chip.innerHTML = `
        <span style="font-size:1.55rem">${p.avatar}</span>
        <div style="min-width:0">
          <div style="font-weight:800;font-size:0.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(p.name)}${isMeTag}</div>
          <div class="muted" style="font-size:0.74rem">${badge} • ⭐ ${p.score}</div>
        </div>
      `;
      els.csKnownRow.appendChild(chip);
    });

    const suspects = (ps.suspectIds || [])
      .map((id) => scoreboard.find((p) => p.id === id))
      .filter(Boolean);

    suspects.forEach((p, idx) => {
      const card = document.createElement('div');
      const isMe = p.id === state.playerId;
      card.className = `cs-seat-card is-suspect ${isMe ? 'is-me' : ''}`;
      const bluff = state.csBluffsByPlayer.get(p.id);
      const bluffHtml = bluff ? `<div class="cs-bluff-bubble">${escapeHtml(bluff)}</div>` : '';
      const actionHtml = iAmMantri
        ? `<button class="btn cs-catch-btn" data-catch-suspect="${p.id}" type="button">🕵️ Tap: ${escapeHtml(p.name)} is Chor!</button>`
        : '<div class="cs-chit-paper">❓ Sipahi or Chor?</div>';

      card.innerHTML = `
        <span class="cs-suspect-tag">SUSPECT #${idx + 1}</span>
        <div class="cs-seat-avatar">${p.avatar}</div>
        <div>
          <strong style="font-size:1.05rem">${escapeHtml(p.name)}${isMe ? ' (You)' : ''}</strong>
          <div class="muted" style="font-size:0.82rem">Score: ⭐ ${p.score} pts</div>
        </div>
        ${bluffHtml}
        ${actionHtml}
      `;
      els.csCourtGrid.appendChild(card);
    });
  } else {
    els.csKnownRow.classList.add('hidden');
    els.csCourtGrid.classList.remove('suspects-only');

    scoreboard.forEach((p) => {
      const card = document.createElement('div');
      const isMe = p.id === state.playerId;
      let roleCls = '';
      let chitHtml = '<div class="cs-chit-paper">❓ Secret Chit</div>';

      if (ps.phase === 'dealing') {
        chitHtml = '<div class="cs-chit-paper dealing">📜 Folded Chit...</div>';
      } else if (ps.phase === 'raja_reveal') {
        chitHtml = '<div class="cs-chit-paper">🤫 Waiting for Raja...</div>';
      } else if (ps.phase === 'round_result' && ps.reveals) {
        const rev = ps.reveals.find((r) => r.id === p.id);
        if (rev) {
          roleCls = `role-${rev.roleKey}`;
          const tag = rev.wasGuessed ? ' 👈 Picked!' : '';
          chitHtml = `<div class="cs-chit-paper">${rev.role.icon} ${rev.role.label} (+${rev.deltaPoints})${tag}</div>`;
        }
      }

      card.className = `cs-seat-card ${isMe ? 'is-me' : ''} ${roleCls}`;
      const bluff = state.csBluffsByPlayer.get(p.id);
      const bluffHtml = bluff ? `<div class="cs-bluff-bubble">${escapeHtml(bluff)}</div>` : '';

      card.innerHTML = `
        <div class="cs-seat-avatar">${p.avatar}</div>
        <div>
          <strong>${escapeHtml(p.name)}${isMe ? ' (You)' : ''}</strong>
          <div class="muted" style="font-size:0.82rem">Total: ⭐ ${p.score} pts</div>
        </div>
        ${chitHtml}
        ${bluffHtml}
      `;
      els.csCourtGrid.appendChild(card);
    });
  }

  els.csCourtGrid.querySelectorAll('[data-catch-suspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const suspectId = btn.getAttribute('data-catch-suspect');
      state.socket.emit('cs:guess', { suspectId }, (res) => {
        if (res && !res.accepted) showToast(res.reason, true);
      });
    });
  });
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

function startTtTimer(timeLimitMs, startedAt) {
  if (state.ttTimerInterval) {
    clearInterval(state.ttTimerInterval);
    state.ttTimerInterval = null;
  }
  state.ttLastTickSec = null;
  if (!timeLimitMs || timeLimitMs <= 0) {
    els.ttTimerBar.style.width = '100%';
    els.ttTimerText.textContent = '♾️';
    return;
  }
  const update = () => {
    const remaining = Math.max(0, timeLimitMs - (Date.now() - startedAt));
    const pct = Math.max(0, Math.min(100, (remaining / timeLimitMs) * 100));
    const sec = Math.max(0, Math.ceil(remaining / 1000));
    els.ttTimerBar.style.width = `${pct}%`;
    els.ttTimerText.textContent = `${sec}s`;

    if (sec > 0 && sec <= 5 && sec !== state.ttLastTickSec) {
      state.ttLastTickSec = sec;
      window.soundFX.playClockTick(sec);
    }

    if (remaining <= 0 && state.ttTimerInterval) {
      clearInterval(state.ttTimerInterval);
      state.ttTimerInterval = null;
    }
  };
  update();
  state.ttTimerInterval = setInterval(update, 100);
}

function renderTikTakPlayerCard(cardEl, player, isActive, sym) {
  if (!cardEl) return;
  if (!player) {
    cardEl.innerHTML = '';
    return;
  }
  const isMe = player.id === state.playerId;
  const subParts = [];
  if (isMe) subParts.push('You');
  else if (player.isBot) subParts.push('AI Bot');
  else if (player.isLocal) subParts.push('Same Device');
  else subParts.push('Online');
  if (isActive) {
    subParts.push('<span class="tt-turn-chip">Turn</span>');
  }

  cardEl.className = `tt-player-card ${sym === 'X' ? 'is-x' : 'is-o'} ${isActive ? 'is-active' : ''}`;
  cardEl.innerHTML = `
    <div class="tt-player-meta">
      <span class="tt-player-avatar">${player.avatar}</span>
      <div style="min-width:0">
        <div class="tt-player-name">${escapeHtml(player.name)}</div>
        <div class="tt-player-sub">${subParts.join(' • ')}</div>
      </div>
    </div>
    <div class="tt-sym-score">
      <div class="tt-sym-badge ${sym === 'X' ? 'x' : 'o'}">${sym === 'X' ? '✕' : '◯'}</div>
      <div class="tt-score-num">⭐ ${player.score}</div>
    </div>
  `;
}

function renderTikTakScreen(tt) {
  if (!tt) return;
  state.ttState = tt;

  els.ttRoundBadge.textContent = `Round ${tt.roundNumber} / ${tt.totalRounds}`;
  els.ttModeBadge.textContent = '🎯 CLASSIC 3×3';

  const playerX = (tt.players || []).find((p) => p.symbol === 'X') || tt.players?.[0];
  const playerO = (tt.players || []).find((p) => p.symbol === 'O') || tt.players?.[1];
  const xActive = tt.phase === 'playing' && tt.currentTurnSymbol === 'X';
  const oActive = tt.phase === 'playing' && tt.currentTurnSymbol === 'O';

  renderTikTakPlayerCard(els.ttPlayerXCard, playerX, xActive, 'X');
  renderTikTakPlayerCard(els.ttPlayerOCard, playerO, oActive, 'O');

  const activePlayer = (tt.players || []).find((p) => p.id === tt.currentTurnPlayerId);
  const canIClick =
    tt.phase === 'playing' &&
    activePlayer &&
    (activePlayer.id === state.playerId || (activePlayer.isLocal && isHost()));

  if (tt.phase === 'playing') {
    els.ttRoundResultBox.classList.add('hidden');
    if (activePlayer) {
      els.ttStatusBanner.textContent = canIClick
        ? `🎯 ${activePlayer.isLocal ? activePlayer.name + "'s" : 'Your'} turn! Place ${
            activePlayer.symbol === 'X' ? '✕' : '◯'
          }`
        : `⏳ Waiting for ${activePlayer.name} (${activePlayer.symbol === 'X' ? '✕' : '◯'})...`;
    }
    els.ttVsPill.textContent = activePlayer?.symbol === 'X' ? '◀ X' : 'O ▶';
  } else if (tt.phase === 'round_result') {
    if (state.ttTimerInterval) {
      clearInterval(state.ttTimerInterval);
      state.ttTimerInterval = null;
    }
    els.ttVsPill.textContent = '★';
    els.ttRoundResultBox.classList.remove('hidden');
    els.ttNextRoundBtn.classList.toggle('hidden', !isHost());
    els.ttNextRoundBtn.textContent =
      tt.roundNumber >= tt.totalRounds ? 'View Winner 🏆' : 'Next Round ➡️';

    if (tt.roundWinnerId) {
      const w = tt.players.find((p) => p.id === tt.roundWinnerId);
      els.ttStatusBanner.textContent = `🎉 ${w?.avatar || ''} ${w?.name || 'Winner'} won Round ${tt.roundNumber}!`;
      els.ttResultHeadline.textContent = `🎉 ${w?.name || 'Winner'} Wins Round ${tt.roundNumber} (+1 pt)!`;
      els.ttResultSub.textContent = `${playerX?.name}: ${playerX?.score || 0}  •  ${playerO?.name}: ${playerO?.score || 0}`;
    } else {
      const nextMsg =
        tt.roundNumber < tt.totalRounds
          ? `Round ${tt.roundNumber + 1} starting with an empty board...`
          : 'Final round ended in a tie!';
      els.ttStatusBanner.textContent = `🤝 Round ${tt.roundNumber} Tie! ${nextMsg}`;
      els.ttResultHeadline.textContent = `🤝 Round ${tt.roundNumber} Tied!`;
      els.ttResultSub.textContent = `${nextMsg} (${playerX?.name}: ${playerX?.score || 0} • ${playerO?.name}: ${playerO?.score || 0})`;
    }
  }

  const winSet = new Set(tt.winningLine || []);
  const justPlacedIdx = tt.lastMove ? tt.lastMove.cellIndex : null;
  const ghostChar = activePlayer?.symbol === 'X' ? '✕' : '◯';

  els.ttBoard.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const val = tt.board[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.cell = String(i);
    const isWin = winSet.has(i);
    const isJustPlaced = justPlacedIdx === i;

    btn.className = [
      'tt-cell',
      val === 'X' ? 'sym-x' : val === 'O' ? 'sym-o' : '',
      isJustPlaced ? 'just-placed' : '',
      isWin ? 'win-cell' : '',
    ]
      .filter(Boolean)
      .join(' ');

    btn.disabled = !canIClick || val !== null;
    btn.setAttribute('aria-label', `Cell ${i + 1}${val ? `, ${val}` : ', empty'}`);

    if (val) {
      btn.innerHTML = `<span class="tt-mark">${val === 'X' ? '✕' : '◯'}</span>`;
    } else if (canIClick) {
      btn.innerHTML = `<span class="tt-ghost-mark">${ghostChar}</span>`;
    }

    btn.addEventListener('click', () => {
      if (!canIClick || val !== null) return;
      state.socket.emit('tt:move', { cellIndex: i }, (res) => {
        if (res && !res.accepted && res.reason) {
          showToast(res.reason, true);
        }
      });
    });

    els.ttBoard.appendChild(btn);
  }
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
      clearTimers();
      window.soundFX.stopSuspenseMusic();
      window.soundFX.stopVoice();
      setHostSpeaking(false);
      renderLobby();
      showScreen('lobby');
    }
  });

  socket.on('room:kicked', (data) => {
    clearTimers();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    setHostSpeaking(false);
    state.room = null;
    showScreen('home');
    showToast(data?.reason || 'Removed from room.', true);
  });

  socket.on('room:back_to_lobby', () => {
    clearTimers();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    setHostSpeaking(false);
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

  function renderClaimedOptions() {
    const claimed = state.claimedOptions || {};
    const me = (state.latestScoreboard || []).find((p) => p.id === state.playerId);
    const amEliminated = Boolean(me && me.eliminated);
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      const idx = btn.dataset.optionIndex;
      const claimer = claimed[idx];
      const tagEl = btn.querySelector('.kbc-claimed-tag');
      if (claimer) {
        const isMine = claimer.playerId === state.playerId;
        btn.classList.toggle('locked-choice', isMine);
        btn.classList.toggle('claimed-other', !isMine);
        btn.disabled = true;
        if (tagEl) {
          tagEl.textContent = isMine
            ? '🔒 You'
            : `🔒 ${claimer.avatar || ''} ${claimer.name}`.trim();
          tagEl.classList.remove('hidden');
        }
      } else {
        btn.classList.remove('claimed-other');
        if (tagEl) {
          tagEl.textContent = '';
          tagEl.classList.add('hidden');
        }
        if (state.clockRunning && state.myLockedOption === null && !amEliminated) {
          btn.disabled = false;
        }
      }
    });
  }

  // Phase 0: Speak "Agla sawaal [Prize] ke liye!" completely -> pause 2s -> emit kbc:ready_done
  socket.on('kbc:get_ready', (data) => {
    clearTimers();
    window.soundFX.stopSuspenseMusic();
    state.clockRunning = false;
    state.myLockedOption = null;
    state.latestLockedIds = new Set();
    state.claimedOptions = {};
    showScreen('kbc');

    const prizeLabel = formatRupeesSafe(data.prizeAmount, data.prizeLabel);
    const spokenPrize = window.soundFX.prizeToSpeech(data.prizeAmount, prizeLabel);

    els.kbcRoundBadge.textContent = `Q ${data.roundNumber} / ${data.totalRounds}`;
    els.kbcPrizeBadge.textContent = prizeLabel;
    els.kbcCatBadge.textContent = (data.category || 'GK').toUpperCase();
    els.kbcDiffBadge.textContent = (data.difficulty || 'EASY').toUpperCase();
    setClockDisplay(1, 1);
    els.kbcTimerText.textContent = String(state.room?.gameSettings?.secondsPerQuestion || 15);

    renderLadder(data.ladder, data.roundNumber);
    renderScoreboard(data.scoreboard);
    els.kbcReadyPrize.textContent = `Sawaal #${data.roundNumber} — ${prizeLabel} ke liye!`;
    els.kbcReadyTitle.textContent =
      data.difficulty === 'expert'
        ? '🔥 Jackpot Sawaal! Taiyaar Ho Jaiye!'
        : `Get Ready for ${prizeLabel}!`;
    const soloPlayer = (data.scoreboard || []).length === 1 ? data.scoreboard[0] : null;
    const isFirstQuestion = data.roundNumber === 1;
    const greetingPrefix = isFirstQuestion
      ? soloPlayer
        ? `Namaskar ${withJi(soloPlayer.name)}! `
        : 'Namaskar! '
      : soloPlayer
      ? `${withJi(soloPlayer.name)}, `
      : '';
    const greetingHindi = isFirstQuestion
      ? soloPlayer
        ? `नमस्कार ${withJiHi(soloPlayer.name)}! `
        : 'नमस्कार! '
      : soloPlayer
      ? `${withJiHi(soloPlayer.name)}, `
      : '';
    const greetingHinglish = greetingPrefix;
    const qLabelHi = isFirstQuestion ? 'पहला सवाल' : 'अगला सवाल';
    const qLabelEn = isFirstQuestion ? 'Pehla sawaal' : 'Agla sawaal';

    els.kbcHostStatus.textContent = `${greetingPrefix}${qLabelEn} ${prizeLabel} ke liye...`;
    els.kbcReadyPanel.classList.remove('hidden');
    els.kbcQuestionPanel.classList.add('hidden');
    els.kbcResultPanel.classList.add('hidden');
    els.kbcStartClockNowBtn.classList.add('hidden');

    setHostSpeaking(true);
    window.soundFX.playQuestionIntro();
    window.soundFX.speakSequence(
      [
        {
          text: `${greetingHindi}${qLabelHi}, ${prizeLabel} के लिए! तैयार हो जाइए।`,
          hinglishText: `${greetingHinglish}${qLabelEn}, ${spokenPrize} ke liye! Taiyaar ho jaiye.`,
          lang: 'hi-IN',
          semitones: -3.4,
          speed: 1.18,
        },
      ],
      () => {
        setHostSpeaking(false);
        if (isHost()) {
          state.socket.emit('kbc:ready_done', { roundNumber: data.roundNumber });
        }
      },
      { pauseAfterMs: 2000, mutedWaitMs: 2000, safetyMs: 11000 }
    );
  });

  // Phase 1: Display question -> speak English THEN Hindi -> pause 2s -> emit kbc:start_clock
  socket.on('kbc:question', (data) => {
    clearTimers();
    state.clockRunning = false;
    state.myLockedOption = null;
    state.latestLockedIds = new Set();
    state.claimedOptions = {};
    showScreen('kbc');

    const lang = data.language || 'both';
    const prizeLabel = formatRupeesSafe(data.prizeAmount, data.prizeLabel);

    els.kbcRoundBadge.textContent = `Q ${data.roundNumber} / ${data.totalRounds}`;
    els.kbcPrizeBadge.textContent = prizeLabel;
    els.kbcCatBadge.textContent = (data.category || 'GK').toUpperCase();
    els.kbcDiffBadge.textContent = (data.difficulty || 'EASY').toUpperCase();
    setClockDisplay(1, 1);
    els.kbcTimerText.textContent = String(Math.round(data.timeLimitMs / 1000));

    renderLadder(data.ladder, data.roundNumber);
    renderScoreboard(data.scoreboard);

    els.kbcReadyPanel.classList.add('hidden');
    els.kbcResultPanel.classList.add('hidden');
    els.kbcQuestionPanel.classList.remove('hidden');
    els.kbcLockStatusBanner.classList.add('hidden');
    els.kbcStartClockNowBtn.classList.toggle('hidden', !isHost());
    els.kbcHostStatus.textContent =
      '🎙️ Host sawaal padh rahe hain (English & Hindi)... Buttons unlock when 15s timer starts!';

    if (lang === 'hi') {
      els.kbcQuestionText.textContent = data.questionHi;
      els.kbcQuestionTextHi.textContent = '';
    } else if (lang === 'en') {
      els.kbcQuestionText.textContent = data.question;
      els.kbcQuestionTextHi.textContent = '';
    } else {
      els.kbcQuestionText.textContent = data.question;
      els.kbcQuestionTextHi.textContent = data.questionHi;
    }

    els.kbcOptionsGrid.innerHTML = '';

    data.options.forEach((optEn, idx) => {
      const optHi = (data.optionsHi && data.optionsHi[idx]) || optEn;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kbc-option-btn';
      btn.dataset.optionIndex = String(idx);
      btn.disabled = true;

      let optionBodyHtml = '';
      if (lang === 'hi') {
        optionBodyHtml = `<span>${escapeHtml(optHi)}</span>`;
      } else if (lang === 'en') {
        optionBodyHtml = `<span>${escapeHtml(optEn)}</span>`;
      } else {
        optionBodyHtml =
          optEn === optHi
            ? `<span>${escapeHtml(optEn)}</span>`
            : `<span class="kbc-opt-texts"><span>${escapeHtml(optEn)}</span><span class="kbc-opt-hi">${escapeHtml(optHi)}</span></span>`;
      }

      btn.innerHTML = `
        <span class="kbc-opt-diamond">◆ ${LETTERS[idx]}:</span>
        ${optionBodyHtml}
        <span class="kbc-claimed-tag hidden"></span>
      `;

      btn.addEventListener('click', () => {
        if (!state.clockRunning || state.myLockedOption !== null) return;
        state.socket.emit('kbc:answer', { optionIndex: idx }, (res) => {
          if (res && res.accepted) {
            state.myLockedOption = idx;
            btn.classList.add('locked-choice');
            els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((b) => {
              b.disabled = true;
            });
            const sec = (res.responseTimeMs / 1000).toFixed(2);
            els.kbcHostStatus.textContent = `Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s)`;
            els.kbcLockStatusBanner.textContent = res.soloImmediate
              ? `🔒 Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s) — Checking answer...`
              : `🔒 Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s) — Timer khatam hone ka intezaar karein...`;
            els.kbcLockStatusBanner.classList.remove('hidden');
            setHostSpeaking(true);
            window.soundFX.playLock();
            window.soundFX.speak(`ऑप्शन ${LETTERS[idx]}, लॉक किया जाए!`, {
              lang: 'hi-IN',
              hinglishText: `Option ${LETTERS[idx]}, lock kiya jaaye!`,
              semitones: -3.4,
              speed: 1.18,
            });
          } else if (res && res.reason) {
            showToast(res.reason, true);
          }
        });
      });
      els.kbcOptionsGrid.appendChild(btn);
    });

    // Speak English FIRST, then Hindi AFTER English, then pause 2s before starting 15s clock!
    const speechItems = [];
    if (lang === 'hi') {
      speechItems.push({
        text: data.questionHi,
        hinglishText: data.questionHinglish,
        lang: 'hi-IN',
        semitones: -3.4,
        speed: 1.16,
      });
    } else if (lang === 'en') {
      speechItems.push({
        text: data.question,
        lang: 'en-IN',
        semitones: -3.4,
        speed: 1.16,
      });
    } else {
      speechItems.push({
        text: data.question,
        lang: 'en-IN',
        semitones: -3.4,
        speed: 1.16,
      });
      speechItems.push({
        text: data.questionHi,
        hinglishText: data.questionHinglish,
        lang: 'hi-IN',
        semitones: -3.4,
        speed: 1.16,
      });
    }

    setHostSpeaking(true);
    window.soundFX.speakSequence(
      speechItems,
      () => {
        setHostSpeaking(false);
        if (isHost() && !state.clockRunning) {
          state.socket.emit('kbc:start_clock', { roundNumber: data.roundNumber });
        }
      },
      { pauseAfterMs: 2000, mutedWaitMs: 2000, safetyMs: 25000 }
    );
  });

  // Phase 2: 2s pause after narration done -> 15s clock begins & A/B/C/D unlock for active players!
  socket.on('kbc:clock_start', (data) => {
    const me = (state.latestScoreboard || []).find((p) => p.id === state.playerId);
    const amEliminated = Boolean(me && me.eliminated);
    state.clockRunning = !amEliminated;
    setHostSpeaking(false);
    els.kbcStartClockNowBtn.classList.add('hidden');
    els.kbcHostStatus.textContent = amEliminated
      ? '❌ You were eliminated! Watching remaining players...'
      : '⏱️ Samay shuru hota hai ab! Click your answer now!';
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = amEliminated;
    });
    renderClaimedOptions();
    window.soundFX.startSuspenseMusic();
    startQuestionTimer(data.timeLimitMs, data.startedAt);
  });

  socket.on('kbc:player_locked', (data) => {
    state.latestLockedIds = new Set(data.lockedPlayerIds || []);
    if (data.claimedOptions) {
      state.claimedOptions = data.claimedOptions;
      renderClaimedOptions();
    }
    renderScoreboard(state.latestScoreboard, state.latestLockedIds);
    if (data.soloImmediate) {
      state.clockRunning = false;
      if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
      }
      window.soundFX.stopSuspenseMusic();
    }
  });

  // Phase 3: Ask Computer Mahashay -> reveal Green/Red -> speak Sahi/Galat jawaab -> pause 2s -> emit result_done
  socket.on('kbc:round_result', (data) => {
    clearTimers();
    state.clockRunning = false;
    setClockDisplay(0, 1);

    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = true;
    });

    const isSoloLocked = data.endedReason === 'solo_locked';
    const checkPromptEn = isSoloLocked
      ? 'Computer mahashay, batayein iska sahi jawaab kya hai?'
      : 'Samay samapt! Computer mahashay, batayein iska sahi jawaab kya hai?';
    const checkPromptHi = isSoloLocked
      ? 'कंप्यूटर महाशय, बताइए इसका सही जवाब क्या है?'
      : 'समय समाप्त! कंप्यूटर महाशय, बताइए इसका सही जवाब क्या है?';

    els.kbcQuestionPanel.classList.remove('hidden');
    els.kbcResultPanel.classList.remove('hidden');
    els.kbcStartClockNowBtn.classList.add('hidden');
    els.kbcLockStatusBanner.classList.add('hidden');
    els.kbcHostStatus.textContent = checkPromptEn;
    els.kbcResultEmoji.textContent = '🖥️';
    els.kbcResultHeadline.textContent = 'Computer mahashay, batayein iska sahi jawaab kya hai?';
    els.kbcCorrectAnswerLine.textContent = 'Checking locked option...';
    els.kbcRoundBreakdown.innerHTML = '';
    els.kbcFunFact.textContent = '';
    els.kbcNextBtn.classList.add('hidden');

    setHostSpeaking(true);
    window.soundFX.playDrumroll();

    window.soundFX.speakSequence(
      [
        {
          text: checkPromptHi,
          hinglishText: checkPromptEn,
          lang: 'hi-IN',
          semitones: -3.4,
          speed: 1.18,
        },
      ],
      () => {
        renderScoreboard(data.scoreboard, new Set());
        const lang = data.language || 'both';
        const prizeLabel = formatRupeesSafe(data.prizeAmount, data.prizeLabel);
        const myEntry = (data.scoreboard || []).find((p) => p.id === state.playerId);
        const myWonPrizeLabel = (myEntry && myEntry.prizeLabel) || '₹0';
        const spokenMyWon = window.soundFX.prizeToSpeech(myEntry?.score || 0, myWonPrizeLabel);
        const ansText =
          lang === 'hi'
            ? data.correctOptionHi
            : lang === 'en' || data.correctOption === data.correctOptionHi
            ? data.correctOption
            : `${data.correctOption} (${data.correctOptionHi})`;

        // Reveal Green/Red directly on A/B/C/D boxes (keep claimed tags visible)
        els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
          const idx = Number(btn.dataset.optionIndex);
          btn.classList.remove('locked-choice', 'claimed-other');
          if (idx === data.correctIndex) {
            btn.classList.add('correct');
          } else if (state.myLockedOption === idx) {
            btn.classList.add('wrong');
          }
        });

        els.kbcCorrectAnswerLine.textContent = `Sahi Jawaab: Option ${LETTERS[data.correctIndex]} — ${ansText}`;

        const isMultiplayer = (data.scoreboard || []).length > 1;
        const iLocked = state.myLockedOption !== null;
        const iWasCorrect = iLocked && state.myLockedOption === data.correctIndex;
        let revealSpeechItem = null;

        const myDisplayJi = withJi(myEntry?.name || getPlayerName());
        const myDisplayJiHi = withJiHi(myEntry?.name || getPlayerName());

        if (!isMultiplayer && iLocked && !iWasCorrect) {
          els.kbcResultEmoji.textContent = '📚';
          els.kbcHostStatus.textContent = `Galat jawaab, ${myDisplayJi}! Safe Prize: ${myWonPrizeLabel} — Next baar aaiye aur padhai karke!`;
          els.kbcResultHeadline.textContent = `Galat Jawaab, ${myDisplayJi}! Safe Prize: ${myWonPrizeLabel}! Next baar aaiye aur padhai karke! 📚`;
          window.soundFX.playWrong();
          revealSpeechItem = {
            text: `गलत जवाब, ${myDisplayJiHi}! आप यह खेल हार गए हैं। आपकी सुरक्षित जीती राशि है ${spokenMyWon}। नेक्स्ट बार आइए और पढ़ाई करके!`,
            hinglishText: `Galat jawaab, ${myDisplayJi}! Aap haar gaye hain. Aapki surakshit rashi hai ${spokenMyWon}. Next baar aaiye aur padhai karke!`,
            lang: 'hi-IN',
            semitones: -3.6,
            speed: 1.15,
          };
        } else if (data.winner) {
          const sec = (data.winner.responseTimeMs / 1000).toFixed(2);
          const isMe = data.winner.id === state.playerId;
          const winnerJi = withJi(data.winner.name);
          const winnerJiHi = withJiHi(data.winner.name);
          const spokenWon = window.soundFX.prizeToSpeech(data.winner.prizeWon, data.winner.prizeWonLabel);
          els.kbcResultEmoji.textContent = isMe ? '🥳' : data.winner.avatar;
          els.kbcHostStatus.textContent = `Sahi Jawaab! Wah! Adbhut! ${winnerJi} ne jeete ${data.winner.prizeWonLabel}!`;
          els.kbcResultHeadline.textContent = `SAHI JAWAAB! ${winnerJi} won ${data.winner.prizeWonLabel} in ${sec}s! 🎉`;

          if (iLocked && !iWasCorrect) {
            window.soundFX.playWrong();
          } else {
            window.soundFX.playCorrect();
          }
          if (isMe) launchConfetti();
          revealSpeechItem = {
            text: `सही जवाब! वाह! अद्भुत! ${winnerJiHi} ने जीते ${spokenWon}!`,
            hinglishText: `Sahi jawaab! Wah! Adbhut! ${winnerJi} ne jeete ${spokenWon}!`,
            lang: 'hi-IN',
            semitones: -2.6,
            speed: 1.18,
          };
        } else if (isMultiplayer && iLocked && !iWasCorrect) {
          els.kbcResultEmoji.textContent = '💪';
          els.kbcHostStatus.textContent = `Galat jawaab, ${myDisplayJi}! Keep playing — agla sawaal aa raha hai!`;
          els.kbcResultHeadline.textContent = `Galat Jawaab, ${myDisplayJi}! Sahi jawaab hai Option ${LETTERS[data.correctIndex]} — Agle sawaal par jeetein! 💪`;
          window.soundFX.playWrong();
          revealSpeechItem = {
            text: `गलत जवाब, ${myDisplayJiHi}! कोई बात नहीं, आप आगे भी खेल सकते हैं! सही जवाब है ऑप्शन ${LETTERS[data.correctIndex]}, ${data.correctOptionHi || data.correctOption}.`,
            hinglishText: `Galat jawaab, ${myDisplayJi}! Koi baat nahi, aap aage bhi khel sakte hain! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}, ${data.correctOption}.`,
            lang: 'hi-IN',
            semitones: -3.4,
            speed: 1.16,
          };
        } else {
          els.kbcResultEmoji.textContent = '⏰';
          els.kbcHostStatus.textContent = `Samay samapt! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}!`;
          els.kbcResultHeadline.textContent = `Samay Samapt! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}.`;
          window.soundFX.playWrong();
          revealSpeechItem = {
            text: `समय समाप्त! सही जवाब है ऑप्शन ${LETTERS[data.correctIndex]}, ${data.correctOptionHi || data.correctOption}.`,
            hinglishText: `Samay samapt! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}, ${data.correctOption}.`,
            lang: 'hi-IN',
            semitones: -3.4,
            speed: 1.16,
          };
        }

        els.kbcRoundBreakdown.innerHTML = '';
        (data.roundSubmissions || []).forEach((sub) => {
          const item = document.createElement('div');
          const cls = sub.isWinner ? 'winner' : sub.isCorrect ? 'right' : 'wrong';
          item.className = `breakdown-item ${cls}`;

          const pickedText =
            sub.optionIndex !== null
              ? `Option ${LETTERS[sub.optionIndex]} in ${(sub.responseTimeMs / 1000).toFixed(2)}s`
              : 'No answer';
          const statusBadge = sub.isWinner
            ? `<span class="badge badge-gold">🏆 +${prizeLabel}</span>`
            : sub.isCorrect
            ? '<span class="badge badge-green">✔ Sahi (Slower)</span>'
            : isMultiplayer
            ? `<span class="badge badge-purple">❌ Wrong (Active • ${sub.finalPrizeLabel || '₹0'})</span>`
            : `<span class="badge badge-purple">❌ Lost (Kept ${sub.finalPrizeLabel || '₹0'})</span>`;

          item.innerHTML = `
            <div>
              <strong>${sub.avatar} ${escapeHtml(sub.name)}</strong>
              <div class="muted" style="font-size:0.82rem">${pickedText}</div>
            </div>
            ${statusBadge}
          `;
          els.kbcRoundBreakdown.appendChild(item);
        });

        const factText =
          lang === 'hi'
            ? data.funFactHi
            : lang === 'en'
            ? data.funFact
            : `${data.funFact} | ${data.funFactHi}`;
        els.kbcFunFact.textContent = `💡 ${factText}`;
        els.kbcNextBtn.classList.toggle('hidden', !isHost());

        window.soundFX.speakSequence(
          [revealSpeechItem],
          () => {
            setHostSpeaking(false);
            if (isHost()) {
              state.socket.emit('kbc:result_done', { roundNumber: data.roundNumber });
            }
          },
          { pauseAfterMs: 2000, mutedWaitMs: 2500, safetyMs: 12000 }
        );
      },
      { pauseAfterMs: 350, mutedWaitMs: 1200, safetyMs: 7000 }
    );
  });

  socket.on('kbc:game_over', (data) => {
    clearTimers();
    showScreen('podium');
    window.soundFX.playFanfare();
    launchConfetti();

    const winner = data.winner;
    const winnerJi = winner ? withJi(winner.name) : '';
    const winnerJiHi = winner ? withJiHi(winner.name) : '';

    if (data.endedByElimination) {
      els.podiumTitle.textContent = winner
        ? `${winner.avatar} ${winnerJi} Won ${winner.prizeLabel || '₹0'}!`
        : 'Game Over!';
      els.podiumSubtitle.textContent = '📚 Next baar aaiye aur padhai karke! Keep learning & try again!';
    } else {
      els.podiumTitle.textContent = winner
        ? `${winner.avatar} ${winnerJi} — ${winner.prizeLabel || '₹0'}!`
        : 'Quiz Complete!';
      els.podiumSubtitle.textContent =
        winner && winner.score >= 70000000
          ? '👑 MAHA-VIJETA! ₹7 Crore Jackpot Achieved!'
          : 'Final KBC Winnings & Awards (Target: ₹7 Crore)';
    }

    if (winner && !data.endedByElimination) {
      const spokenTotal = window.soundFX.prizeToSpeech(winner.score, winner.prizeLabel);
      window.soundFX.speak(
        `बधाई हो ${winnerJiHi}! आपने इस खेल में जीते हैं ${spokenTotal}!`,
        {
          lang: 'hi-IN',
          hinglishText: `Badhaai ho ${winnerJi}! Aapne is khel mein jeete hain ${spokenTotal}!`,
          semitones: -2.8,
          speed: 1.18,
        }
      );
    } else if (data.endedByElimination) {
      const spokenWon = window.soundFX.prizeToSpeech(winner?.score || 0, winner?.prizeLabel);
      window.soundFX.speak(
        `${winnerJiHi ? winnerJiHi + ', ' : ''}आपकी जीती हुई राशि है ${spokenWon}। नेक्स्ट बार आइए और पढ़ाई करके!`,
        {
          lang: 'hi-IN',
          hinglishText: `${winnerJi ? winnerJi + ', ' : ''}Aapki jeeti hui rashi hai ${spokenWon}. Next baar aaiye aur padhai karke!`,
          semitones: -3.4,
          speed: 1.16,
        }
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
          <span class="badge badge-gold">💰 ${p.prizeLabel || '₹0'}</span>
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

  // ================= RAJA MANTRI CHOR SIPAHI EVENTS =================
  socket.on('cs:dealing', (data) => {
    clearTimers();
    state.csSecretChit = null;
    state.csLastTickSec = null;
    state.csBluffsByPlayer.clear();
    state.csLatestScoreboard = data.scoreboard || [];
    state.csPhaseState = { phase: 'dealing', scoreboard: data.scoreboard };
    showScreen('chor_sipahi');

    els.csRoundBadge.textContent = `Round ${data.roundNumber} / ${data.totalRounds}`;
    els.csPhaseBadge.textContent = 'DEALING CHITS';
    els.csTimerBar.style.width = '100%';
    els.csTimerText.textContent = '--';
    els.csDeclareRajaBtn.classList.add('hidden');
    els.csRoundResultBox.classList.add('hidden');
    if (els.csTossStage) {
      els.csTossStage.classList.remove('hidden');
    }
    els.csBannerMessage.textContent = '📜 Tossing 4 folded chits up! Catch your secret parchi...';
    window.soundFX.playQuestionIntro();
    window.soundFX.playPop();
    renderCsSecretChit();
    renderCsCourt();
  });

  socket.on('cs:your_chit', (data) => {
    state.csSecretChit = data;
    renderCsSecretChit();
  });

  socket.on('cs:raja_phase', (data) => {
    state.csLatestScoreboard = data.scoreboard || [];
    state.csPhaseState = { phase: 'raja_reveal', rajaId: data.rajaId, scoreboard: data.scoreboard };
    showScreen('chor_sipahi');
    if (els.csTossStage) {
      els.csTossStage.classList.add('hidden');
    }

    const iAmRaja = data.rajaId === state.playerId;
    els.csPhaseBadge.textContent = 'RAJA REVEAL';
    els.csDeclareRajaBtn.classList.toggle('hidden', !iAmRaja);
    els.csBannerMessage.textContent = iAmRaja
      ? '👑 You are the Raja! Click "Mera Mantri Kaun?" to reveal yourself!'
      : '👑 Waiting for the Raja to reveal themselves...';
    renderCsCourt();
  });

  socket.on('cs:mantri_phase', (data) => {
    state.csLatestScoreboard = data.scoreboard || [];
    state.csPhaseState = {
      phase: 'mantri_guess',
      rajaId: data.rajaId,
      mantriId: data.mantriId,
      suspectIds: data.suspectIds,
      scoreboard: data.scoreboard,
    };
    showScreen('chor_sipahi');
    if (els.csTossStage) {
      els.csTossStage.classList.add('hidden');
    }

    els.csPhaseBadge.textContent = 'CATCH THE CHOR!';
    els.csDeclareRajaBtn.classList.add('hidden');
    const iAmMantri = data.mantriId === state.playerId;
    els.csBannerMessage.textContent = iAmMantri
      ? '📜 You are Mantri! Tap one of the 2 Suspects below to catch the Chor!'
      : '📜 Raja & Mantri revealed! Watching Mantri pick between the 2 Suspects...';
    window.soundFX.playLock();
    startCsTimer(data.timeLimitMs, data.startedAt);
    renderCsCourt();
  });

  socket.on('cs:bluff', (data) => {
    state.csBluffsByPlayer.set(data.playerId, data.text);
    renderCsCourt();
  });

  socket.on('cs:round_result', (data) => {
    clearTimers();
    state.csLatestScoreboard = data.scoreboard || [];
    state.csPhaseState = {
      phase: 'round_result',
      reveals: data.reveals,
      scoreboard: data.scoreboard,
    };
    showScreen('chor_sipahi');
    if (els.csTossStage) {
      els.csTossStage.classList.add('hidden');
    }

    els.csPhaseBadge.textContent = data.caught ? 'CHOR CAUGHT!' : 'CHOR ESCAPED!';
    els.csTimerBar.style.width = '0%';
    els.csTimerText.textContent = '0s';
    els.csDeclareRajaBtn.classList.add('hidden');
    els.csRoundResultBox.classList.remove('hidden');
    els.csNextRoundBtn.classList.toggle('hidden', !isHost());

    if (data.caught) {
      els.csBannerMessage.textContent = '🎉 Mantri caught the Chor! Mantri keeps +800 points!';
      els.csResultHeadline.textContent = '🎉 Chor Pakda Gaya!';
      els.csResultSub.textContent = 'Raja +1000 • Mantri +800 • Sipahi +500 • Chor +0';
      window.soundFX.playCorrect();
      launchConfetti();
    } else {
      els.csBannerMessage.textContent =
        data.reason === 'timeout'
          ? '⏰ Time up! Chor escaped and stole Mantri’s +800 points!'
          : '🥷 Oops! Wrong guess — Chor stole Mantri’s +800 points!';
      els.csResultHeadline.textContent = '🥷 Chor Bhaag Gaya (+800 pts)!';
      els.csResultSub.textContent = 'Raja +1000 • Chor +800 (Stolen!) • Sipahi +500 • Mantri +0';
      window.soundFX.playWrong();
    }

    renderCsCourt();
  });

  socket.on('cs:game_over', (data) => {
    clearTimers();
    showScreen('podium');
    window.soundFX.playFanfare();
    launchConfetti();

    const winner = data.winner;
    els.podiumTitle.textContent = winner
      ? `${winner.avatar} ${winner.name} — Maharaja of the Court!`
      : 'Match Complete!';
    els.podiumSubtitle.textContent = '👑 Raja Mantri Chor Sipahi — Final Scoreboard';

    els.podiumStandings.innerHTML = '';
    data.scoreboard.forEach((p, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const row = document.createElement('div');
      row.className = `podium-row ${idx === 0 ? 'rank-1' : ''}`;
      row.innerHTML = `
        <div class="inline-controls">
          <span style="font-size:1.35rem">${medal}</span>
          <span style="font-size:1.4rem">${p.avatar}</span>
          <strong>${escapeHtml(p.name)}</strong>
        </div>
        <div class="inline-controls">
          <span class="muted">👑×${p.rajaCount} • 🔍×${p.chorCaughtCount}</span>
          <span class="badge badge-gold">⭐ ${p.score} pts</span>
        </div>
      `;
      els.podiumStandings.appendChild(row);
    });

    els.podiumAwards.innerHTML = '';
    if (data.awards?.bestDetective) {
      const bd = data.awards.bestDetective;
      const chip = document.createElement('span');
      chip.className = 'badge badge-info';
      chip.textContent = `🔍 Top Detective: ${bd.name} (${bd.chorCaughtCount} caught)`;
      els.podiumAwards.appendChild(chip);
    }
    if (data.awards?.sneakiestChor) {
      const sc = data.awards.sneakiestChor;
      const chip = document.createElement('span');
      chip.className = 'badge badge-purple';
      chip.textContent = `🥷 Sneakiest Chor: ${sc.name} (${sc.chorEscapedCount} escaped)`;
      els.podiumAwards.appendChild(chip);
    }

    const host = isHost();
    els.playAgainBtn.classList.toggle('hidden', !host);
    els.backToLobbyBtn.classList.toggle('hidden', !host);
    els.waitingHostNote.classList.toggle('hidden', host);
  });

  // ================= TIK TAK TOE EVENTS =================
  socket.on('tt:state', (data) => {
    const prevMoveCount = state.ttState ? state.ttState.moveCount : -1;
    const prevPhase = state.ttState ? state.ttState.phase : null;
    showScreen('tiktak');
    renderTikTakScreen(data);

    if (data.phase === 'playing') {
      if (data.moveCount > prevMoveCount && data.moveCount > 0) {
        window.soundFX.playPop();
      }
      startTtTimer(data.turnLimitMs, data.turnStartedAt);
    } else if (data.phase === 'round_result' && prevPhase !== 'round_result') {
      if (data.roundWinnerId) {
        window.soundFX.playCorrect();
        launchConfetti();
      } else {
        window.soundFX.playWrong();
      }
    }
  });

  socket.on('tt:game_over', (data) => {
    clearTimers();
    showScreen('podium');
    window.soundFX.playFanfare();
    launchConfetti();

    const winner = data.winner;
    els.podiumTitle.textContent = data.isTie
      ? '🤝 Tied Series! Great Battle!'
      : winner
      ? `${winner.avatar} ${winner.name} Wins Tik Tak Toe!`
      : 'Match Complete!';
    els.podiumSubtitle.textContent = `⚡ Tik Tak Toe (Classic 3×3) — ${data.roundsPlayed} Round(s)`;

    els.podiumStandings.innerHTML = '';
    (data.scoreboard || []).forEach((p, idx) => {
      const medal = idx === 0 ? '🥇' : '🥈';
      const row = document.createElement('div');
      row.className = `podium-row ${idx === 0 && !data.isTie ? 'rank-1' : ''}`;
      row.innerHTML = `
        <div class="inline-controls">
          <span style="font-size:1.35rem">${medal}</span>
          <span style="font-size:1.4rem">${p.avatar}</span>
          <strong>${escapeHtml(p.name)} (${p.symbol === 'X' ? '✕' : '◯'})</strong>
        </div>
        <div class="inline-controls">
          <span class="badge badge-gold">⭐ ${p.score} Win(s)</span>
        </div>
      `;
      els.podiumStandings.appendChild(row);
    });

    els.podiumAwards.innerHTML = '';
    const chip = document.createElement('span');
    chip.className = 'badge badge-info';
    chip.textContent = '🎯 Classic 3×3 Rules';
    els.podiumAwards.appendChild(chip);

    const host = isHost();
    els.playAgainBtn.classList.toggle('hidden', !host);
    els.backToLobbyBtn.classList.toggle('hidden', !host);
    els.waitingHostNote.classList.toggle('hidden', host);
  });
}

function bindEvents() {
  els.voiceToggleBtn.addEventListener('click', () => {
    window.soundFX.voiceEnabled = !window.soundFX.voiceEnabled;
    if (!window.soundFX.voiceEnabled) {
      window.soundFX.stopVoice();
      setHostSpeaking(false);
    }
    els.voiceToggleBtn.textContent = window.soundFX.voiceEnabled ? '🎙️ Voice On' : '🎙️ Voice Off';
  });

  els.soundToggleBtn.addEventListener('click', () => {
    window.soundFX.muted = !window.soundFX.muted;
    if (window.soundFX.muted) {
      window.soundFX.stopSuspenseMusic();
      window.soundFX.stopVoice();
      setHostSpeaking(false);
    }
    els.soundToggleBtn.textContent = window.soundFX.muted ? '🔇 Muted' : '🔊 Music On';
  });

  els.quickPlayBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    const botSel = els.quickBotsCount.value;
    const isLocalP2 = botSel === 'local';
    state.socket.emit(
      'room:create',
      {
        playerName: getPlayerName(),
        avatar: state.selectedAvatar,
        gameId: state.selectedHomeGameId,
        botCount: isLocalP2 ? 0 : Number(botSel),
        botDifficulty: els.quickBotDiff.value,
        localPlayer2Name: isLocalP2 ? 'Player 2' : '',
        localPlayer2Avatar: '🐼',
      },
      (res) => {
        if (res?.ok) {
          if (res.playerId) state.playerId = res.playerId;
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
          if (res.playerId) state.playerId = res.playerId;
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
        if (res.playerId) state.playerId = res.playerId;
        state.room = res.room;
        renderLobby();
        showScreen('lobby');
      }
    );
  });

  els.leaveRoomBtn.addEventListener('click', () => {
    clearTimers();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    setHostSpeaking(false);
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

  els.addLocalPlayerBtn.addEventListener('click', () => {
    state.socket.emit('room:add_local_player', { name: 'Player 2', avatar: '🐼' }, (res) => {
      if (res && !res.ok && res.error) showToast(res.error, true);
    });
  });

  const pushSettings = () => {
    state.socket.emit('room:update_settings', {
      settings: {
        language: els.settingLanguage.value,
        difficulty: els.settingDifficulty.value,
        category: els.settingCategory.value,
        rounds: Number(els.settingRounds.value),
        secondsPerQuestion: Number(els.settingSeconds.value),
      },
    });
  };
  [
    els.settingLanguage,
    els.settingDifficulty,
    els.settingCategory,
    els.settingRounds,
    els.settingSeconds,
  ].forEach((el) => el.addEventListener('change', pushSettings));

  els.startGameBtn.addEventListener('click', () => {
    window.soundFX.ensureCtx();
    state.socket.emit('room:start_game', {}, (res) => {
      if (res && !res.ok) showToast(res.error, true);
    });
  });

  els.kbcNextBtn.addEventListener('click', () => {
    state.socket.emit('kbc:next');
  });

  els.csToggleHideBtn.addEventListener('click', () => {
    state.csChitHidden = !state.csChitHidden;
    renderCsSecretChit();
  });

  els.csDeclareRajaBtn.addEventListener('click', () => {
    state.socket.emit('cs:declare_raja');
  });

  els.csNextRoundBtn.addEventListener('click', () => {
    state.socket.emit('cs:next');
  });

  const pushCsSettings = () => {
    state.socket.emit('room:update_settings', {
      settings: {
        rounds: Number(els.csSettingRounds.value),
        guessSeconds: Number(els.csSettingSeconds.value),
      },
    });
  };
  [els.csSettingRounds, els.csSettingSeconds].forEach((el) =>
    el.addEventListener('change', pushCsSettings)
  );

  els.ttNextRoundBtn.addEventListener('click', () => {
    state.socket.emit('tt:next');
  });

  const chooseMark = (sym) => {
    const me = state.room?.slots
      ?.map((s) => s.occupant)
      .find((o) => o && o.id === state.playerId);
    const nextSym = me && me.symbol === sym ? null : sym;
    state.socket.emit('room:choose_symbol', { symbol: nextSym }, (res) => {
      if (res && !res.ok && res.error) {
        showToast(res.error, true);
      } else {
        window.soundFX.playPop();
      }
    });
  };
  els.ttReserveXBtn.addEventListener('click', () => chooseMark('X'));
  els.ttReserveOBtn.addEventListener('click', () => chooseMark('O'));

  const pushTtSettings = () => {
    state.socket.emit('room:update_settings', {
      settings: {
        rounds: Number(els.ttSettingRounds.value),
        turnSeconds: Number(els.ttSettingSeconds.value),
      },
    });
  };
  [els.ttSettingRounds, els.ttSettingSeconds].forEach((el) =>
    el.addEventListener('change', pushTtSettings)
  );

  els.kbcStartClockNowBtn.addEventListener('click', () => {
    window.soundFX.stopVoice();
    setHostSpeaking(false);
    els.kbcStartClockNowBtn.classList.add('hidden');
    state.socket.emit('kbc:start_clock', {});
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
  renderCsBluffButtons();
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
