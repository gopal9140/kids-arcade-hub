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

test('Real-time Socket.IO sync across two clients and AI bot in KBC', async (t) => {
  const { server, io } = createAppServer({
    port: 0,
    timingOverrides: { getReadyMs: 15, questionMs: 2500, roundResultMs: 25 },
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

  // Verify HTTP routes work
  const gamesResp = await fetch(`${baseUrl}/api/games`);
  assert.equal(gamesResp.status, 200);
  const gamesJson = await gamesResp.json();
  assert.equal(gamesJson.games.length, 3);

  client1 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  client2 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  await Promise.all([waitForEvent(client1, 'connect'), waitForEvent(client2, 'connect')]);

  // Client 1 creates room with 1 AI bot and 1 round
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
      settings: { rounds: 1, secondsPerQuestion: 5 },
    });

    // Client 2 joins the same room
    const joinRes = await emitAck(client2, 'room:join', {
      code,
      playerName: 'Diya',
      avatar: '🐼',
    });
    assert.equal(joinRes.ok, true);
    assert.equal(
      joinRes.room.slots.filter((s) => s.occupant !== null).length,
      3,
      'Host + 1 AI bot + Friend = 3 slots filled'
    );

    const q1Promise1 = waitForEvent(client1, 'kbc:question');
    const q1Promise2 = waitForEvent(client2, 'kbc:question');
    const gameOverPromise = waitForEvent(client2, 'kbc:game_over');

    const startRes = await emitAck(client1, 'room:start_game');
    assert.equal(startRes.ok, true);

    const [q1A, q1B] = await Promise.all([q1Promise1, q1Promise2]);
    assert.equal(q1A.id, q1B.id, 'Both clients must receive the exact same synced question');
    assert.equal(q1A.correctIndex, undefined, 'correctIndex must not be sent before round ends');

    // Look up actual answer server-side from question bank to simulate Diya clicking right answer
    const fullQ = QUESTIONS.find((q) => q.id === q1A.id);
    assert.ok(fullQ);

    const roundResultPromise = waitForEvent(client1, 'kbc:round_result');
    const ansRes = await emitAck(client2, 'kbc:answer', { optionIndex: fullQ.correctIndex });
    assert.equal(ansRes.accepted, true);
    assert.equal(ansRes.correct, true);

    const roundResult = await roundResultPromise;
    assert.equal(roundResult.winner.name, 'Diya');
    assert.equal(roundResult.correctIndex, fullQ.correctIndex);

    const gameOver = await gameOverPromise;
    assert.equal(gameOver.winner.name, 'Diya');
    assert.equal(gameOver.winner.score, 1);
});
