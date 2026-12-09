const test = require('node:test');
const assert = require('node:assert/strict');
const { io: Client } = require('socket.io-client');
const { RoomManager } = require('../src/rooms/roomManager');
const { TikTakEngine } = require('../src/games/tiktak/engine');
const { createAppServer } = require('../src/server');

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

function waitForEvent(socket, event, predicate = () => true) {
  return new Promise((resolve) => {
    const handler = (data) => {
      if (predicate(data)) {
        socket.off(event, handler);
        resolve(data);
      }
    };
    socket.on(event, handler);
  });
}

test('TikTakEngine keeps all placed marks, ties on full board, and starts Round 2 empty so winner scores', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'tiktak' });
  rm.joinRoom({ code: room.code, socketId: 'p2', playerName: 'Diya' });
  room.gameSettings = { rounds: 2, turnSeconds: 0 };

  let lastState = null;
  let gameOver = null;
  const engine = new TikTakEngine({
    room,
    emit: (ev, data) => {
      if (ev === 'tt:state') lastState = data;
      if (ev === 'tt:game_over') gameOver = data;
    },
    timingOverrides: { roundResultMs: 25 },
  });

  engine.start();
  assert.equal(lastState.roundNumber, 1);
  assert.equal(lastState.phase, 'playing');
  assert.equal(lastState.currentTurnSymbol, 'X');

  // Out-of-turn move must be rejected
  assert.equal(engine.submitMove('p2', 0).accepted, false);

  // Full-board tie in Round 1: X:0, O:4, X:2, O:1, X:7, O:6, X:3, O:5, X:8
  const tieMoves = [
    ['p1', 0],
    ['p2', 4],
    ['p1', 2],
    ['p2', 1],
    ['p1', 7],
    ['p2', 6],
    ['p1', 3],
    ['p2', 5],
    ['p1', 8],
  ];
  for (const [pid, cell] of tieMoves) {
    assert.equal(engine.submitMove(pid, cell).accepted, true);
  }

  // All 9 cells remain filled and visible, no fading, Round 1 marked Tie
  assert.equal(lastState.board.every((c) => c !== null), true);
  assert.equal(lastState.phase, 'round_result');
  assert.equal(lastState.roundDraw, true);
  assert.equal(lastState.players[0].score, 0);
  assert.equal(lastState.players[1].score, 0);

  // Wait for Round 2 to start with an empty board and O (Diya) starting first
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(lastState.roundNumber, 2);
  assert.equal(lastState.phase, 'playing');
  assert.equal(lastState.board.every((c) => c === null), true);
  assert.equal(lastState.currentTurnSymbol, 'O');

  // Diya (O) wins diagonal [0, 4, 8] -> gets 1 point
  assert.equal(engine.submitMove('p2', 0).accepted, true);
  assert.equal(engine.submitMove('p1', 1).accepted, true);
  assert.equal(engine.submitMove('p2', 4).accepted, true);
  assert.equal(engine.submitMove('p1', 2).accepted, true);
  const winRes = engine.submitMove('p2', 8);
  assert.equal(winRes.accepted, true);
  assert.equal(winRes.winnerId, 'p2');
  assert.deepEqual(lastState.winningLine, [0, 4, 8]);

  await new Promise((r) => setTimeout(r, 45));
  assert.ok(gameOver);
  assert.equal(gameOver.winner.id, 'p2');
  assert.equal(gameOver.winner.score, 1);
  engine.destroy();
});

test('TikTakEngine supports Same-Device host override for Player 2', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'host', playerName: 'Aarav', gameId: 'tiktak' });
  rm.addLocalPlayer({ socketId: 'host', name: 'Player 2', avatar: '🐼' });
  room.gameSettings = { rounds: 1, turnSeconds: 0 };

  let gameOver = null;
  const engine = new TikTakEngine({
    room,
    emit: (ev, data) => {
      if (ev === 'tt:game_over') gameOver = data;
    },
    timingOverrides: { roundResultMs: 15 },
  });

  engine.start();
  // X wins [0, 1, 2] using single host socket controlling both local seats
  for (const cell of [0, 3, 1, 4, 2]) {
    const res = engine.submitMove('host', cell, { isHostOverrideForLocal: true });
    assert.equal(res.accepted, true);
  }

  await new Promise((r) => setTimeout(r, 40));
  assert.ok(gameOver);
  assert.equal(gameOver.winner.name, 'Aarav');
  assert.equal(gameOver.winner.score, 1);
  engine.destroy();
});

test('Tik Tak Toe syncs two remote Socket.IO clients end-to-end', async (t) => {
  const { server, io } = createAppServer({
    port: 0,
    timingOverrides: { roundResultMs: 20 },
  });

  let c1 = null;
  let c2 = null;
  t.after(async () => {
    if (c1) c1.close();
    if (c2) c2.close();
    if (server.listening) await new Promise((resolve) => io.close(() => resolve()));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  c1 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  c2 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  await Promise.all([waitForEvent(c1, 'connect'), waitForEvent(c2, 'connect')]);

  const created = await emitAck(c1, 'room:create', {
    playerName: 'Aarav',
    avatar: '🦁',
    gameId: 'tiktak',
  });
  assert.equal(created.ok, true);
  await emitAck(c1, 'room:update_settings', {
    settings: { rounds: 1 },
  });

  const joined = await emitAck(c2, 'room:join', {
    code: created.room.code,
    playerName: 'Diya',
    avatar: '🐼',
  });
  assert.equal(joined.ok, true);

  // Host (c1) reserves O; Diya (c2) cannot steal O and reserves X
  assert.equal((await emitAck(c1, 'room:choose_symbol', { symbol: 'O' })).ok, true);
  assert.equal((await emitAck(c2, 'room:choose_symbol', { symbol: 'O' })).ok, false);
  assert.equal((await emitAck(c2, 'room:choose_symbol', { symbol: 'X' })).ok, true);

  const gameOverWait = waitForEvent(c2, 'tt:game_over');
  const startWait = waitForEvent(c1, 'tt:state');
  const started = await emitAck(c1, 'room:start_game');
  assert.equal(started.ok, true);
  const initial = await startWait;
  assert.equal(initial.turnLimitMs, 0);
  assert.equal(initial.currentTurnSymbol, 'X');
  assert.equal(initial.currentTurnPlayerId, joined.playerId);

  // Voice indicator state should relay cleanly inside Tik Tak Toe rooms
  const voiceWait = waitForEvent(c2, 'cs:voice_state');
  c1.emit('cs:voice_state', { micOn: true, speaking: true });
  const voiceUpdate = await voiceWait;
  assert.equal(voiceUpdate.playerId, created.playerId);
  assert.equal(voiceUpdate.micOn, true);
  assert.equal(voiceUpdate.speaking, true);

  // Diya (X, c2) goes first and wins top row [0, 1, 2]; Aarav (O, c1) sees X moves live
  const oSawX0 = waitForEvent(c1, 'tt:state', (s) => s.board[0] === 'X');
  assert.equal((await emitAck(c2, 'tt:move', { cellIndex: 0 })).accepted, true);
  await oSawX0;

  assert.equal((await emitAck(c1, 'tt:move', { cellIndex: 3 })).accepted, true);
  assert.equal((await emitAck(c2, 'tt:move', { cellIndex: 1 })).accepted, true);
  assert.equal((await emitAck(c1, 'tt:move', { cellIndex: 4 })).accepted, true);
  const winAck = await emitAck(c2, 'tt:move', { cellIndex: 2 });
  assert.equal(winAck.accepted, true);

  const over = await gameOverWait;
  assert.equal(over.winner.name, 'Diya');
  assert.equal(over.winner.symbol, 'X');
  assert.equal(over.winner.score, 1);
});
