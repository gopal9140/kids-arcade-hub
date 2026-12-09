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

test('Real-time Socket.IO sync waits for kbc:start_clock after reading and awards ₹7 Crore after timer ends', async (t) => {
  const { server, io } = createAppServer({
    port: 0,
    timingOverrides: {
      getReadyMs: 15,
      readingFallbackMs: 500,
      questionMs: 180,
      lockCheckMs: 25,
      roundResultMs: 25,
      jackpotWinMs: 25,
      jackpotLoseMs: 25,
    },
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
  assert.equal(q1A.clockRunning, false);
  assert.ok(q1A.questionHi && q1A.questionHinglish && q1A.optionsHi.length === 4);
  assert.equal(q1A.correctIndex, undefined);

  // Host signals question reading completed -> clock starts on all clients
  const clockWait1 = waitForEvent(client1, 'kbc:clock_start');
  const clockWait2 = waitForEvent(client2, 'kbc:clock_start');
  client1.emit('kbc:start_clock', { roundNumber: q1A.roundNumber });
  await Promise.all([clockWait1, clockWait2]);

  const fullQ = QUESTIONS.find((q) => q.id === q1A.id);
  assert.ok(fullQ);

  const roundResultPromise = waitForEvent(client1, 'kbc:round_result');
  const diyaAns = await emitAck(client2, 'kbc:answer', { optionIndex: fullQ.correctIndex });
  assert.equal(diyaAns.accepted, true);

  await new Promise((r) => setTimeout(r, 30));
  const blockedAttempt = await emitAck(client1, 'kbc:answer', { optionIndex: fullQ.correctIndex });
  assert.equal(blockedAttempt.accepted, false);
  assert.match(blockedAttempt.reason, /Diya/);

  const client1Alt = await emitAck(client1, 'kbc:answer', { optionIndex: (fullQ.correctIndex + 1) % 4 });
  assert.equal(client1Alt.accepted, true);

  const roundResult = await roundResultPromise;
  assert.equal(roundResult.winner.name, 'Diya');
  assert.equal(roundResult.winner.prizeWon, 70000000);
  assert.equal(roundResult.winner.prizeWonLabel, '₹7 Crore');

  const gameOver = await gameOverPromise;
  assert.equal(gameOver.winner.name, 'Diya');
  assert.equal(gameOver.winner.prizeLabel, '₹7 Crore');
});
