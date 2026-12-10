const AVATARS = ['🦁', '🐼', '🦊', '🐸', '🦄', '🐙', '🐯', '🐨'];
const LETTERS = ['A', 'B', 'C', 'D'];
const STUDENT_LEVEL_LABELS = {
  easy: 'CLASS 6–10',
  medium: 'GRADUATION',
  hard: 'MASTER’S',
  expert: 'MASTER’S',
};
const CLOCK_CIRCUMFERENCE = 2 * Math.PI * 52;

const state = {
  socket: null,
  playerId: null,
  games: [],
  selectedHomeGameId: 'kbc',
  selectedAvatar: AVATARS[0],
  room: null,
  csSecretChit: null,
  csChitHidden: false,
  csLatestScoreboard: [],
  csPhaseState: null,
  csVoiceByPlayer: new Map(),
  csMicOn: false,
  csMicSpeaking: false,
  csMicStream: null,
  csMicAudioCtx: null,
  csMicAnalyser: null,
  csMicVadInterval: null,
  csMicLastSoundAt: 0,
  csRtcPeers: new Map(),
  csRtcStates: new Map(),
  csRemoteAudios: new Map(),
  ttState: null,
  timerInterval: null,
  kbcLockCheckInterval: null,
  kbcLifelineAnimInterval: null,
  kbcHiddenOptions: new Set(),
  kbcCurrentIsMilestone: false,
  revealTimeout: null,
  lastTickSec: null,
  clockRunning: false,
  myLockedOption: null,
  claimedOptions: {},
  latestScoreboard: [],
  latestLockedIds: new Set(),
  currentScreen: 'home',
  ignoreNextPopCount: 0,
  confettiRafId: null,
  fireworkBurstTimers: [],
  moneyRainCleanupTimer: null,
  deferredInstallPrompt: null,
  swRegistration: null,
  updateReady: false,
  kbcLifelineBusy: false,
  kbcLifelineTimeout: null,
  kbcRoundNumber: 0,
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
  voiceSpeedSelect: document.getElementById('voiceSpeedSelect'),
  soundToggleBtn: document.getElementById('soundToggleBtn'),
  leaveRoomBtn: document.getElementById('leaveRoomBtn'),

  playerNameInput: document.getElementById('playerNameInput'),
  playerNameError: document.getElementById('playerNameError'),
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
  kbcSettingsCard: document.getElementById('kbcSettingsCard'),
  chorSipahiSettingsCard: document.getElementById('chorSipahiSettingsCard'),
  ttSymbolCard: document.getElementById('ttSymbolCard'),
  ttReserveXBtn: document.getElementById('ttReserveXBtn'),
  ttReserveXStatus: document.getElementById('ttReserveXStatus'),
  ttReserveOBtn: document.getElementById('ttReserveOBtn'),
  ttReserveOStatus: document.getElementById('ttReserveOStatus'),
  tiktakSettingsCard: document.getElementById('tiktakSettingsCard'),
  csSettingRounds: document.getElementById('csSettingRounds'),
  ttSettingRounds: document.getElementById('ttSettingRounds'),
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
  kbcQuitBtn: document.getElementById('kbcQuitBtn'),
  kbcLife5050: document.getElementById('kbcLife5050'),
  kbcLifePhone: document.getElementById('kbcLifePhone'),
  kbcLifeAudience: document.getElementById('kbcLifeAudience'),
  kbcLifeExpert: document.getElementById('kbcLifeExpert'),
  kbcClockArc: document.getElementById('kbcClockArc'),
  kbcTimerText: document.getElementById('kbcTimerText'),
  kbcCenterTimer: document.getElementById('kbcCenterTimer'),
  kbcCenterTimerNum: document.getElementById('kbcCenterTimerNum'),
  kbcLifelinePanel: document.getElementById('kbcLifelinePanel'),
  kbcScoreboard: document.getElementById('kbcScoreboard'),
  kbcLadderList: document.getElementById('kbcLadderList'),
  kbcLadderPanel: document.getElementById('kbcLadderPanel'),
  kbcLadderToggleBtn: document.getElementById('kbcLadderToggleBtn'),
  kbcLadderCloseBtn: document.getElementById('kbcLadderCloseBtn'),
  kbcLadderBackdrop: document.getElementById('kbcLadderBackdrop'),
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

  csRoundBadge: document.getElementById('csRoundBadge'),
  csMyChitIcon: document.getElementById('csMyChitIcon'),
  csMyChitTitle: document.getElementById('csMyChitTitle'),
  csToggleHideBtn: document.getElementById('csToggleHideBtn'),
  csDeclareRajaBtn: document.getElementById('csDeclareRajaBtn'),
  csTossStage: document.getElementById('csTossStage'),
  csCourtGrid: document.getElementById('csCourtGrid'),
  csMicToggleBtn: document.getElementById('csMicToggleBtn'),
  csMicWave: document.getElementById('csMicWave'),
  csNextRoundBtn: document.getElementById('csNextRoundBtn'),

  ttRoundBadge: document.getElementById('ttRoundBadge'),
  ttModeBadge: document.getElementById('ttModeBadge'),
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
  moneyRainLayer: document.getElementById('moneyRainLayer'),
  siteFooter: document.getElementById('siteFooter'),
  installAppModal: document.getElementById('installAppModal'),
  installModalCloseBtn: document.getElementById('installModalCloseBtn'),
  installModalDoneBtn: document.getElementById('installModalDoneBtn'),
  installPromptRetryBtn: document.getElementById('installPromptRetryBtn'),
  footerDownloadAppBtn: document.getElementById('footerDownloadAppBtn'),
  appUpdateQuickBtn: document.getElementById('appUpdateQuickBtn'),
  footerUpdateAppBtn: document.getElementById('footerUpdateAppBtn'),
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
  if (state.kbcLockCheckInterval) {
    clearInterval(state.kbcLockCheckInterval);
    state.kbcLockCheckInterval = null;
  }
  if (state.kbcLifelineAnimInterval) {
    clearInterval(state.kbcLifelineAnimInterval);
    state.kbcLifelineAnimInterval = null;
  }
  if (state.kbcLifelineTimeout) {
    clearTimeout(state.kbcLifelineTimeout);
    state.kbcLifelineTimeout = null;
  }
  state.kbcLifelineBusy = false;
  if (state.revealTimeout) {
    clearTimeout(state.revealTimeout);
    state.revealTimeout = null;
  }
}

function setHostSpeaking(isSpeaking) {
  els.kbcVoiceWave.classList.toggle('hidden', !isSpeaking);
}

function isStandaloneApp() {
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      window.matchMedia?.('(display-mode: minimal-ui)').matches ||
      window.navigator.standalone === true ||
      String(document.referrer || '').startsWith('android-app://')
  );
}

function syncStandaloneMode() {
  document.documentElement.classList.toggle('is-standalone-app', isStandaloneApp());
}

function toggleInstallModal(forceOpen, { skipHistory = false } = {}) {
  if (!els.installAppModal) return;
  const wasOpen = !els.installAppModal.classList.contains('hidden');
  const open = typeof forceOpen === 'boolean' ? forceOpen : !wasOpen;
  els.installAppModal.classList.toggle('hidden', !open);
  if (open) {
    els.installPromptRetryBtn?.classList.toggle('hidden', !state.deferredInstallPrompt);
  }
  if (skipHistory || wasOpen === open || !window.history?.pushState) return;
  if (open && state.currentScreen === 'home') {
    if (!window.history.state?.kmModal) {
      window.history.pushState({ kmScreen: 'home', kmModal: 'install' }, '', window.location.href);
    }
  } else if (!open && window.history.state?.kmModal) {
    state.ignoreNextPopCount += 1;
    window.history.back();
  }
}

function pushHomeGuard(force = false) {
  if (!window.history?.pushState) return;
  const st = window.history.state || {};
  if (force || st.kmScreen !== 'home' || !st.kmGuard) {
    window.history.pushState({ kmScreen: 'home', kmGuard: true }, '', window.location.href);
  }
}

function syncHistoryOnScreenChange(prevScreen, nextScreen) {
  if (!window.history?.pushState) return;
  const currentState = window.history.state || {};

  if (nextScreen === 'home') {
    if (currentState.kmScreen !== 'home') {
      window.history.replaceState({ kmScreen: 'home', kmGuard: true }, '', window.location.href);
    }
    return;
  }

  if (currentState.kmScreen === nextScreen && !currentState.kmDrawer) {
    return;
  }

  if (prevScreen === 'home' && nextScreen === 'lobby') {
    window.history.pushState({ kmScreen: 'lobby' }, '', window.location.href);
    return;
  }

  if (
    nextScreen === 'lobby' &&
    (prevScreen === 'kbc' || prevScreen === 'chor_sipahi' || prevScreen === 'tiktak' || prevScreen === 'podium')
  ) {
    if (currentState.kmScreen !== 'lobby') {
      window.history.replaceState({ kmScreen: 'lobby' }, '', window.location.href);
    }
    return;
  }

  window.history.pushState({ kmScreen: nextScreen }, '', window.location.href);
}

function performLeaveRoom() {
  clearTimers();
  stopCelebrationCanvas();
  stopMoneyRain();
  stopCsMic({ notifyServer: true });
  cleanupCsRtc();
  window.soundFX.stopAllMp3();
  window.soundFX.stopSuspenseMusic();
  window.soundFX.stopVoice();
  setHostSpeaking(false);
  state.room = null;
  showScreen('home');
  state.socket?.emit('room:leave', {});
}

function toggleKbcLadderDrawer(forceOpen, { skipHistory = false } = {}) {
  if (!els.kbcLadderPanel) return;
  const wasOpen = els.kbcLadderPanel.classList.contains('is-open');
  const open = typeof forceOpen === 'boolean' ? forceOpen : !wasOpen;
  els.kbcLadderPanel.classList.toggle('is-open', open);
  els.kbcLadderBackdrop?.classList.toggle('hidden', !open);
  els.kbcLadderToggleBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');

  if (skipHistory || wasOpen === open || !window.history?.pushState) return;
  if (open && state.currentScreen === 'kbc') {
    if (!window.history.state?.kmDrawer) {
      window.history.pushState({ kmScreen: 'kbc', kmDrawer: true }, '', window.location.href);
    }
  } else if (!open && window.history.state?.kmDrawer) {
    state.ignoreNextPopCount += 1;
    window.history.back();
  }
}

function showScreen(name) {
  const prevScreen = state.currentScreen;
  state.currentScreen = name;

  els.homeScreen.classList.toggle('hidden', name !== 'home');
  els.lobbyScreen.classList.toggle('hidden', name !== 'lobby');
  els.kbcScreen.classList.toggle('hidden', name !== 'kbc');
  els.chorSipahiScreen.classList.toggle('hidden', name !== 'chor_sipahi');
  els.tiktakScreen.classList.toggle('hidden', name !== 'tiktak');
  els.podiumScreen.classList.toggle('hidden', name !== 'podium');
  els.siteFooter?.classList.toggle('hidden', name !== 'home');
  els.leaveRoomBtn.classList.toggle('hidden', name === 'home');

  if (name !== 'home') {
    toggleInstallModal(false, { skipHistory: true });
  }

  const hideHostVoiceOption = name === 'chor_sipahi' || name === 'tiktak';
  els.voiceToggleBtn?.classList.toggle('hidden', hideHostVoiceOption);
  els.voiceSpeedSelect?.classList.toggle('hidden', hideHostVoiceOption);

  if (name !== 'kbc') {
    toggleKbcLadderDrawer(false, { skipHistory: true });
    window.soundFX.stopSuspenseMusic();
    setHostSpeaking(false);
  }
  if (name !== 'chor_sipahi' && name !== 'tiktak' && name !== 'podium') {
    stopCsMic({ notifyServer: name === 'lobby' });
  }
  if (name === 'chor_sipahi' || name === 'tiktak') {
    syncCsVoiceIndicators();
    resumeCsRemoteAudios();
  }

  if (prevScreen !== name) {
    syncHistoryOnScreenChange(prevScreen, name);
  }
}

function isHost() {
  return Boolean(state.room && state.room.hostId === state.playerId);
}

function getPlayerName() {
  return els.playerNameInput.value.trim();
}

function requirePlayerName() {
  const valid = Boolean(getPlayerName());
  els.playerNameInput.setAttribute('aria-invalid', String(!valid));
  els.playerNameError?.classList.toggle('hidden', valid);
  if (!valid) {
    els.playerNameInput.focus();
    els.playerNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  return valid;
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

  els.lobbyScreen.classList.toggle('kbc-lobby', room.selectedGameId === 'kbc');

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
    els.settingSeconds.value = String(room.gameSettings.secondsPerQuestion || 30);
  }
  if (room.selectedGameId === 'chor_sipahi' && room.gameSettings) {
    els.csSettingRounds.value = String(room.gameSettings.rounds || 5);
  }
  if (room.selectedGameId === 'tiktak' && room.gameSettings) {
    els.ttSettingRounds.value = String(room.gameSettings.rounds || 3);
  }
  [
    els.settingLanguage,
    els.settingDifficulty,
    els.settingCategory,
    els.settingRounds,
    els.settingSeconds,
    els.csSettingRounds,
    els.ttSettingRounds,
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
  if (els.kbcQuitBtn) {
    const me = scoreboard.find((p) => p.id === state.playerId);
    const safePrize = me?.safePrize || 0;
    const safeLabel = formatRupeesSafe(safePrize);
    const canQuit = Boolean(me && !me.eliminated && safePrize > 0);
    els.kbcQuitBtn.disabled = !canQuit;
    els.kbcQuitBtn.classList.toggle('ready', canQuit);
    els.kbcQuitBtn.textContent = canQuit ? `🏃 Quit & Take ${safeLabel}` : '🔒 Safe: ₹0';
  }
}

function setClockDisplay(remainingMs, timeLimitMs) {
  const secLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const frac = Math.max(0, Math.min(1, remainingMs / timeLimitMs));
  const dashOffset = CLOCK_CIRCUMFERENCE * (1 - frac);

  els.kbcClockArc.style.strokeDashoffset = String(dashOffset);
  els.kbcClockArc.classList.toggle('urgent', secLeft <= 5 && secLeft > 0);
  els.kbcTimerText.textContent = String(secLeft);
  if (els.kbcCenterTimerNum) {
    els.kbcCenterTimerNum.textContent = String(secLeft);
  }
  return secLeft;
}

function startQuestionTimer(windowMs, startedAt, totalLimitMs = windowMs) {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  if (state.kbcLockCheckInterval) {
    clearInterval(state.kbcLockCheckInterval);
    state.kbcLockCheckInterval = null;
  }
  state.lastTickSec = null;
  if (els.kbcCenterTimer) {
    els.kbcCenterTimer.classList.remove('hidden', 'is-lock-wait', 'is-ll-pause');
  }

  const update = () => {
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(0, windowMs - elapsed);
    const secLeft = setClockDisplay(remainingMs, totalLimitMs);

    if (secLeft > 0 && secLeft !== state.lastTickSec) {
      state.lastTickSec = secLeft;
      if (window.soundFX.muted || !window.soundFX.isTikTikPlaying()) {
        window.soundFX.playClockTick(secLeft);
      }
    }

    if (remainingMs <= 0 && state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  };

  update();
  state.timerInterval = setInterval(update, 50);
}

function startLockCheckTimer(checkMs = 3000, startedAt = Date.now()) {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  if (state.kbcLockCheckInterval) {
    clearInterval(state.kbcLockCheckInterval);
    state.kbcLockCheckInterval = null;
  }
  if (els.kbcCenterTimer) {
    els.kbcCenterTimer.classList.remove('hidden');
    els.kbcCenterTimer.classList.add('is-lock-wait');
  }

  const update = () => {
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(0, checkMs - elapsed);
    const secLeft = Math.max(0, Math.ceil(remainingMs / 1000));
    if (els.kbcCenterTimerNum) {
      els.kbcCenterTimerNum.textContent = String(secLeft);
    }
    els.kbcTimerText.textContent = String(secLeft);
    const frac = Math.max(0, Math.min(1, remainingMs / checkMs));
    els.kbcClockArc.style.strokeDashoffset = String(CLOCK_CIRCUMFERENCE * (1 - frac));
    els.kbcClockArc.classList.toggle('urgent', secLeft <= 3 && secLeft > 0);

    if (remainingMs <= 0 && state.kbcLockCheckInterval) {
      clearInterval(state.kbcLockCheckInterval);
      state.kbcLockCheckInterval = null;
    }
  };

  update();
  state.kbcLockCheckInterval = setInterval(update, 100);
}

function renderCsSecretChit() {
  if (!state.csSecretChit) {
    els.csMyChitIcon.textContent = '📜';
    els.csMyChitTitle.textContent = '...';
    return;
  }
  if (state.csChitHidden) {
    els.csMyChitIcon.textContent = '🙈';
    els.csMyChitTitle.textContent = 'Hidden';
    els.csToggleHideBtn.textContent = '👁️';
  } else {
    const r = state.csSecretChit.role;
    els.csMyChitIcon.textContent = r.icon;
    els.csMyChitTitle.textContent = `${r.label} · ${r.points}`;
    els.csToggleHideBtn.textContent = '🙈';
  }
}

function playerVoicePillHtml() {
  return `<span class="cs-player-voice-pill hidden"><span class="cs-mini-wave" aria-hidden="true"><span></span><span></span><span></span></span><span class="cs-voice-pill-txt"></span></span>`;
}

function syncCsVoiceIndicators() {
  document.querySelectorAll('[data-voice-mic-btn]').forEach((btn) => {
    btn.classList.toggle('is-on', state.csMicOn);
    btn.classList.toggle('is-speaking', state.csMicOn && state.csMicSpeaking);
    btn.setAttribute('aria-pressed', state.csMicOn ? 'true' : 'false');
    btn.textContent = state.csMicOn ? '🎙️ Mic On' : '🎤 Mic Off';
  });

  let anyMicOn = state.csMicOn;
  let anySpeaking = state.csMicOn && state.csMicSpeaking;
  for (const [, info] of state.csVoiceByPlayer.entries()) {
    if (info && info.micOn) anyMicOn = true;
    if (info && info.micOn && info.speaking) anySpeaking = true;
  }

  document.querySelectorAll('[data-voice-wave]').forEach((waveEl) => {
    waveEl.classList.toggle('is-on', anyMicOn);
    waveEl.classList.toggle('is-speaking', anySpeaking);
  });

  [els.csCourtGrid, els.ttPlayerXCard, els.ttPlayerOCard].forEach((container) => {
    if (!container) return;
    const targets = container.matches('[data-player-id]')
      ? [container]
      : Array.from(container.querySelectorAll('[data-player-id]'));
    targets.forEach((el) => {
      const pid = el.getAttribute('data-player-id');
      const v = state.csVoiceByPlayer.get(pid);
      const isOn = Boolean(v && v.micOn);
      const isSpeaking = Boolean(v && v.micOn && v.speaking);
      el.classList.toggle('is-speaking', isSpeaking);
      const pill = el.querySelector('.cs-player-voice-pill');
      if (pill) {
        pill.classList.toggle('hidden', !isOn);
        pill.classList.toggle('is-speaking', isSpeaking);
        const txt = pill.querySelector('.cs-voice-pill-txt');
        if (txt) txt.textContent = isSpeaking ? 'Speaking' : 'Mic';
      }
    });
  });
}

function getCsRemoteHumanIds() {
  if (!state.room || !Array.isArray(state.room.slots)) return [];
  return state.room.slots
    .map((s) => s.occupant)
    .filter((o) => o && !o.isBot && !o.isLocal && o.id !== state.playerId)
    .map((o) => o.id);
}

function resumeCsRemoteAudios() {
  for (const audioEl of state.csRemoteAudios.values()) {
    audioEl.muted = false;
    audioEl.volume = 1.0;
    if (audioEl.paused && audioEl.srcObject) {
      audioEl.play().catch(() => {});
    }
  }
}

function closeCsRtcPeer(peerId) {
  const pc = state.csRtcPeers.get(peerId);
  if (pc) {
    try {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onnegotiationneeded = null;
      pc.onconnectionstatechange = null;
      pc.close();
    } catch {
      // Ignore
    }
    state.csRtcPeers.delete(peerId);
  }
  state.csRtcStates.delete(peerId);
  const audioEl = state.csRemoteAudios.get(peerId);
  if (audioEl) {
    try {
      audioEl.pause();
      audioEl.srcObject = null;
      audioEl.remove();
    } catch {
      // Ignore
    }
    state.csRemoteAudios.delete(peerId);
  }
}

function cleanupCsRtc() {
  for (const peerId of Array.from(state.csRtcPeers.keys())) {
    closeCsRtcPeer(peerId);
  }
}

async function negotiateCsPeer(peerId) {
  const pc = state.csRtcPeers.get(peerId);
  const peerState = state.csRtcStates.get(peerId);
  if (!pc || !peerState || peerState.makingOffer) return;
  try {
    peerState.makingOffer = true;
    const offer = await pc.createOffer({ offerToReceiveAudio: true });
    if (pc.signalingState !== 'stable') return;
    await pc.setLocalDescription(offer);
    state.socket?.emit('cs:rtc_signal', {
      toPlayerId: peerId,
      description: pc.localDescription,
    });
  } catch {
    // Ignore transient offer race
  } finally {
    peerState.makingOffer = false;
  }
}

async function ensureCsRtcPeer(peerId, initiateOffer = false) {
  if (typeof RTCPeerConnection === 'undefined' || !peerId || peerId === state.playerId) return null;
  let pc = state.csRtcPeers.get(peerId);
  let peerState = state.csRtcStates.get(peerId);

  if (!pc) {
    pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
      ],
    });
    peerState = {
      makingOffer: false,
      ignoreOffer: false,
      pendingCandidates: [],
    };
    state.csRtcPeers.set(peerId, pc);
    state.csRtcStates.set(peerId, peerState);

    // Ensure receive audio transceiver exists so listeners hear others even with Mic Off
    try {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    } catch {
      // Fallback on older browsers handled by offerToReceiveAudio
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && state.socket) {
        state.socket.emit('cs:rtc_signal', {
          toPlayerId: peerId,
          candidate: ev.candidate,
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      if (!stream) return;
      let audioEl = state.csRemoteAudios.get(peerId);
      if (!audioEl) {
        audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.setAttribute('playsinline', '');
        audioEl.style.display = 'none';
        document.body.appendChild(audioEl);
        state.csRemoteAudios.set(peerId, audioEl);
      }
      audioEl.srcObject = stream;
      audioEl.muted = false;
      audioEl.volume = 1.0;
      audioEl.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        closeCsRtcPeer(peerId);
      }
    };
  }

  let tracksChanged = false;
  if (state.csMicStream) {
    const audioTracks = state.csMicStream.getAudioTracks();
    const senders = pc.getSenders();
    for (const track of audioTracks) {
      const existing = senders.find((s) => s.track && s.track.kind === 'audio');
      if (existing && existing.track !== track) {
        try {
          await existing.replaceTrack(track);
          tracksChanged = true;
        } catch {
          pc.addTrack(track, state.csMicStream);
          tracksChanged = true;
        }
      } else if (!existing) {
        const emptySender = senders.find((s) => !s.track);
        if (emptySender) {
          try {
            await emptySender.replaceTrack(track);
            tracksChanged = true;
          } catch {
            pc.addTrack(track, state.csMicStream);
            tracksChanged = true;
          }
        } else {
          pc.addTrack(track, state.csMicStream);
          tracksChanged = true;
        }
      }
    }
  }

  if (initiateOffer || tracksChanged) {
    await negotiateCsPeer(peerId);
  }
  return pc;
}

async function handleCsRtcSignal(data) {
  if (!data || !data.fromPlayerId || typeof RTCPeerConnection === 'undefined') return;
  const fromId = data.fromPlayerId;
  const pc = await ensureCsRtcPeer(fromId, false);
  const peerState = state.csRtcStates.get(fromId);
  if (!pc || !peerState) return;

  const polite = String(state.playerId || '') > String(fromId);

  try {
    if (data.description) {
      const desc = data.description;
      const offerCollision =
        desc.type === 'offer' && (peerState.makingOffer || pc.signalingState !== 'stable');
      peerState.ignoreOffer = !polite && offerCollision;
      if (peerState.ignoreOffer) return;

      if (offerCollision && polite) {
        await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
      }

      await pc.setRemoteDescription(new RTCSessionDescription(desc));

      while (peerState.pendingCandidates.length > 0) {
        const cand = peerState.pendingCandidates.shift();
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }

      if (desc.type === 'offer') {
        if (state.csMicStream) {
          const audioTracks = state.csMicStream.getAudioTracks();
          const senders = pc.getSenders();
          for (const track of audioTracks) {
            const existing = senders.find((s) => !s.track || s.track.kind === 'audio');
            if (existing) {
              if (existing.track !== track) {
                await existing.replaceTrack(track).catch(() => {});
              }
            } else {
              pc.addTrack(track, state.csMicStream);
            }
          }
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        state.socket?.emit('cs:rtc_signal', {
          toPlayerId: fromId,
          description: pc.localDescription,
        });
      }
    } else if (data.candidate) {
      if (!pc.remoteDescription || !pc.remoteDescription.type) {
        peerState.pendingCandidates.push(data.candidate);
      } else {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
      }
    }
  } catch {
    // Ignore stale signaling race
  }
}

function emitCsVoiceState() {
  if (
    !state.socket ||
    !state.room ||
    (state.room.selectedGameId !== 'chor_sipahi' && state.room.selectedGameId !== 'tiktak')
  ) {
    return;
  }
  state.socket.emit('cs:voice_state', {
    micOn: state.csMicOn,
    speaking: state.csMicOn && state.csMicSpeaking,
  });
}

function stopCsMic({ notifyServer = true } = {}) {
  if (state.csMicVadInterval) {
    clearInterval(state.csMicVadInterval);
    state.csMicVadInterval = null;
  }
  if (state.csMicStream) {
    state.csMicStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // Ignore
      }
    });
    state.csMicStream = null;
  }
  if (state.csMicAudioCtx) {
    try {
      state.csMicAudioCtx.close();
    } catch {
      // Ignore
    }
    state.csMicAudioCtx = null;
    state.csMicAnalyser = null;
  }

  for (const pc of state.csRtcPeers.values()) {
    pc.getSenders().forEach((sender) => {
      if (sender.track && sender.track.kind === 'audio') {
        sender.replaceTrack(null).catch(() => {});
      }
    });
  }

  const wasActive = state.csMicOn || state.csMicSpeaking;
  state.csMicOn = false;
  state.csMicSpeaking = false;
  state.csMicLastSoundAt = 0;
  if (state.playerId) {
    state.csVoiceByPlayer.set(state.playerId, { micOn: false, speaking: false });
  }
  if (notifyServer && wasActive) {
    emitCsVoiceState();
  }
  if (
    !state.room ||
    (state.room.selectedGameId !== 'chor_sipahi' && state.room.selectedGameId !== 'tiktak')
  ) {
    cleanupCsRtc();
    state.csVoiceByPlayer.clear();
  }
  syncCsVoiceIndicators();
}

async function startCsMic() {
  if (state.csMicOn) return;
  resumeCsRemoteAudios();
  if (!window.isSecureContext) {
    showToast('Mic requires HTTPS (or localhost). Open over https:// on phones.', true);
    return;
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    showToast('Microphone is unavailable in this browser.', true);
    return;
  }
  try {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (constraintErr) {
      if (
        constraintErr?.name === 'NotAllowedError' ||
        constraintErr?.name === 'PermissionDeniedError'
      ) {
        throw constraintErr;
      }
      // Fallback for devices that fail strict audio processing constraints
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    state.csMicStream = stream;
    state.csMicOn = true;
    state.csMicSpeaking = false;
    state.csMicLastSoundAt = 0;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        state.csMicAudioCtx = ctx;
        state.csMicAnalyser = analyser;

        const samples = new Uint8Array(analyser.fftSize);
        state.csMicVadInterval = setInterval(() => {
          if (!state.csMicOn || !state.csMicAnalyser) return;
          state.csMicAnalyser.getByteTimeDomainData(samples);
          let sumSq = 0;
          for (let i = 0; i < samples.length; i++) {
            const norm = (samples[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / samples.length);
          const now = Date.now();
          const detectedNow = rms > 0.016;
          if (detectedNow) state.csMicLastSoundAt = now;
          const speakingNow = detectedNow || now - state.csMicLastSoundAt < 380;

          if (speakingNow !== state.csMicSpeaking) {
            state.csMicSpeaking = speakingNow;
            if (state.playerId) {
              state.csVoiceByPlayer.set(state.playerId, {
                micOn: true,
                speaking: speakingNow,
              });
            }
            emitCsVoiceState();
            syncCsVoiceIndicators();
          }
        }, 85);
      }
    } catch {
      // Keep mic streaming even if local VAD AudioContext fails on restricted devices
    }

    if (state.playerId) {
      state.csVoiceByPlayer.set(state.playerId, { micOn: true, speaking: false });
    }
    emitCsVoiceState();
    syncCsVoiceIndicators();

    for (const peerId of getCsRemoteHumanIds()) {
      ensureCsRtcPeer(peerId, true);
    }
  } catch (err) {
    stopCsMic({ notifyServer: false });
    const isDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
    showToast(
      isDenied
        ? 'Mic permission blocked — allow Microphone in your browser or app settings.'
        : err?.message || 'Microphone access failed.',
      true
    );
  }
}

function renderCsCourt() {
  const ps = state.csPhaseState;
  if (!ps) return;
  const scoreboard = ps.scoreboard || state.csLatestScoreboard || [];
  els.csCourtGrid.innerHTML = '';

  const iAmMantri = ps.phase === 'mantri_guess' && ps.mantriId === state.playerId;

  scoreboard.forEach((p) => {
    const card = document.createElement('div');
    const isMe = p.id === state.playerId;
    const isSuspect = ps.phase === 'mantri_guess' && (ps.suspectIds || []).includes(p.id);
    let roleCls = '';
    let parchiHtml = `<div class="cs-parchi-tile is-folded">📜</div>`;

    if (ps.phase === 'dealing') {
      parchiHtml = `<div class="cs-parchi-tile is-folded dealing">📜</div>`;
    } else if (ps.phase === 'raja_reveal') {
      parchiHtml = `<div class="cs-parchi-tile is-folded">📜</div>`;
    } else if (ps.phase === 'mantri_guess') {
      if (p.id === ps.rajaId) {
        roleCls = 'role-raja';
        parchiHtml = `<div class="cs-parchi-tile is-open role-raja">👑 Raja · +1000</div>`;
      } else if (p.id === ps.mantriId) {
        roleCls = 'role-mantri';
        parchiHtml = `<div class="cs-parchi-tile is-open role-mantri">📜 Bajeer · +800</div>`;
      } else if (isSuspect && iAmMantri) {
        parchiHtml = `<button class="cs-parchi-pick" data-catch-suspect="${p.id}" type="button">👉 Pick Chor</button>`;
      } else {
        parchiHtml = `<div class="cs-parchi-tile is-folded">📜 ?</div>`;
      }
    } else if (ps.phase === 'round_result' && ps.reveals) {
      const rev = ps.reveals.find((r) => r.id === p.id);
      if (rev) {
        roleCls = `role-${rev.roleKey}`;
        parchiHtml = `<div class="cs-parchi-tile is-open role-${rev.roleKey}">${rev.role.icon} ${rev.role.label} · +${rev.deltaPoints}</div>`;
      }
    }

    card.className = `cs-seat-card ${isMe ? 'is-me' : ''} ${isSuspect ? 'is-suspect' : ''} ${roleCls}`;
    card.setAttribute('data-player-id', p.id);
    card.innerHTML = `
      <div class="cs-seat-head">
        <span class="cs-seat-avatar">${p.avatar}</span>
        <div class="cs-seat-meta">
          <div class="cs-seat-name">${escapeHtml(p.name)}${isMe ? ' (You)' : ''}</div>
          <div class="cs-seat-pts">⭐ ${p.score}</div>
        </div>
      </div>
      ${playerVoicePillHtml()}
      ${parchiHtml}
    `;
    els.csCourtGrid.appendChild(card);
  });

  syncCsVoiceIndicators();

  els.csCourtGrid.querySelectorAll('[data-catch-suspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const suspectId = btn.getAttribute('data-catch-suspect');
      state.socket.emit('cs:guess', { suspectId }, (res) => {
        if (res && !res.accepted) showToast(res.reason, true);
      });
    });
  });
}

function stopCelebrationCanvas() {
  if (state.confettiRafId) {
    cancelAnimationFrame(state.confettiRafId);
    state.confettiRafId = null;
  }
  if (state.fireworkBurstTimers.length) {
    state.fireworkBurstTimers.forEach((tid) => clearTimeout(tid));
    state.fireworkBurstTimers = [];
  }
  const canvas = els.confettiCanvas;
  if (canvas) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.style.display = 'none';
  }
}

function launchConfetti() {
  const canvas = els.confettiCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  stopCelebrationCanvas();
  canvas.style.display = 'block';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const isMobile = window.innerWidth <= 768;
  const count = isMobile ? 44 : 72;
  const colors = ['#f6c453', '#38bdf8', '#a855f7', '#22c55e', '#fb923c', '#f43f5e'];
  const pieces = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height * 0.35 - 12,
    w: 7 + Math.random() * 5,
    h: 9 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    vy: 3.0 + Math.random() * 4.2,
    vx: (Math.random() - 0.5) * 2.6,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.16,
  }));

  const startTime = performance.now();
  let lastTime = startTime;
  const totalMs = 2400;

  function tick(now) {
    const dt = Math.min((now - lastTime) / 16.667, 2.5);
    lastTime = now;
    const elapsed = now - startTime;
    const fadeAlpha = elapsed > totalMs - 450 ? Math.max(0, (totalMs - elapsed) / 450) : 1;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = fadeAlpha;

    let anyVisible = false;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.y < canvas.height + 24) {
        anyVisible = true;
        const cos = Math.cos(p.rot);
        const sin = Math.sin(p.rot);
        ctx.setTransform(cos, sin, -sin, cos, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      }
    }

    if (elapsed < totalMs && anyVisible && fadeAlpha > 0) {
      state.confettiRafId = requestAnimationFrame(tick);
    } else {
      stopCelebrationCanvas();
    }
  }
  state.confettiRafId = requestAnimationFrame(tick);
}

function launchFirecrackers() {
  const canvas = els.confettiCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  stopCelebrationCanvas();
  canvas.style.display = 'block';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const isMobile = window.innerWidth <= 768;
  const burstCount = isMobile ? 6 : 7;
  const sparksPerBurst = isMobile ? 24 : 34;
  const palette = ['#fde047', '#fb7185', '#38bdf8', '#22c55e', '#f97316', '#e879f9', '#ffffff'];
  const sparks = [];

  const spawnBurst = (cx, cy) => {
    const baseColor = palette[Math.floor(Math.random() * palette.length)];
    for (let i = 0; i < sparksPerBurst; i++) {
      const angle = (Math.PI * 2 * i) / sparksPerBurst + (Math.random() - 0.5) * 0.14;
      const speed = 2.6 + Math.random() * 5.8;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        decay: 0.016 + Math.random() * 0.012,
        radius: 2.2 + Math.random() * 2.4,
        color: i % 3 === 0 ? '#ffffff' : baseColor,
      });
    }
  };

  for (let b = 0; b < burstCount; b++) {
    const tid = setTimeout(() => {
      const cx = canvas.width * (0.16 + Math.random() * 0.68);
      const cy = canvas.height * (0.16 + Math.random() * 0.44);
      spawnBurst(cx, cy);
    }, b * 360);
    state.fireworkBurstTimers.push(tid);
  }

  const startTime = performance.now();
  let lastTime = startTime;

  function tick(now) {
    const dt = Math.min((now - lastTime) / 16.667, 2.5);
    lastTime = now;
    const elapsed = now - startTime;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 0.09 * dt;
      const drag = Math.pow(0.985, dt);
      s.vx *= drag;
      s.alpha -= s.decay * dt;
      if (s.alpha <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.fillStyle = s.color;
      // Soft halo + bright core avoids costly per-frame shadowBlur on mobile GPUs
      ctx.globalAlpha = s.alpha * 0.26;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = s.alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (elapsed < 3800 || sparks.length > 0) {
      state.confettiRafId = requestAnimationFrame(tick);
    } else {
      stopCelebrationCanvas();
    }
  }
  state.confettiRafId = requestAnimationFrame(tick);
}

function stopMoneyRain() {
  if (state.moneyRainCleanupTimer) {
    clearTimeout(state.moneyRainCleanupTimer);
    state.moneyRainCleanupTimer = null;
  }
  if (els.moneyRainLayer) {
    els.moneyRainLayer.innerHTML = '';
    els.moneyRainLayer.classList.add('hidden');
  }
}

function startMoneyRain() {
  if (!els.moneyRainLayer) return;
  stopMoneyRain();
  els.moneyRainLayer.classList.remove('hidden');

  const isMobile = window.innerWidth <= 768;
  const count = isMobile ? 22 : 36;
  const items = ['💵', '💸', '🪙', '₹500', '₹7 Cr', '₹2000'];
  const frag = document.createDocumentFragment();

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'money-bill';
    const token = items[i % items.length];
    if (token.startsWith('₹')) {
      el.innerHTML = `<span class="money-note-chip">${token}</span>`;
    } else {
      el.textContent = token;
    }
    el.style.left = `${2 + Math.random() * 90}%`;
    el.style.setProperty('--dur', `${(2.6 + Math.random() * 1.8).toFixed(2)}s`);
    el.style.setProperty('--delay', `${(Math.random() * 1.9).toFixed(2)}s`);
    el.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 110)}px`);
    el.style.setProperty('--spin', `${Math.round((Math.random() - 0.5) * 420)}deg`);
    frag.appendChild(el);
  }
  els.moneyRainLayer.appendChild(frag);
  state.moneyRainCleanupTimer = setTimeout(stopMoneyRain, 6500);
}

function renderTikTakPlayerCard(cardEl, player, isActive, sym) {
  if (!cardEl) return;
  if (!player) {
    cardEl.removeAttribute('data-player-id');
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
  cardEl.setAttribute('data-player-id', player.id);
  cardEl.innerHTML = `
    <div class="tt-player-meta">
      <span class="tt-player-avatar">${player.avatar}</span>
      <div style="min-width:0">
        <div class="tt-player-name">${escapeHtml(player.name)}</div>
        <div class="tt-player-sub">${subParts.join(' • ')}</div>
        ${playerVoicePillHtml()}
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
  syncCsVoiceIndicators();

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
    } else if (
      state.csMicOn &&
      (room.selectedGameId === 'chor_sipahi' || room.selectedGameId === 'tiktak')
    ) {
      for (const peerId of getCsRemoteHumanIds()) {
        if (!state.csRtcPeers.has(peerId)) {
          ensureCsRtcPeer(peerId, true);
        }
      }
    }
  });

  socket.on('room:kicked', (data) => {
    clearTimers();
    stopCelebrationCanvas();
    stopMoneyRain();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    setHostSpeaking(false);
    state.room = null;
    showScreen('home');
    showToast(data?.reason || 'Removed from room.', true);
  });

  socket.on('room:back_to_lobby', () => {
    clearTimers();
    stopCelebrationCanvas();
    stopMoneyRain();
    window.soundFX.stopAllMp3();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.stopVoice();
    setHostSpeaking(false);
    renderLobby();
    showScreen('lobby');
  });

  function getMyPlayerId() {
    return state.playerId || state.socket?.id || null;
  }

  function renderLifelineButtons() {
    const myId = getMyPlayerId();
    const me = (state.latestScoreboard || []).find((p) => p.id === myId);
    const ll = (me && me.lifelines) || {};
    const canUse = Boolean(
      state.clockRunning &&
        !state.kbcLifelineBusy &&
        state.myLockedOption === null &&
        !(me && me.eliminated)
    );
    const map = [
      { el: els.kbcLife5050, key: 'fiftyFifty' },
      { el: els.kbcLifePhone, key: 'phoneFriend' },
      { el: els.kbcLifeAudience, key: 'audiencePoll' },
      { el: els.kbcLifeExpert, key: 'expert' },
    ];
    map.forEach(({ el, key }) => {
      if (!el) return;
      const used = Boolean(ll[key]);
      el.classList.toggle('used', used);
      el.disabled = used || !canUse;
    });
  }

  function renderClaimedOptions() {
    const myId = getMyPlayerId();
    const claimed = state.claimedOptions || {};
    const me = (state.latestScoreboard || []).find((p) => p.id === myId);
    const amEliminated = Boolean(me && me.eliminated);
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      const idx = btn.dataset.optionIndex;
      const numIdx = Number(idx);
      const isHidden5050 = state.kbcHiddenOptions && state.kbcHiddenOptions.has(numIdx);
      const claimer = claimed[idx];
      const tagEl = btn.querySelector('.kbc-claimed-tag');

      btn.classList.toggle('fifty-blank', Boolean(isHidden5050));
      if (isHidden5050) {
        btn.disabled = true;
        if (tagEl) tagEl.classList.add('hidden');
        return;
      }

      if (claimer) {
        const isMine = claimer.playerId === myId;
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
        if (
          state.clockRunning &&
          !state.kbcLifelineBusy &&
          state.myLockedOption === null &&
          !amEliminated
        ) {
          btn.disabled = false;
        }
      }
    });
  }

  const LIFELINE_LABELS = {
    fiftyFifty: '⚡ 50:50 — Shuffling & clearing 2 wrong answers',
    phoneFriend: '📞 Phone a Friend — Ringing friend',
    expert: '🎓 Expert Advice — Consulting expert',
    audiencePoll: '👥 Audience Poll — Live voting in progress',
  };

  function renderLifelineHoldFrame(type, remSec, isGlobalPause = true) {
    if (!els.kbcLifelinePanel) return;
    const prefix = isGlobalPause ? 'Timer paused!' : 'Timer still running!';
    if (type === 'audiencePoll') {
      const randBars = LETTERS.map((ltr, idx) => {
        const blank = state.kbcHiddenOptions && state.kbcHiddenOptions.has(idx);
        const h = blank ? 0 : 18 + Math.floor(Math.random() * 68);
        return `
          <div class="kbc-poll-col">
            <span class="kbc-poll-pct">${blank ? '0%' : '...'}</span>
            <div class="kbc-poll-bar" style="height:${Math.max(8, h)}%"></div>
            <span class="kbc-poll-letter">${ltr}</span>
          </div>
        `;
      }).join('');
      els.kbcLifelinePanel.innerHTML = `
        <div class="kbc-ll-title">👥 Audience Poll — Live Graph Animation (${remSec}s)</div>
        <div class="kbc-poll-grid">${randBars}</div>
      `;
    } else {
      els.kbcLifelinePanel.innerHTML = `
        <div class="kbc-ll-title">${LIFELINE_LABELS[type] || 'Lifeline'} (${remSec}s)</div>
        <div class="kbc-ll-body">${prefix} Watching options... select your answer once ready.</div>
      `;
    }
    els.kbcLifelinePanel.dataset.llType = type || '';
    els.kbcLifelinePanel.dataset.llPhase = 'pause';
    els.kbcLifelinePanel.classList.remove('hidden');
  }

  function applyLifelineResult(type, res) {
    if (!res) return '⏱️ Timer active! Tap & lock your answer!';
    window.soundFX.playLock();

    const highlightSuggestedBtn = (idx) => {
      const targetBtn = els.kbcOptionsGrid.querySelector(
        `.kbc-option-btn[data-option-index="${idx}"]`
      );
      if (targetBtn && !targetBtn.classList.contains('fifty-blank')) {
        targetBtn.classList.add('ll-suggested');
      }
    };

    const buildSpotlightHtml = (idx, optEn, optHi, extraSuffix = '') => {
      const lang = state.room?.gameSettings?.language || 'both';
      const primary = lang === 'hi' && optHi ? optHi : optEn || optHi || '';
      const secondary =
        lang === 'both' && optHi && optEn && optHi !== optEn
          ? `<span class="kbc-ll-answer-sub">${escapeHtml(optHi)}</span>`
          : '';
      return `
        <div class="kbc-ll-answer-spotlight">
          <span>${LETTERS[idx]}: ${escapeHtml(primary)}${escapeHtml(extraSuffix)}</span>
          ${secondary}
        </div>
      `;
    };

    if (els.kbcLifelinePanel) {
      els.kbcLifelinePanel.dataset.llType = type || '';
      els.kbcLifelinePanel.dataset.llPhase = 'result';
    }

    if (type === 'fiftyFifty') {
      state.kbcHiddenOptions = new Set(res.removedIndices || []);
      els.kbcLifelinePanel.innerHTML = `
        <div class="kbc-ll-title">⚡ 50:50 Complete — Select Your Answer</div>
        <div class="kbc-ll-body">Only 2 options remain for you!</div>
      `;
      els.kbcLifelinePanel.classList.remove('hidden');
      return '⚡ 50:50 complete — 2 options remain! Tap & lock your answer!';
    }
    if (type === 'phoneFriend') {
      highlightSuggestedBtn(res.correctIndex);
      els.kbcLifelinePanel.innerHTML = `
        <div class="kbc-ll-title">📞 Phone a Friend Suggested Answer</div>
        ${buildSpotlightHtml(res.correctIndex, res.correctOption, res.correctOptionHi)}
      `;
      els.kbcLifelinePanel.classList.remove('hidden');
      return `📞 Phone a Friend suggests Option ${LETTERS[res.correctIndex]}! Tap & lock your answer!`;
    }
    if (type === 'expert') {
      highlightSuggestedBtn(res.correctIndex);
      els.kbcLifelinePanel.innerHTML = `
        <div class="kbc-ll-title">🎓 Expert Suggested Answer</div>
        ${buildSpotlightHtml(res.correctIndex, res.correctOption, res.correctOptionHi)}
      `;
      els.kbcLifelinePanel.classList.remove('hidden');
      return `🎓 Expert suggests Option ${LETTERS[res.correctIndex]}! Tap & lock your answer!`;
    }
    const votes = res.votes || [0, 0, 0, 0];
    const topIdx = res.correctIndex;
    highlightSuggestedBtn(topIdx);
    const topBtn = els.kbcOptionsGrid.querySelector(`.kbc-option-btn[data-option-index="${topIdx}"]`);
    const topTextEn =
      res.correctOption || topBtn?.querySelector('.kbc-opt-texts span:first-child')?.textContent || '';
    const topTextHi = res.correctOptionHi || topBtn?.querySelector('.kbc-opt-hi')?.textContent || '';
    const barsHtml = votes
      .map(
        (pct, idx) => `
        <div class="kbc-poll-col ${idx === topIdx ? 'is-top' : ''}">
          <span class="kbc-poll-pct">${pct}%</span>
          <div class="kbc-poll-bar ${idx === topIdx ? 'is-top' : ''}" style="height:${Math.max(
            8,
            pct
          )}%"></div>
          <span class="kbc-poll-letter">${LETTERS[idx]}</span>
        </div>
      `
      )
      .join('');
    els.kbcLifelinePanel.innerHTML = `
      <div class="kbc-ll-title">👥 Audience Poll Suggested Answer</div>
      ${buildSpotlightHtml(topIdx, topTextEn, topTextHi, ` (${votes[topIdx]}%)`)}
      <div class="kbc-poll-grid">${barsHtml}</div>
    `;
    els.kbcLifelinePanel.classList.remove('hidden');
    return `👥 Audience Poll favors Option ${LETTERS[topIdx]} (${votes[topIdx]}%)! Tap & lock your answer!`;
  }

  state._startLocalMultiplayerLifeline = (type, pauseMs, result, updatedLifelines) => {
    const myId = getMyPlayerId();
    const roundAtStart = state.kbcRoundNumber;
    if (updatedLifelines && Array.isArray(state.latestScoreboard)) {
      const me = state.latestScoreboard.find((p) => p.id === myId);
      if (me) me.lifelines = { ...updatedLifelines };
    }
    if (state.kbcLifelineAnimInterval) {
      clearInterval(state.kbcLifelineAnimInterval);
      state.kbcLifelineAnimInterval = null;
    }
    if (state.kbcLifelineTimeout) {
      clearTimeout(state.kbcLifelineTimeout);
      state.kbcLifelineTimeout = null;
    }

    state.kbcLifelineBusy = true;
    const isShuffle = type === 'fiftyFifty';
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = true;
      if (!btn.classList.contains('fifty-blank')) {
        btn.classList.remove('ll-suggested');
        btn.classList.add(isShuffle ? 'll-shuffling' : 'll-blinking');
      }
    });
    renderLifelineButtons();

    const startedAt = Date.now();
    const holdMs = pauseMs || 5000;
    const step = () => {
      const remSec = Math.max(0, Math.ceil((holdMs - (Date.now() - startedAt)) / 1000));
      renderLifelineHoldFrame(type, remSec, false);
    };
    step();
    state.kbcLifelineAnimInterval = setInterval(step, 190);
    els.kbcHostStatus.textContent = `🔮 ${LIFELINE_LABELS[type] || 'Lifeline'}...`;

    state.kbcLifelineTimeout = setTimeout(() => {
      state.kbcLifelineTimeout = null;
      if (state.kbcLifelineAnimInterval) {
        clearInterval(state.kbcLifelineAnimInterval);
        state.kbcLifelineAnimInterval = null;
      }
      state.kbcLifelineBusy = false;
      els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
        btn.classList.remove('ll-blinking', 'll-shuffling');
      });
      if (state.kbcRoundNumber !== roundAtStart || !state.clockRunning || state.myLockedOption !== null) {
        renderLifelineButtons();
        return;
      }
      const msg = applyLifelineResult(type, result);
      renderClaimedOptions();
      renderLifelineButtons();
      els.kbcHostStatus.textContent = msg;
    }, holdMs);
  };

  // Phase 0: On game start play kbc-win.mp3 intro bg; speak Pehla / Agla sawaal -> pause 2s -> emit kbc:ready_done
  socket.on('kbc:get_ready', (data) => {
    clearTimers();
    window.soundFX.stopVoice();
    window.soundFX.stopAllMp3();
    window.soundFX.stopSuspenseMusic();
    window.soundFX.preloadKbcTracks();
    state.clockRunning = false;
    state.kbcRoundNumber = data.roundNumber;
    state.myLockedOption = null;
    state.latestLockedIds = new Set();
    state.claimedOptions = {};
    state.kbcHiddenOptions = new Set();
    state.kbcCurrentIsMilestone = Boolean(data.isMilestone);
    showScreen('kbc');

    const prizeLabel = formatRupeesSafe(data.prizeAmount, data.prizeLabel);
    const spokenPrize = window.soundFX.prizeToSpeech(data.prizeAmount, prizeLabel);

    els.kbcRoundBadge.textContent = `Q ${data.roundNumber} / ${data.totalRounds}`;
    els.kbcPrizeBadge.textContent = prizeLabel;
    els.kbcCatBadge.textContent = (data.category || 'GK').toUpperCase();
    els.kbcDiffBadge.textContent =
      STUDENT_LEVEL_LABELS[String(data.difficulty || 'easy').toLowerCase()] || 'CLASS 6–10';
    setClockDisplay(1, 1);
    els.kbcTimerText.textContent = String(state.room?.gameSettings?.secondsPerQuestion || 30);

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
    els.kbcStartClockNowBtn.classList.add('hidden');

    setHostSpeaking(true);
    if (isFirstQuestion) {
      window.soundFX.playIntroWinBg();
    } else {
      window.soundFX.playPop();
    }
    renderScoreboard(data.scoreboard);
    renderLifelineButtons();
    if (els.kbcLifelinePanel) els.kbcLifelinePanel.classList.add('hidden');
    if (els.kbcCenterTimer) els.kbcCenterTimer.classList.add('hidden');

    window.soundFX.speakSequence(
      [
        {
          text: `${greetingHindi}${qLabelHi}, ${spokenPrize} के लिए! तैयार हो जाइए।`,
          hinglishText: `${greetingHinglish}${qLabelEn}, ${spokenPrize} ke liye! Taiyaar ho jaiye.`,
          lang: 'hi-IN',
        },
      ],
      () => {
        setHostSpeaking(false);
        if (isHost()) {
          state.socket.emit('kbc:ready_done', { roundNumber: data.roundNumber });
        }
      },
      { pauseAfterMs: 550, mutedWaitMs: 1000, safetyMs: 45000 }
    );
  });

  // Phase 1: Host reads question -> play kbc-question-intro.mp3 in background -> pause 2s -> emit kbc:start_clock
  socket.on('kbc:question', (data) => {
    clearTimers();
    window.soundFX.stopVoice();
    window.soundFX.preloadKbcTracks();
    state.clockRunning = false;
    state.kbcRoundNumber = data.roundNumber;
    state.myLockedOption = null;
    state.latestLockedIds = new Set();
    state.claimedOptions = {};
    state.kbcHiddenOptions = new Set();
    state.kbcCurrentIsMilestone = Boolean(data.isMilestone);
    showScreen('kbc');

    // Play kbc-question-intro.mp3 in background while host reads the question
    window.soundFX.playQuestionBg();

    const lang = data.language || 'both';
    const prizeLabel = formatRupeesSafe(data.prizeAmount, data.prizeLabel);

    els.kbcRoundBadge.textContent = `Q ${data.roundNumber} / ${data.totalRounds}`;
    els.kbcPrizeBadge.textContent = prizeLabel;
    els.kbcCatBadge.textContent = (data.category || 'GK').toUpperCase();
    els.kbcDiffBadge.textContent =
      STUDENT_LEVEL_LABELS[String(data.difficulty || 'easy').toLowerCase()] || 'CLASS 6–10';
    setClockDisplay(1, 1);
    const totalSecs = Math.round(data.timeLimitMs / 1000);
    els.kbcTimerText.textContent = String(totalSecs);
    if (els.kbcCenterTimer && els.kbcCenterTimerNum) {
      els.kbcCenterTimerNum.textContent = String(totalSecs);
      els.kbcCenterTimer.classList.remove('hidden', 'is-lock-wait');
    }

    renderLadder(data.ladder, data.roundNumber);
    renderScoreboard(data.scoreboard);
    renderLifelineButtons();

    els.kbcReadyPanel.classList.add('hidden');
    els.kbcQuestionPanel.classList.remove('hidden');
    els.kbcLockStatusBanner.classList.add('hidden');
    if (els.kbcLifelinePanel) {
      els.kbcLifelinePanel.classList.add('hidden');
      els.kbcLifelinePanel.innerHTML = '';
      delete els.kbcLifelinePanel.dataset.llType;
      delete els.kbcLifelinePanel.dataset.llPhase;
    }
    const hasDistinctHi = Boolean(data.questionHi && data.questionHi !== data.question);

    els.kbcStartClockNowBtn.classList.toggle('hidden', !isHost());
    els.kbcHostStatus.textContent = hasDistinctHi
      ? `🎙️ Host sawaal padh rahe hain (English & Hindi)... Buttons unlock when ${totalSecs}s timer starts!`
      : '🎙️ Host sawaal padh rahe hain... Buttons unlock when timer starts!';

    if (lang === 'hi') {
      els.kbcQuestionText.textContent = data.questionHi;
      els.kbcQuestionTextHi.textContent = '';
    } else if (lang === 'en' || !hasDistinctHi) {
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
        if (!state.clockRunning || state.kbcLifelineBusy || state.myLockedOption !== null) return;
        state.socket.emit('kbc:answer', { optionIndex: idx }, (res) => {
          if (res && res.accepted) {
            state.myLockedOption = idx;
            btn.classList.remove('ll-suggested');
            btn.classList.add('locked-choice');
            els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((b) => {
              b.disabled = true;
            });
            const sec = (res.responseTimeMs / 1000).toFixed(2);
            els.kbcHostStatus.textContent = `Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s)`;
            els.kbcLockStatusBanner.textContent = res.soloImmediate
              ? `🔒 Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s) — Waiting 3s for Computer Mahashay...`
              : res.allLocked
              ? `🔒 Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s) — Everyone locked! Checking answers...`
              : `🔒 Option ${LETTERS[idx]} lock kiya jaaye! (${sec}s) — Waiting for teammates or timer...`;
            els.kbcLockStatusBanner.classList.remove('hidden');
            renderLifelineButtons();
            window.soundFX.playLock();
          } else if (res && res.reason) {
            showToast(res.reason, true);
          }
        });
      });
      els.kbcOptionsGrid.appendChild(btn);
    });

    // Speak question (English + distinct Hindi if available) and immediately unlock options!
    const speechItems = [];
    if (lang === 'hi' && hasDistinctHi) {
      speechItems.push({
        text: data.questionHi,
        hinglishText: data.questionHinglish,
        lang: 'hi-IN',
      });
    } else if (lang === 'en' || !hasDistinctHi) {
      speechItems.push({
        text: data.question,
        lang: 'en-IN',
      });
    } else {
      speechItems.push({
        text: data.question,
        lang: 'en-IN',
      });
      speechItems.push({
        text: data.questionHi,
        hinglishText: data.questionHinglish,
        lang: 'hi-IN',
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
      { pauseAfterMs: 0, mutedWaitMs: 1000, safetyMs: 90000 }
    );
  });

  // Phase 2: Clock begins -> loop the clock track synced to client start time and announce yellow Padav milestones.
  socket.on('kbc:clock_start', (data) => {
    const myId = getMyPlayerId();
    const me = (state.latestScoreboard || []).find((p) => p.id === myId);
    const amEliminated = Boolean(me && me.eliminated);
    state.clockRunning = !amEliminated;
    window.soundFX.stopVoice();
    window.soundFX.stopMp3Clip();
    setHostSpeaking(false);
    els.kbcStartClockNowBtn.classList.add('hidden');
    els.kbcHostStatus.textContent = amEliminated
      ? '❌ You were eliminated! Watching remaining players...'
      : state.kbcCurrentIsMilestone
      ? '💎 Safe Padav Milestone! Bahut dhyan se kheliye — click your answer!'
      : '⏱️ Samay shuru hota hai ab! Click your answer or use a Lifeline!';
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = amEliminated;
    });
    renderClaimedOptions();
    renderLifelineButtons();

    const clockStartedAt = Date.now();
    if (state.kbcCurrentIsMilestone) {
      window.soundFX.startTikTikLoop({
        volume: 0.36,
        remainingMs: data.timeLimitMs,
        totalMs: data.timeLimitMs,
      });
      window.soundFX.playCautionMp3();
    } else {
      window.soundFX.startTikTikLoop({
        volume: 0.78,
        remainingMs: data.timeLimitMs,
        totalMs: data.timeLimitMs,
      });
    }
    startQuestionTimer(data.timeLimitMs, clockStartedAt, data.timeLimitMs);
  });

  socket.on('kbc:player_locked', (data) => {
    const myId = getMyPlayerId();
    if (data.playerId === myId && Number.isInteger(data.optionIndex)) {
      state.myLockedOption = data.optionIndex;
    }
    state.latestLockedIds = new Set(data.lockedPlayerIds || []);
    if (data.claimedOptions) {
      state.claimedOptions = data.claimedOptions;
      renderClaimedOptions();
    }
    renderScoreboard(state.latestScoreboard, state.latestLockedIds);
    if (data.playerId === myId) {
      renderLifelineButtons();
    }
    if (data.soloImmediate || data.allLocked) {
      state.clockRunning = false;
      if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
      }
      window.soundFX.stopTikTikLoop();
    }
  });

  // Multiplayer teammate used a lifeline independently — update scoreboard/notice without touching my lifelines or panel
  socket.on('kbc:player_lifeline', (data) => {
    if (data.scoreboard) renderScoreboard(data.scoreboard, state.latestLockedIds);
    renderLifelineButtons();
    const myId = getMyPlayerId();
    if (data.playerId && data.playerId !== myId) {
      const labelShort = {
        fiftyFifty: '50:50',
        phoneFriend: 'Phone a Friend',
        expert: 'Expert Advice',
        audiencePoll: 'Audience Poll',
      };
      showToast(`${data.playerName || 'Teammate'} used ${labelShort[data.type] || 'a lifeline'}`);
    }
  });

  // Phase 2.2: Solo Lifeline pauses clock + audio for 5s, animates blinking/shuffling/poll graph, then resumes!
  socket.on('kbc:lifeline_pause', (data) => {
    const myId = getMyPlayerId();
    if (data.scoreboard) renderScoreboard(data.scoreboard, state.latestLockedIds);
    if (data.playerId && data.playerId !== myId) {
      return;
    }

    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    if (state.kbcLifelineAnimInterval) {
      clearInterval(state.kbcLifelineAnimInterval);
      state.kbcLifelineAnimInterval = null;
    }
    state.clockRunning = false;
    window.soundFX.pauseClockAudio();

    setClockDisplay(data.remainingMs, data.totalMs || data.remainingMs || 15000);
    if (els.kbcCenterTimer) {
      els.kbcCenterTimer.classList.remove('hidden', 'is-lock-wait');
      els.kbcCenterTimer.classList.add('is-ll-pause');
    }

    const isShuffle = data.type === 'fiftyFifty';
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = true;
      if (!btn.classList.contains('fifty-blank')) {
        btn.classList.add(isShuffle ? 'll-shuffling' : 'll-blinking');
      }
    });
    renderLifelineButtons();

    const startedAt = Date.now();
    const pauseMs = data.pauseMs || 5000;
    els.kbcHostStatus.textContent = `⏸️ Timer paused (5s): ${LIFELINE_LABELS[data.type] || 'Lifeline'}...`;

    const renderHoldFrame = () => {
      const remSec = Math.max(0, Math.ceil((pauseMs - (Date.now() - startedAt)) / 1000));
      renderLifelineHoldFrame(data.type, remSec, true);
    };

    renderHoldFrame();
    state.kbcLifelineAnimInterval = setInterval(renderHoldFrame, 190);
  });

  socket.on('kbc:lifeline_resume', (data) => {
    const myId = getMyPlayerId();
    if (state.kbcLifelineAnimInterval) {
      clearInterval(state.kbcLifelineAnimInterval);
      state.kbcLifelineAnimInterval = null;
    }
    if (els.kbcCenterTimer) {
      els.kbcCenterTimer.classList.remove('is-ll-pause');
    }

    if (data.scoreboard) renderScoreboard(data.scoreboard, state.latestLockedIds);
    const me = (state.latestScoreboard || []).find((p) => p.id === myId);
    const amEliminated = Boolean(me && me.eliminated);
    state.clockRunning = !amEliminated && state.myLockedOption === null;

    let hostResumeMsg = '⏱️ Timer resumed! Tap & lock your answer!';
    if (!data.playerId || data.playerId === myId) {
      els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
        btn.classList.remove('ll-blinking', 'll-shuffling', 'll-suggested');
      });
      if (data.result) {
        hostResumeMsg = applyLifelineResult(data.type, data.result);
      }
    }

    renderClaimedOptions();
    renderLifelineButtons();
    els.kbcHostStatus.textContent = hostResumeMsg;
    const totalMs = data.totalMs || data.remainingMs || 30000;
    window.soundFX.resumeClockAudio({
      isMilestone: state.kbcCurrentIsMilestone,
      remainingMs: data.remainingMs,
      totalMs,
    });
    startQuestionTimer(data.remainingMs, Date.now(), totalMs);
  });

  socket.on('kbc:player_quit', (data) => {
    if (data.scoreboard) renderScoreboard(data.scoreboard, state.latestLockedIds);
    showToast(`${data.avatar} ${data.name} quit safely with ${data.safePrizeLabel}!`);
    renderClaimedOptions();
    renderLifelineButtons();
  });

  // Phase 2.5: Once answer is locked -> play kbc-suspense.mp3 in background & wait 3s with center countdown!
  socket.on('kbc:lock_check', (data) => {
    clearTimers();
    state.clockRunning = false;
    els.kbcStartClockNowBtn.classList.add('hidden');
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = true;
      btn.classList.remove('ll-suggested', 'll-blinking', 'll-shuffling');
    });
    if (data.claimedOptions) {
      state.claimedOptions = data.claimedOptions;
      renderClaimedOptions();
    }
    renderLifelineButtons();
    setHostSpeaking(true);
    els.kbcHostStatus.textContent =
      '🖥️ Answer Locked! Computer Mahashay checking answer... (3s)';
    els.kbcLockStatusBanner.textContent =
      '⏳ Answer Locked! Checking with Computer Mahashay... (3s)';
    els.kbcLockStatusBanner.classList.remove('hidden');

    window.soundFX.playLockSuspenseSequence();
    startLockCheckTimer(data.checkMs || 3000, Date.now());
  });

  // Phase 2.6: ₹7 Crore Final Question Drama (no 3s waiting timer!)
  socket.on('kbc:jackpot_finale', (data) => {
    clearTimers();
    state.clockRunning = false;
    els.kbcStartClockNowBtn.classList.add('hidden');
    if (els.kbcCenterTimer) {
      els.kbcCenterTimer.classList.add('hidden');
      els.kbcCenterTimer.classList.remove('is-lock-wait', 'is-ll-pause');
    }
    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = true;
      btn.classList.remove('ll-suggested', 'll-blinking', 'll-shuffling');
    });
    if (data.claimedOptions) {
      state.claimedOptions = data.claimedOptions;
      renderClaimedOptions();
    }
    renderLifelineButtons();
    setHostSpeaking(true);

    const ansText =
      (state.room?.gameSettings?.language || 'both') === 'hi'
        ? data.correctOptionHi
        : data.correctOption;

    if (data.isWinner) {
      const winnerIsMe = data.isSolo || !data.winnerId || data.winnerId === getMyPlayerId();
      els.kbcHostStatus.textContent = '💎 ₹7 CRORE FINAL LOCK! Listen closely...';
      els.kbcLockStatusBanner.textContent = '🔒 Answer Locked for ₹7 Crore! Checking result...';
      els.kbcLockStatusBanner.classList.remove('hidden');

      window.soundFX.playJackpotWinnerFinale({
        onRevealFiveSecLeft: () => {
          els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
            const idx = Number(btn.dataset.optionIndex);
            btn.classList.remove('locked-choice', 'claimed-other');
            if (idx === data.correctIndex) btn.classList.add('correct');
            else if (state.myLockedOption === idx) btn.classList.add('wrong');
          });
          els.kbcLockStatusBanner.classList.add('hidden');
          els.kbcHostStatus.textContent = winnerIsMe
            ? `👑 SAAT CRORE!! Option ${LETTERS[data.correctIndex]} — ${ansText}! यह राशि आपके खाते में भेज दी जाएगी!`
            : `👑 ${data.winnerName || 'Winner'} won SAAT CRORE!! Correct Option ${LETTERS[data.correctIndex]} — ${ansText}!`;
          launchFirecrackers();
          startMoneyRain();
        },
        onEnded: () => {
          setHostSpeaking(false);
          if (isHost()) {
            state.socket.emit('kbc:jackpot_done', { roundNumber: data.roundNumber });
          }
        },
      });
    } else {
      // Wrong option on 7 Crore: play the female TTS result cue, then reveal the correct answer.
      els.kbcHostStatus.textContent = '🎙️ Listening to ₹7 Crore final result...';
      els.kbcLockStatusBanner.classList.add('hidden');

      window.soundFX.playJackpotLoserFinale({
        onEnded: () => {
          els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
            const idx = Number(btn.dataset.optionIndex);
            btn.classList.remove('locked-choice', 'claimed-other');
            if (idx === data.correctIndex) btn.classList.add('correct');
            else if (state.myLockedOption === idx) btn.classList.add('wrong');
          });
          els.kbcHostStatus.textContent = `Best Wishes! Sahi jawaab Option ${LETTERS[data.correctIndex]} (${ansText}) tha — Next baar phir aaiye!`;
          setHostSpeaking(false);
          state.revealTimeout = setTimeout(() => {
            if (isHost()) {
              state.socket.emit('kbc:jackpot_done', { roundNumber: data.roundNumber });
            }
          }, 2200);
        },
      });
    }
  });

  // Phase 3: Check completed -> reveal Green/Red directly on options -> emit result_done
  socket.on('kbc:round_result', (data) => {
    clearTimers();
    if (!data.afterJackpotFinale) {
      window.soundFX.stopAllMp3();
    }
    state.clockRunning = false;
    if (els.kbcCenterTimer) {
      els.kbcCenterTimer.classList.remove('is-lock-wait');
    }
    setClockDisplay(0, 1);

    els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((btn) => {
      btn.disabled = true;
      btn.classList.remove('ll-suggested');
    });
    renderLifelineButtons();

    els.kbcQuestionPanel.classList.remove('hidden');
    els.kbcStartClockNowBtn.classList.add('hidden');
    els.kbcLockStatusBanner.classList.add('hidden');

    renderScoreboard(data.scoreboard, new Set());
    const myEntry = (data.scoreboard || []).find((p) => p.id === state.playerId);
    const myWonPrizeLabel = (myEntry && myEntry.prizeLabel) || '₹0';
    const spokenMyWon = window.soundFX.prizeToSpeech(myEntry?.score || 0, myWonPrizeLabel);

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

    const isMultiplayer = (data.scoreboard || []).length > 1;
    const iLocked = state.myLockedOption !== null;
    const iWasCorrect = iLocked && state.myLockedOption === data.correctIndex;
    let revealSpeechItem = null;

    const myDisplayJi = withJi(myEntry?.name || getPlayerName());
    const myDisplayJiHi = withJiHi(myEntry?.name || getPlayerName());

    if (!isMultiplayer && (!iLocked || !iWasCorrect)) {
      const lossHeadlinePrefix = iLocked ? 'Galat Jawaab' : 'Samay Samapt! Koi jawaab nahi diya';
      const safeTransferHi = myEntry && myEntry.score > 0 ? ' यह राशि आपके खाते में भेज दी जाएगी!' : '';
      const safeTransferEn = myEntry && myEntry.score > 0 ? ' Yeh raashi aapke khaate mein bhej di jaayegi!' : '';
      els.kbcHostStatus.textContent = `${lossHeadlinePrefix}, ${myDisplayJi}! Safe Prize: ${myWonPrizeLabel}${safeTransferHi} — Next baar aaiye aur padhai karke!`;
      if (!data.afterJackpotFinale) {
        window.soundFX.playWrong();
      }
      revealSpeechItem = {
        text: iLocked
          ? `गलत जवाब, ${myDisplayJiHi}! ... आप यह खेल हार गए हैं। आपकी सुरक्षित जीती राशि है ${spokenMyWon}।${safeTransferHi} ... नेक्स्ट बार आइए और पढ़ाई करके!`
          : `समय समाप्त, ${myDisplayJiHi}! ... आपने समय पर कोई जवाब नहीं दिया। आपकी सुरक्षित जीती राशि है ${spokenMyWon}।${safeTransferHi} ... नेक्स्ट बार आइए और पढ़ाई करके!`,
        hinglishText: iLocked
          ? `Galat jawaab, ${myDisplayJi}! Aap haar gaye hain. Aapki surakshit rashi hai ${spokenMyWon}.${safeTransferEn} Next baar aaiye aur padhai karke!`
          : `Samay samapt, ${myDisplayJi}! Aapne koi jawaab nahi diya. Aapki surakshit rashi hai ${spokenMyWon}.${safeTransferEn} Next baar aaiye aur padhai karke!`,
        lang: 'hi-IN',
      };
    } else if (data.winner) {
      const isMe = data.winner.id === state.playerId;
      const winnerJi = withJi(data.winner.name);
      const winnerJiHi = withJiHi(data.winner.name);
      const spokenWon = window.soundFX.prizeToSpeech(data.winner.prizeWon, data.winner.prizeWonLabel);
      els.kbcHostStatus.textContent = `Sahi Jawaab! Wah! Adbhut! ${winnerJi}! Aapne ${data.winner.prizeWonLabel} ki raashi jeeti! यह राशि आपके खाते में भेज दी जाएगी!`;

      if (!data.afterJackpotFinale) {
        if (iLocked && !iWasCorrect) {
          window.soundFX.playWrong();
        } else {
          window.soundFX.playWinMp3();
        }
        if (isMe) launchConfetti();
      }
      revealSpeechItem = {
        text: `सही जवाब! ... वाह, अद्भुत! ${winnerJiHi}! आपने ${spokenWon} की राशि जीती! यह राशि आपके खाते में भेज दी जाएगी!`,
        hinglishText: `Sahi jawaab! Wah! Adbhut! ${winnerJi}! Aapne ${spokenWon} ki raashi jeeti! Yeh raashi aapke khaate mein bhej di jaayegi!`,
        lang: 'hi-IN',
      };
    } else if (isMultiplayer && iLocked && !iWasCorrect) {
      els.kbcHostStatus.textContent = `Galat jawaab, ${myDisplayJi}! Keep playing — agla sawaal aa raha hai!`;
      window.soundFX.playWrong();
      revealSpeechItem = {
        text: `गलत जवाब, ${myDisplayJiHi}! ... कोई बात नहीं, आप आगे भी खेल सकते हैं! सही जवाब है ऑप्शन ${LETTERS[data.correctIndex]}... ${data.correctOptionHi || data.correctOption}.`,
        hinglishText: `Galat jawaab, ${myDisplayJi}! Koi baat nahi, aap aage bhi khel sakte hain! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}, ${data.correctOption}.`,
        lang: 'hi-IN',
      };
    } else {
      els.kbcHostStatus.textContent = `Samay samapt! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}!`;
      window.soundFX.playWrong();
      revealSpeechItem = {
        text: `समय समाप्त! ... सही जवाब है ऑप्शन ${LETTERS[data.correctIndex]}... ${data.correctOptionHi || data.correctOption}.`,
        hinglishText: `Samay samapt! Sahi jawaab hai Option ${LETTERS[data.correctIndex]}, ${data.correctOption}.`,
        lang: 'hi-IN',
      };
    }

    if (data.afterJackpotFinale) {
      setHostSpeaking(false);
      state.revealTimeout = setTimeout(() => {
        if (isHost()) {
          state.socket.emit('kbc:result_done', { roundNumber: data.roundNumber });
        }
      }, 1200);
      return;
    }

    setHostSpeaking(true);
    const speakDelay = data.winner && !iWasCorrect ? 200 : data.winner ? 650 : 150;
    state.revealTimeout = setTimeout(() => {
      window.soundFX.speakSequence(
        [revealSpeechItem],
        () => {
          setHostSpeaking(false);
          if (isHost()) {
            state.socket.emit('kbc:result_done', { roundNumber: data.roundNumber });
          }
        },
        { pauseAfterMs: 650, mutedWaitMs: 1100, safetyMs: 45000 }
      );
    }, speakDelay);
  });

  socket.on('kbc:game_over', (data) => {
    clearTimers();
    showScreen('podium');
    if (!window.soundFX._parallelAudios || window.soundFX._parallelAudios.length === 0) {
      window.soundFX.playFanfare();
    }
    launchConfetti();

    const winner = data.winner;
    const winnerJi = winner ? withJi(winner.name) : '';
    const winnerJiHi = winner ? withJiHi(winner.name) : '';

    const winnerHasCash = Boolean(winner && winner.score > 0);
    const podiumTransferNote = winnerHasCash ? ' — यह राशि आपके खाते में भेज दी जाएगी!' : '';

    if (data.endedByQuit) {
      els.podiumTitle.textContent = winner
        ? `🏃 ${winner.avatar} ${winnerJi} Quit Safely with ${winner.prizeLabel || '₹0'}!`
        : 'Walked Away!';
      els.podiumSubtitle.textContent =
        `💎 Safe Padav Cash-Out! Smart move — guaranteed prize locked!${podiumTransferNote}`;
    } else if (data.endedByElimination) {
      els.podiumTitle.textContent = winner
        ? `${winner.avatar} ${winnerJi} Won ${winner.prizeLabel || '₹0'}!`
        : 'Game Over!';
      els.podiumSubtitle.textContent = winnerHasCash
        ? `💎 Safe Padav Won!${podiumTransferNote} 📚 Keep learning & try again!`
        : '📚 Next baar aaiye aur padhai karke! Keep learning & try again!';
    } else {
      els.podiumTitle.textContent = winner
        ? `${winner.avatar} ${winnerJi} — ${winner.prizeLabel || '₹0'}!`
        : 'Quiz Complete!';
      els.podiumSubtitle.textContent =
        winner && winner.score >= 70000000
          ? `👑 MAHA-VIJETA! ₹7 Crore Jackpot Achieved!${podiumTransferNote}`
          : `Final KBC Winnings & Awards${podiumTransferNote}`;
    }

    if (winner && data.endedByQuit) {
      const spokenSafe = window.soundFX.prizeToSpeech(winner.score, winner.prizeLabel);
      const bankNoteHi = winner.score > 0 ? ' यह राशि आपके खाते में भेज दी जाएगी!' : '';
      const bankNoteEn = winner.score > 0 ? ' Yeh raashi aapke khaate mein bhej di jaayegi!' : '';
      window.soundFX.speak(
        `बहुत बढ़िया निर्णय ${winnerJiHi}! ... आपने ${spokenSafe} की सुरक्षित राशि जीती और खेल समाप्त किया!${bankNoteHi}`,
        {
          lang: 'hi-IN',
          hinglishText: `Bahut badhiya nirnay ${winnerJi}! Aapne ${spokenSafe} ki surakshit raashi jeeti aur khel samapt kiya!${bankNoteEn}`,
        }
      );
    } else if (winner && !data.endedByElimination) {
      const spokenTotal = window.soundFX.prizeToSpeech(winner.score, winner.prizeLabel);
      const bankNoteHi = winner.score > 0 ? ' यह राशि आपके खाते में भेज दी जाएगी!' : '';
      const bankNoteEn = winner.score > 0 ? ' Yeh raashi aapke khaate mein bhej di jaayegi!' : '';
      window.soundFX.speak(
        `बधाई हो ${winnerJiHi}! ... आपकी कुल पुरस्कार राशि ${spokenTotal} है!${bankNoteHi}`,
        {
          lang: 'hi-IN',
          hinglishText: `Badhaai ho ${winnerJi}! Aapki kul inaami raashi ${spokenTotal} hai!${bankNoteEn}`,
        }
      );
    } else if (data.endedByElimination) {
      const spokenWon = window.soundFX.prizeToSpeech(winner?.score || 0, winner?.prizeLabel);
      const bankNoteHi = winner && winner.score > 0 ? ' यह राशि आपके खाते में भेज दी जाएगी।' : '';
      const bankNoteEn = winner && winner.score > 0 ? ' Yeh raashi aapke khaate mein bhej di jaayegi.' : '';
      window.soundFX.speak(
        `${winnerJiHi ? winnerJiHi + ', ' : ''}आपकी जीती हुई राशि है ${spokenWon}।${bankNoteHi} ... नेक्स्ट बार आइए और पढ़ाई करके!`,
        {
          lang: 'hi-IN',
          hinglishText: `${winnerJi ? winnerJi + ', ' : ''}Aapki jeeti hui rashi hai ${spokenWon}.${bankNoteEn} Next baar aaiye aur padhai karke!`,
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
    state.csLatestScoreboard = data.scoreboard || [];
    state.csPhaseState = { phase: 'dealing', scoreboard: data.scoreboard };
    showScreen('chor_sipahi');

    els.csRoundBadge.textContent = `Round ${data.roundNumber} / ${data.totalRounds}`;
    els.csDeclareRajaBtn.classList.add('hidden');
    els.csNextRoundBtn.classList.add('hidden');
    if (els.csTossStage) {
      els.csTossStage.classList.remove('hidden');
    }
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
    els.csDeclareRajaBtn.classList.toggle('hidden', !iAmRaja);
    els.csNextRoundBtn.classList.add('hidden');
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

    els.csDeclareRajaBtn.classList.add('hidden');
    els.csNextRoundBtn.classList.add('hidden');
    window.soundFX.playLock();
    renderCsCourt();
  });

  socket.on('cs:voice_state', (data) => {
    if (!data || !data.playerId) return;
    state.csVoiceByPlayer.set(data.playerId, {
      micOn: Boolean(data.micOn),
      speaking: Boolean(data.micOn && data.speaking),
    });
    if (data.micOn && data.playerId !== state.playerId && !state.csRtcPeers.has(data.playerId)) {
      ensureCsRtcPeer(data.playerId, true);
    }
    syncCsVoiceIndicators();
  });

  socket.on('cs:rtc_signal', (data) => {
    handleCsRtcSignal(data);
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

    els.csDeclareRajaBtn.classList.add('hidden');
    els.csNextRoundBtn.classList.toggle('hidden', !isHost());

    if (data.caught) {
      window.soundFX.playCorrect();
      launchConfetti();
    } else {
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
    els.podiumSubtitle.textContent = '👑 Raja Bajeer Chor Sipahi — Final Scoreboard';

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

  if (els.voiceSpeedSelect) {
    const initialSpeed = window.soundFX.voiceSpeed || 1.2;
    const matchOpt = Array.from(els.voiceSpeedSelect.options).find(
      (opt) => Number(opt.value) === initialSpeed
    );
    els.voiceSpeedSelect.value = matchOpt ? matchOpt.value : '1.2';
    els.voiceSpeedSelect.addEventListener('change', () => {
      const updated = window.soundFX.setVoiceSpeed(els.voiceSpeedSelect.value);
      showToast(`Host voice speed set to ${updated}x`);
    });
  }

  els.soundToggleBtn.addEventListener('click', () => {
    window.soundFX.muted = !window.soundFX.muted;
    if (window.soundFX.muted) {
      window.soundFX.stopSuspenseMusic();
      window.soundFX.stopVoice();
      setHostSpeaking(false);
    }
    els.soundToggleBtn.textContent = window.soundFX.muted ? '🔇 Muted' : '🔊 Music On';
  });

  els.playerNameInput.addEventListener('input', () => {
    if (getPlayerName()) {
      els.playerNameInput.setAttribute('aria-invalid', 'false');
      els.playerNameError?.classList.add('hidden');
    }
  });

  els.quickPlayBtn.addEventListener('click', () => {
    if (!requirePlayerName()) return;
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
    if (!requirePlayerName()) return;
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
    if (!requirePlayerName()) return;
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
    performLeaveRoom();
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

  els.csToggleHideBtn.addEventListener('click', () => {
    state.csChitHidden = !state.csChitHidden;
    renderCsSecretChit();
  });

  document.querySelectorAll('[data-voice-mic-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resumeCsRemoteAudios();
      if (state.csMicOn) {
        stopCsMic({ notifyServer: true });
      } else {
        startCsMic();
      }
    });
  });

  document.addEventListener('pointerdown', resumeCsRemoteAudios, { passive: true });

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
      },
    });
  };
  els.csSettingRounds.addEventListener('change', pushCsSettings);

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
      },
    });
  };
  els.ttSettingRounds.addEventListener('change', pushTtSettings);

  els.kbcStartClockNowBtn.addEventListener('click', () => {
    window.soundFX.stopVoice();
    setHostSpeaking(false);
    els.kbcStartClockNowBtn.classList.add('hidden');
    state.socket.emit('kbc:start_clock', {});
  });

  const triggerLifeline = (type) => {
    if (!state.clockRunning || state.kbcLifelineBusy || state.myLockedOption !== null) return;
    state.socket.emit('kbc:use_lifeline', { type }, (res) => {
      if (!res || !res.ok) {
        if (res && res.error) showToast(res.error, true);
        return;
      }
      window.soundFX.playPop();
      if (res.independent && typeof state._startLocalMultiplayerLifeline === 'function') {
        state._startLocalMultiplayerLifeline(res.type, res.pauseMs, res.result || res, res.lifelines);
      }
    });
  };

  els.kbcQuitBtn.addEventListener('click', () => {
    state.socket.emit('kbc:quit_game', {}, (res) => {
      if (res && !res.ok && res.error) {
        showToast(res.error, true);
      } else if (res && res.ok) {
        state.clockRunning = false;
        els.kbcQuitBtn.disabled = true;
        els.kbcOptionsGrid.querySelectorAll('.kbc-option-btn').forEach((b) => {
          b.disabled = true;
        });
        [els.kbcLife5050, els.kbcLifePhone, els.kbcLifeAudience, els.kbcLifeExpert].forEach((b) => {
          if (b) b.disabled = true;
        });
        els.kbcHostStatus.textContent = `🏃 You quit safely with ${res.safePrizeLabel || 'your Safe Prize'}!`;
        window.soundFX.stopAllMp3();
      }
    });
  });

  els.kbcLife5050.addEventListener('click', () => triggerLifeline('fiftyFifty'));
  els.kbcLifePhone.addEventListener('click', () => triggerLifeline('phoneFriend'));
  els.kbcLifeAudience.addEventListener('click', () => triggerLifeline('audiencePoll'));
  els.kbcLifeExpert.addEventListener('click', () => triggerLifeline('expert'));

  els.kbcLadderToggleBtn?.addEventListener('click', () => toggleKbcLadderDrawer());
  els.kbcLadderCloseBtn?.addEventListener('click', () => toggleKbcLadderDrawer(false));
  els.kbcLadderBackdrop?.addEventListener('click', () => toggleKbcLadderDrawer(false));

  els.playAgainBtn.addEventListener('click', () => {
    stopCelebrationCanvas();
    stopMoneyRain();
    window.soundFX.ensureCtx();
    state.socket.emit('room:start_game');
  });

  els.backToLobbyBtn.addEventListener('click', () => {
    stopCelebrationCanvas();
    stopMoneyRain();
    state.socket.emit('room:return_to_lobby');
  });

  document.querySelectorAll('[data-app-update]').forEach((btn) => {
    btn.addEventListener('click', performAppUpdate);
  });
  document.querySelectorAll('[data-app-download]').forEach((btn) => {
    btn.addEventListener('click', handleDownloadAppClick);
  });
  els.installPromptRetryBtn?.addEventListener('click', handleDownloadAppClick);
  els.installModalCloseBtn?.addEventListener('click', () => toggleInstallModal(false));
  els.installModalDoneBtn?.addEventListener('click', () => toggleInstallModal(false));
  els.installAppModal?.addEventListener('click', (e) => {
    if (e.target === els.installAppModal) toggleInstallModal(false);
  });
}

function markUpdateAvailable() {
  state.updateReady = true;
  document.querySelectorAll('[data-app-update]').forEach((btn) => {
    btn.classList.add('has-update');
    btn.textContent = '✨ Update Available';
  });
}

async function performAppUpdate() {
  const buttons = document.querySelectorAll('[data-app-update]');
  buttons.forEach((btn) => {
    btn.disabled = true;
    btn.textContent = '⏳ Updating...';
  });

  let reloaded = false;
  const doReload = () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  };

  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', doReload, { once: true });
      const reg = state.swRegistration || (await navigator.serviceWorker.getRegistration());
      if (reg) {
        await reg.update().catch(() => {});
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    }
    showToast('Updating to latest KhelManch Live...');
    setTimeout(doReload, 350);
  } catch {
    showToast('Refreshing app...', true);
    setTimeout(doReload, 300);
  }
}

async function handleDownloadAppClick() {
  if (isStandaloneApp()) return;
  if (state.deferredInstallPrompt) {
    try {
      const promptEvent = state.deferredInstallPrompt;
      state.deferredInstallPrompt = null;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        toggleInstallModal(false);
        showToast('Installing KhelManch Live...');
        return;
      }
    } catch {
      // Fall back to instructions modal below
    }
  }
  toggleInstallModal(true);
}

function registerServiceWorkerAndUpdates() {
  if (
    !('serviceWorker' in navigator) ||
    !(
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    )
  ) {
    return;
  }

  navigator.serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      state.swRegistration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        markUpdateAvailable();
      }
      reg.addEventListener('updatefound', () => {
        const nextWorker = reg.installing;
        if (!nextWorker) return;
        nextWorker.addEventListener('statechange', () => {
          if (nextWorker.state === 'installed' && navigator.serviceWorker.controller) {
            markUpdateAvailable();
          }
        });
      });
      reg.update().catch(() => {});
    })
    .catch(() => {});
}

function initAppNavigation() {
  syncStandaloneMode();
  const mq = window.matchMedia?.('(display-mode: standalone)');
  mq?.addEventListener?.('change', syncStandaloneMode);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    els.installPromptRetryBtn?.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    syncStandaloneMode();
    document.documentElement.classList.add('is-standalone-app');
    toggleInstallModal(false, { skipHistory: true });
    showToast('KhelManch Live installed!');
  });
  if (window.history?.replaceState && window.history?.pushState) {
    window.history.replaceState({ kmScreen: 'home', kmRoot: true }, '', window.location.href);
    window.history.pushState({ kmScreen: 'home', kmGuard: true }, '', window.location.href);

    // Arm a user-activated guard entry once on first interaction so mobile browsers keep Back on home
    let armedAfterGesture = false;
    const armGuardOnce = () => {
      if (armedAfterGesture) return;
      armedAfterGesture = true;
      window.removeEventListener('pointerdown', armGuardOnce);
      window.removeEventListener('keydown', armGuardOnce);
      if (state.currentScreen === 'home' && !window.history.state?.kmGestureGuard) {
        window.history.pushState(
          { kmScreen: 'home', kmGuard: true, kmGestureGuard: true },
          '',
          window.location.href
        );
      }
    };
    window.addEventListener('pointerdown', armGuardOnce, { passive: true });
    window.addEventListener('keydown', armGuardOnce);

    window.addEventListener('popstate', () => {
      if (state.ignoreNextPopCount > 0) {
        state.ignoreNextPopCount -= 1;
        return;
      }

      if (
        state.currentScreen === 'home' &&
        els.installAppModal &&
        !els.installAppModal.classList.contains('hidden')
      ) {
        toggleInstallModal(false, { skipHistory: true });
        return;
      }

      if (state.currentScreen === 'home') {
        pushHomeGuard(true);
        return;
      }

      if (
        state.currentScreen === 'kbc' &&
        els.kbcLadderPanel?.classList.contains('is-open')
      ) {
        toggleKbcLadderDrawer(false, { skipHistory: true });
        return;
      }

      if (state.currentScreen === 'lobby') {
        performLeaveRoom();
        return;
      }

      if (
        state.currentScreen === 'kbc' ||
        state.currentScreen === 'chor_sipahi' ||
        state.currentScreen === 'tiktak' ||
        state.currentScreen === 'podium'
      ) {
        if (isHost() && state.room && state.socket?.connected) {
          stopMoneyRain();
          window.soundFX.stopAllMp3();
          state.socket.emit('room:return_to_lobby', {}, (res) => {
            if (!res?.ok) performLeaveRoom();
          });
        } else {
          performLeaveRoom();
        }
        return;
      }

      performLeaveRoom();
    });
  }

  // Prevent accidental keyboard refresh shortcuts when installed as an app (APK/PWA)
  window.addEventListener('keydown', (e) => {
    if (!isStandaloneApp()) return;
    const isRefreshCombo =
      e.key === 'F5' || ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'r');
    if (isRefreshCombo) {
      e.preventDefault();
    }
  });
}

async function init() {
  initAppNavigation();
  renderAvatarPicker();
  bindEvents();
  connectSocket();

  registerServiceWorkerAndUpdates();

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
