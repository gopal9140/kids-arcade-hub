const test = require('node:test');
const assert = require('node:assert/strict');
const { io: Client } = require('socket.io-client');
const { createAppServer } = require('../src/server');
const { QUESTIONS } = require('../src/games/kbc/questions');

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

function waitForEvent(socket, event) {
  return new Promise((resolve) => {
    socket.once(event, resolve);
  });
}

test('Real-time Socket.IO sync reveals winner only after timer ends', async (t) => {
  const { server, io } = createAppServer({
    port: 0,
    timingOverrides: { getReadyMs: 15, questionMs: 180, roundResultMs: 25 },
  });

  let client1 = null;
  let client2 = null;

  t.after(async () => {
    if (client1) client1.close();
    if (client2) client2.close();
    if (server.listening) {
      await new Promise((resolve) => io.close(() => resolve()));
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const gamesResp = await fetch(`${baseUrl}/api/games`);
  assert.equal(gamesResp.status, 200);
  const gamesJson = await gamesResp.json();
  assert.equal(gamesJson.games.length, 3);

  client1 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  client2 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  await Promise.all([waitForEvent(client1, 'connect'), waitForEvent(client2, 'connect')]);

  const createRes = await emitAck(client1, 'room:create', {
    playerName: 'Aarav',
    avatar: '🦁',
    gameId: 'kbc',
    botCount: 1,
    botDifficulty: 'easy',
  });
  assert.equal(createRes.ok, true);
  const code = createRes.room.code;

  await emitAck(client1, 'room:update_settings', {
    settings: { rounds: 1 },
  });

  const joinRes = await emitAck(client2, 'room:join', {
    code,
    playerName: 'Diya',
    avatar: '🐼',
  });
  assert.equal(joinRes.ok, true);

  const q1Promise1 = waitForEvent(client1, 'kbc:question');
  const q1Promise2 = waitForEvent(client2, 'kbc:question');
  const gameOverPromise = waitForEvent(client2, 'kbc:game_over');

  const startRes = await emitAck(client1, 'room:start_game');
  assert.equal(startRes.ok, true);

  const [q1A, q1B] = await Promise.all([q1Promise1, q1Promise2]);
  assert.equal(q1A.id, q1B.id);
  assert.equal(q1A.correctIndex, undefined);

  const fullQ = QUESTIONS.find((q) => q.id === q1A.id);
  assert.ok(fullQ);

  // Diya answers right first; Aarav answers right 30ms later
  const roundResultPromise = waitForEvent(client1, 'kbc:round_result');
  const lockPromise = waitForEvent(client1, 'kbc:player_locked');

  const diyaAns = await emitAck(client2, 'kbc:answer', { optionIndex: fullQ.correctIndex });
  assert.equal(diyaAns.accepted, true);
  assert.equal(diyaAns.lockedOption, fullQ.correctIndex);

  const lockEvt = await lockPromise;
  assert.ok(lockEvt.lockedPlayerIds.includes(client2.id));

  await new Promise((r) => setTimeout(r, 30));
  const aaravAns = await emitAck(client1, 'kbc:answer', { optionIndex: fullQ.correctIndex });
  assert.equal(aaravAns.accepted, true);

  // Round result arrives when timer expires
  const roundResult = await roundResultPromise;
  assert.equal(roundResult.winner.name, 'Diya');
  assert.equal(roundResult.correctIndex, fullQ.correctIndex);
  assert.equal(roundResult.roundSubmissions.length, 3);

  const gameOver = await gameOverPromise;
  assert.equal(gameOver.winner.name, 'Diya');
  assert.equal(gameOver.winner.score, 1);
});
