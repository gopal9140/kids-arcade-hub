const test = require('node:test');
const assert = require('node:assert/strict');
const { io: Client } = require('socket.io-client');
const { RoomManager } = require('../src/rooms/roomManager');
const { ChorSipahiEngine } = require('../src/games/chorSipahi/engine');
const { createAppServer } = require('../src/server');

test('ChorSipahiEngine deals secret chits privately and awards points on catch vs steal', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'chor_sipahi' });
  rm.joinRoom({ code: room.code, socketId: 'p2', playerName: 'Diya' });
  rm.joinRoom({ code: room.code, socketId: 'p3', playerName: 'Kabir' });
  rm.joinRoom({ code: room.code, socketId: 'p4', playerName: 'Meera' });
  room.gameSettings.rounds = 2;

  const privateChits = new Map();
  const events = [];

  const engine = new ChorSipahiEngine({
    room,
    emitToRoom: (name, data) => events.push({ name, data }),
    emitToPlayer: (playerId, name, data) => {
      if (name === 'cs:your_chit') privateChits.set(playerId, data.roleKey);
    },
    timingOverrides: { dealingMs: 15, rajaAutoMs: 400, guessMs: 400, roundResultMs: 25 },
  });

  engine.start();
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(engine.phase, 'raja_reveal');
  assert.equal(privateChits.size, 4);
  assert.deepEqual(Array.from(privateChits.values()).sort(), ['chor', 'mantri', 'raja', 'sipahi']);

  const rajaId = engine.findPlayerByRole('raja');
  const mantriId = engine.findPlayerByRole('mantri');
  const sipahiId = engine.findPlayerByRole('sipahi');
  const chorId = engine.findPlayerByRole('chor');

  // Non-Raja cannot declare
  assert.equal(engine.declareRaja(chorId).accepted, false);
  assert.equal(engine.declareRaja(rajaId).accepted, true);
  assert.equal(engine.phase, 'mantri_guess');

  // Round 1: Mantri catches Chor!
  assert.equal(engine.submitGuess(mantriId, chorId).accepted, true);
  assert.equal(engine.phase, 'round_result');
  const res1 = events.filter((e) => e.name === 'cs:round_result').pop().data;
  assert.equal(res1.caught, true);
  assert.equal(res1.reveals.find((r) => r.id === mantriId).deltaPoints, 800);
  assert.equal(res1.reveals.find((r) => r.id === chorId).deltaPoints, 0);

  // Wait for Round 2
  await new Promise((r) => setTimeout(r, 55));
  assert.equal(engine.phase, 'raja_reveal');
  const raja2 = engine.findPlayerByRole('raja');
  const mantri2 = engine.findPlayerByRole('mantri');
  const sipahi2 = engine.findPlayerByRole('sipahi');
  const chor2 = engine.findPlayerByRole('chor');

  engine.declareRaja(raja2);
  // Round 2: Mantri guesses Sipahi (wrong!) -> Chor steals 800 pts!
  engine.submitGuess(mantri2, sipahi2);
  const res2 = events.filter((e) => e.name === 'cs:round_result').pop().data;
  assert.equal(res2.caught, false);
  assert.equal(res2.reveals.find((r) => r.id === chor2).deltaPoints, 800);
  assert.equal(res2.reveals.find((r) => r.id === mantri2).deltaPoints, 0);

  await new Promise((r) => setTimeout(r, 40));
  assert.equal(engine.phase, 'finished');
  engine.destroy();
});

test('Chor Sipahi plays end-to-end over Socket.IO with 1 human + 3 AI bots', async (t) => {
  const { server, io } = createAppServer({
    port: 0,
    timingOverrides: {
      dealingMs: 15,
      rajaAutoMs: 120,
      guessMs: 180,
      roundResultMs: 25,
      botActionMinMs: 20,
      botActionMaxMs: 45,
    },
  });

  let client1 = null;
  t.after(async () => {
    if (client1) client1.close();
    if (server.listening) await new Promise((resolve) => io.close(() => resolve()));
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  client1 = Client(baseUrl, { transports: ['websocket'], reconnection: false });
  await new Promise((resolve) => client1.once('connect', resolve));

  const createRes = await new Promise((resolve) =>
    client1.emit(
      'room:create',
      {
        playerName: 'Aarav',
        avatar: '🦁',
        gameId: 'chor_sipahi',
        botCount: 3,
        botDifficulty: 'medium',
      },
      resolve
    )
  );
  assert.equal(createRes.ok, true);
  assert.equal(createRes.room.slots.every((s) => s.occupant !== null), true);

  await new Promise((resolve) =>
    client1.emit('room:update_settings', { settings: { rounds: 1 } }, resolve)
  );

  const chitPromise = new Promise((resolve) => client1.once('cs:your_chit', resolve));
  const gameOverPromise = new Promise((resolve) => client1.once('cs:game_over', resolve));

  client1.on('cs:mantri_phase', (data) => {
    assert.equal(data.timeLimitMs, 0);
    if (data.mantriId === createRes.playerId && data.suspectIds.length > 0) {
      client1.emit('cs:guess', { suspectId: data.suspectIds[0] });
    }
  });

  const startRes = await new Promise((resolve) => client1.emit('room:start_game', {}, resolve));
  assert.equal(startRes.ok, true);

  const myChit = await chitPromise;
  assert.ok(['raja', 'mantri', 'sipahi', 'chor'].includes(myChit.roleKey));

  const gameOver = await gameOverPromise;
  assert.equal(gameOver.scoreboard.length, 4);
});
