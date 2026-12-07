const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager } = require('../src/rooms/roomManager');
const { KbcGameEngine } = require('../src/games/kbc/engine');
const { QUESTIONS } = require('../src/games/kbc/questions');

test('All KBC questions have 4 options and valid correctIndex', () => {
  assert.ok(QUESTIONS.length >= 40);
  for (const q of QUESTIONS) {
    assert.equal(Array.isArray(q.options), true);
    assert.equal(q.options.length, 4, `Question ${q.id} must have 4 options`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3, `Invalid correctIndex on ${q.id}`);
    assert.ok(q.funFact && q.funFact.length > 5, `Missing funFact on ${q.id}`);
  }
});

test('KbcGameEngine awards point only to first player clicking the right answer and locks wrong guessers', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'kbc' });
  rm.joinRoom({ code: room.code, socketId: 'p2', playerName: 'Diya' });
  room.gameSettings.rounds = 2;

  const events = [];
  const engine = new KbcGameEngine({
    room,
    emit: (name, data) => events.push({ name, data }),
    timingOverrides: { getReadyMs: 10, questionMs: 300, roundResultMs: 20 },
  });

  engine.start();

  // Wait for first question to become active
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(engine.phase, 'question');

  const currentQ = engine.questions[0];
  const wrongIdx = (currentQ.correctIndex + 1) % 4;

  // Player 1 guesses wrong -> gets locked out, round continues
  const r1 = engine.submitAnswer('p1', wrongIdx);
  assert.equal(r1.accepted, true);
  assert.equal(r1.correct, false);
  assert.equal(engine.phase, 'question');

  // Player 1 cannot guess again on same question
  const r1Retry = engine.submitAnswer('p1', currentQ.correctIndex);
  assert.equal(r1Retry.accepted, false);

  // Player 2 clicks right answer -> wins +1 point immediately and locks round
  const r2 = engine.submitAnswer('p2', currentQ.correctIndex);
  assert.equal(r2.accepted, true);
  assert.equal(r2.correct, true);
  assert.equal(engine.phase, 'round_result');

  // Wait for round 2 and game finish
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(engine.phase, 'question');
  const q2 = engine.questions[1];
  engine.submitAnswer('p1', q2.correctIndex);

  await new Promise((r) => setTimeout(r, 40));
  assert.equal(engine.phase, 'finished');
  const gameOverEvt = events.find((e) => e.name === 'kbc:game_over');
  assert.ok(gameOverEvt);
  assert.equal(gameOverEvt.data.scoreboard.find((p) => p.id === 'p1').score, 1);
  assert.equal(gameOverEvt.data.scoreboard.find((p) => p.id === 'p2').score, 1);

  engine.destroy();
});
