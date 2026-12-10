const path = require('path');
const http = require('http');
const os = require('os');
const express = require('express');
const { Server } = require('socket.io');

const { getGameList } = require('./games/registry');
const { RoomManager } = require('./rooms/roomManager');
const { KbcGameEngine } = require('./games/kbc/engine');
const { ChorSipahiEngine } = require('./games/chorSipahi/engine');
const { TikTakEngine } = require('./games/tiktak/engine');
const { synthesizeSpeech } = require('./tts/neuralTts');

const ALLOWED_REACTIONS = new Set(['🎉', '⚡', '🤔', '👏', '😂', '🔥', '👑', '💡']);

function createAppServer({ port = Number(process.env.PORT) || 3000, timingOverrides = {} } = {}) {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);
  const roomManager = new RoomManager();

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'microphone=(self)');
    next();
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/privacy', (_req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'privacy.html'));
  });

  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const rawPrints = String(process.env.ANDROID_SHA256_FINGERPRINTS || '').trim();
    if (!rawPrints) {
      res.sendFile(path.join(__dirname, '..', 'public', '.well-known', 'assetlinks.json'), {
        dotfiles: 'allow',
      });
      return;
    }
    const pkg = String(process.env.ANDROID_PACKAGE_NAME || 'com.khelmanch.live').trim();
    const prints = rawPrints
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: prints,
        },
      },
    ]);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'KhelManch Live', games: getGameList().length });
  });

  app.get('/api/games', (_req, res) => {
    res.json({ games: getGameList() });
  });

  app.get('/api/tts', async (req, res) => {
    try {
      const text = String(req.query.text || '').trim();
      const lang = String(req.query.lang || 'hi-IN');
      const mood = String(req.query.mood || 'host');
      if (!text) {
        res.status(400).json({ error: 'Missing text parameter' });
        return;
      }
      const mp3Buffer = await synthesizeSpeech({ text, lang, mood });
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(mp3Buffer);
    } catch (err) {
      res.status(503).json({ error: err.message || 'TTS unavailable' });
    }
  });

  function broadcastRoom(room) {
    io.to(room.code).emit('room:state', roomManager.serializeRoom(room));
  }

  io.on('connection', (socket) => {
    socket.on('room:create', (payload = {}, ack) => {
      // Leave any prior room cleanly
      const prior = roomManager.removeSocket(socket.id);
      if (prior?.room) broadcastRoom(prior.room);

      const {
        playerName,
        avatar,
        gameId = 'kbc',
        botCount = 0,
        botDifficulty = 'medium',
        localPlayer2Name = '',
        localPlayer2Avatar = '🐼',
      } = payload;
      const res = roomManager.createRoom({
        socketId: socket.id,
        playerName,
        avatar,
        gameId,
      });

      if (localPlayer2Name) {
        roomManager.addLocalPlayer({
          socketId: socket.id,
          name: localPlayer2Name,
          avatar: localPlayer2Avatar,
        });
      }

      const botsToAdd = Math.max(0, Math.min(Number(botCount) || 0, res.room.slots.length - 1));
      for (let i = 0; i < botsToAdd; i++) {
        roomManager.addBot({ socketId: socket.id, difficulty: botDifficulty });
      }

      socket.join(res.room.code);
      const serialized = roomManager.serializeRoom(res.room);
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true, room: serialized, playerId: socket.id });
    });

    socket.on('room:join', (payload = {}, ack) => {
      const prior = roomManager.removeSocket(socket.id);
      if (prior?.room) broadcastRoom(prior.room);

      const { code, playerName, avatar } = payload;
      const res = roomManager.joinRoom({
        code,
        socketId: socket.id,
        playerName,
        avatar,
      });

      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }

      socket.join(res.room.code);
      const serialized = roomManager.serializeRoom(res.room);
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true, room: serialized, playerId: socket.id });
    });

    socket.on('room:leave', (_payload, ack) => {
      const res = roomManager.removeSocket(socket.id);
      if (res?.room) {
        socket.leave(res.room.code);
        io.to(res.room.code).emit('cs:voice_state', {
          playerId: socket.id,
          micOn: false,
          speaking: false,
        });
        broadcastRoom(res.room);
      }
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:select_game', (payload = {}, ack) => {
      const res = roomManager.selectGame({ socketId: socket.id, gameId: payload.gameId });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true, room: roomManager.serializeRoom(res.room) });
    });

    socket.on('room:update_settings', (payload = {}, ack) => {
      const res = roomManager.updateSettings({
        socketId: socket.id,
        settings: payload.settings || {},
      });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:add_bot', (payload = {}, ack) => {
      const res = roomManager.addBot({
        socketId: socket.id,
        slotIndex: payload.slotIndex ?? null,
        difficulty: payload.difficulty || 'medium',
      });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:fill_bots', (payload = {}, ack) => {
      const res = roomManager.fillEmptySlotsWithBots({
        socketId: socket.id,
        difficulty: payload.difficulty || 'medium',
      });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:add_local_player', (payload = {}, ack) => {
      const res = roomManager.addLocalPlayer({
        socketId: socket.id,
        name: payload.name || 'Player 2',
        avatar: payload.avatar || '🐼',
      });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:choose_symbol', (payload = {}, ack) => {
      const res = roomManager.chooseSymbol({
        socketId: socket.id,
        symbol: payload.symbol ?? null,
      });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true, room: roomManager.serializeRoom(res.room) });
    });

    socket.on('room:remove_occupant', (payload = {}, ack) => {
      const res = roomManager.removeSlotOccupant({
        socketId: socket.id,
        slotIndex: Number(payload.slotIndex),
      });
      if (!res.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: res.error });
        return;
      }
      if (res.removedPlayerId) {
        const targetSocket = io.sockets.sockets.get(res.removedPlayerId);
        if (targetSocket) {
          targetSocket.leave(res.room.code);
          targetSocket.emit('room:kicked', { reason: 'Removed by room host.' });
        }
      }
      broadcastRoom(res.room);
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:start_game', (_payload, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Room not found.' });
        return;
      }
      if (room.hostId !== socket.id) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Only the host can start.' });
        return;
      }

      const check = roomManager.canStartGame(room);
      if (!check.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: check.reason });
        return;
      }

      if (room.activeEngine && typeof room.activeEngine.destroy === 'function') {
        room.activeEngine.destroy();
      }

      if (room.selectedGameId === 'kbc') {
        const engine = new KbcGameEngine({
          room,
          emit: (event, data) => io.to(room.code).emit(event, data),
          onGameFinished: () => broadcastRoom(room),
          timingOverrides,
        });
        room.activeEngine = engine;
        broadcastRoom(room);
        engine.start();
        if (typeof ack === 'function') ack({ ok: true });
        return;
      }

      if (room.selectedGameId === 'chor_sipahi') {
        const engine = new ChorSipahiEngine({
          room,
          emitToRoom: (event, data) => io.to(room.code).emit(event, data),
          emitToPlayer: (playerId, event, data) => io.to(playerId).emit(event, data),
          onGameFinished: () => broadcastRoom(room),
          timingOverrides,
        });
        room.activeEngine = engine;
        broadcastRoom(room);
        engine.start();
        if (typeof ack === 'function') ack({ ok: true });
        return;
      }

      if (room.selectedGameId === 'tiktak') {
        const engine = new TikTakEngine({
          room,
          emit: (event, data) => io.to(room.code).emit(event, data),
          onGameFinished: () => broadcastRoom(room),
          timingOverrides,
        });
        room.activeEngine = engine;
        broadcastRoom(room);
        engine.start();
        if (typeof ack === 'function') ack({ ok: true });
        return;
      }

      if (typeof ack === 'function') ack({ ok: false, error: 'Game not implemented yet.' });
    });

    socket.on('room:return_to_lobby', (_payload, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Room not found.' });
        return;
      }
      if (room.hostId !== socket.id) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Only host can return to lobby.' });
        return;
      }
      if (room.activeEngine && typeof room.activeEngine.destroy === 'function') {
        room.activeEngine.destroy();
      }
      room.activeEngine = null;
      room.status = 'lobby';
      for (const slot of room.slots) {
        if (slot.occupant) slot.occupant.score = 0;
      }
      broadcastRoom(room);
      io.to(room.code).emit('room:back_to_lobby');
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('room:reaction', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room) return;
      const emoji = String(payload.emoji || '');
      if (!ALLOWED_REACTIONS.has(emoji)) return;

      const slot = room.slots.find((s) => s.occupant && s.occupant.id === socket.id);
      if (!slot || !slot.occupant) return;

      io.to(room.code).emit('room:reaction', {
        playerId: socket.id,
        name: slot.occupant.name,
        avatar: slot.occupant.avatar,
        emoji,
      });
    });

    socket.on('kbc:answer', (payload = {}, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'kbc') {
        if (typeof ack === 'function') ack({ accepted: false, reason: 'No active KBC game.' });
        return;
      }
      const res = room.activeEngine.submitAnswer(socket.id, Number(payload.optionIndex));
      if (typeof ack === 'function') ack(res);
    });

    socket.on('kbc:use_lifeline', (payload = {}, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'kbc') {
        if (typeof ack === 'function') ack({ ok: false, error: 'No active KBC game.' });
        return;
      }
      const res = room.activeEngine.submitLifeline(socket.id, String(payload.type || ''));
      if (typeof ack === 'function') ack(res);
    });

    socket.on('kbc:quit_game', (_payload, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'kbc') {
        if (typeof ack === 'function') ack({ ok: false, error: 'No active KBC game.' });
        return;
      }
      const res = room.activeEngine.submitQuit(socket.id);
      if (typeof ack === 'function') ack(res);
    });

    socket.on('kbc:ready_done', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine) return;
      const expectedRound = Number(payload.roundNumber);
      if (expectedRound && room.activeEngine.currentRoundIndex + 1 !== expectedRound) return;
      room.activeEngine.signalReadyDone();
    });

    socket.on('kbc:start_clock', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine) return;
      const expectedRound = Number(payload.roundNumber);
      if (expectedRound && room.activeEngine.currentRoundIndex + 1 !== expectedRound) return;
      room.activeEngine.startClock();
    });

    socket.on('kbc:result_done', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine) return;
      const expectedRound = Number(payload.roundNumber);
      if (expectedRound && room.activeEngine.currentRoundIndex + 1 !== expectedRound) return;
      room.activeEngine.signalResultDone();
    });

    socket.on('kbc:jackpot_done', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine) return;
      room.activeEngine.signalJackpotDone(Number(payload.roundNumber) || null);
    });

    socket.on('kbc:next', () => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine) return;
      room.activeEngine.advanceNow();
    });

    socket.on('cs:declare_raja', (_payload, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'chor_sipahi') {
        if (typeof ack === 'function') ack({ accepted: false, reason: 'No active game.' });
        return;
      }
      const res = room.activeEngine.declareRaja(socket.id);
      if (typeof ack === 'function') ack(res);
    });

    socket.on('cs:guess', (payload = {}, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'chor_sipahi') {
        if (typeof ack === 'function') ack({ accepted: false, reason: 'No active game.' });
        return;
      }
      const res = room.activeEngine.submitGuess(socket.id, payload.suspectId);
      if (typeof ack === 'function') ack(res);
    });

    socket.on('cs:bluff', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'chor_sipahi') return;
      room.activeEngine.sendBluff(socket.id, payload.presetKey);
    });

    socket.on('cs:next', () => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine) return;
      room.activeEngine.advanceNow();
    });

    socket.on('cs:voice_state', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (
        !room ||
        (room.selectedGameId !== 'chor_sipahi' && room.selectedGameId !== 'tiktak')
      ) {
        return;
      }
      io.to(room.code).emit('cs:voice_state', {
        playerId: socket.id,
        micOn: Boolean(payload.micOn),
        speaking: Boolean(payload.micOn && payload.speaking),
      });
    });

    socket.on('cs:rtc_signal', (payload = {}) => {
      const room = roomManager.getRoomBySocket(socket.id);
      const targetId = String(payload.toPlayerId || '');
      if (!room || !targetId || targetId === socket.id) return;
      const targetRoom = roomManager.getRoomBySocket(targetId);
      if (!targetRoom || targetRoom.code !== room.code) return;
      io.to(targetId).emit('cs:rtc_signal', {
        fromPlayerId: socket.id,
        description: payload.description || null,
        candidate: payload.candidate || null,
      });
    });

    socket.on('tt:move', (payload = {}, ack) => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || !room.activeEngine || room.selectedGameId !== 'tiktak') {
        if (typeof ack === 'function') ack({ accepted: false, reason: 'No active Tik Tak Toe match.' });
        return;
      }
      const res = room.activeEngine.submitMove(socket.id, Number(payload.cellIndex), {
        isHostOverrideForLocal: room.hostId === socket.id,
      });
      if (typeof ack === 'function') ack(res);
    });

    socket.on('tt:next', () => {
      const room = roomManager.getRoomBySocket(socket.id);
      if (!room || room.hostId !== socket.id || !room.activeEngine || room.selectedGameId !== 'tiktak') return;
      room.activeEngine.advanceNow();
    });

    socket.on('disconnect', () => {
      const res = roomManager.removeSocket(socket.id);
      if (res?.room) {
        io.to(res.room.code).emit('cs:voice_state', {
          playerId: socket.id,
          micOn: false,
          speaking: false,
        });
        broadcastRoom(res.room);
      }
    });
  });

  function getLanUrls(boundPort) {
    const nets = os.networkInterfaces();
    const urls = [];
    for (const ifaceList of Object.values(nets)) {
      for (const net of ifaceList || []) {
        if (net.family === 'IPv4' && !net.internal) {
          urls.push(`http://${net.address}:${boundPort}`);
        }
      }
    }
    return urls;
  }

  return { app, server, io, roomManager, port, getLanUrls };
}

if (require.main === module) {
  const portArgIdx = process.argv.indexOf('--port');
  const cliPort = portArgIdx !== -1 ? Number(process.argv[portArgIdx + 1]) : undefined;
  const instance = createAppServer(cliPort ? { port: cliPort } : {});
  instance.server.listen(instance.port, '0.0.0.0', () => {
    const addr = instance.server.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : instance.port;
    console.log(`\n🎭 KhelManch Live running!`);
    console.log(`   Local:   http://localhost:${actualPort}`);
    for (const url of instance.getLanUrls(actualPort)) {
      console.log(`   Wi-Fi:   ${url}`);
    }
    console.log('');
  });
}

module.exports = {
  createAppServer,
};
