const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager } = require('../src/rooms/roomManager');
const { KbcGameEngine } = require('../src/games/kbc/engine');
const { QUESTIONS } = require('../src/games/kbc/questions');
const { getGameMeta } = require('../src/games/registry');

function createEventWaiter() {
  const listeners = new Map();
  const events = [];
  function emit(name, data) {
    events.push({ name, data });
    const queue = listeners.get(name);
    if (queue && queue.length > 0) {
      const resolve = queue.shift();
      resolve(data);
    }
  }
  function waitFor(name) {
    return new Promise((resolve) => {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(resolve);
    });
  }
  return { emit, waitFor, events };
}

test('KBC defaults to 40 seconds per question and all questions have 4 options', () => {
  const meta = getGameMeta('kbc');
  assert.equal(meta.defaultSettings.secondsPerQuestion, 40);
  assert.ok(QUESTIONS.length >= 40);
  for (const q of QUESTIONS) {
    assert.equal(Array.isArray(q.options), true);
    assert.equal(q.options.length, 4, `Question ${q.id} must have 4 options`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3, `Invalid correctIndex on ${q.id}`);
    assert.ok(q.funFact && q.funFact.length > 5, `Missing funFact on ${q.id}`);
  }
});

test('KbcGameEngine waits until timer ends before revealing and awards point to fastest right answer', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'kbc' });
  rm.joinRoom({ code: room.code, socketId: 'p2', playerName: 'Diya' });
  rm.joinRoom({ code: room.code, socketId: 'p3', playerName: 'Kabir' });
  room.gameSettings.rounds = 2;

  const bus = createEventWaiter();
  const engine = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: { getReadyMs: 10, questionMs: 140, roundResultMs: 40 },
  });

  const q1Wait = bus.waitFor('kbc:question');
  engine.start();
  const q1 = await q1Wait;
  assert.equal(engine.phase, 'question');

  const fullQ1 = engine.questions[0];
  const wrongIdx = (fullQ1.correctIndex + 1) % 4;

  // P1 answers wrong first; P2 answers right; P3 answers right AFTER P2
  const r1 = engine.submitAnswer('p1', wrongIdx);
  assert.equal(r1.accepted, true);
  assert.equal(engine.phase, 'question', 'Round must stay open until timer ends');

  // Cannot change locked answer
  const r1Retry = engine.submitAnswer('p1', fullQ1.correctIndex);
  assert.equal(r1Retry.accepted, false);

  const res1Wait = bus.waitFor('kbc:round_result');
  const r2 = engine.submitAnswer('p2', fullQ1.correctIndex);
  assert.equal(r2.accepted, true);
  assert.equal(engine.phase, 'question', 'Round must NOT end early when first right answer arrives');

  await new Promise((r) => setTimeout(r, 25));
  const r3 = engine.submitAnswer('p3', fullQ1.correctIndex);
  assert.equal(r3.accepted, true);
  assert.equal(engine.phase, 'question');

  // Wait for timer to finish naturally
  const res1 = await res1Wait;
  assert.equal(res1.winner.id, 'p2', 'Fastest correct player (p2) must win the point');
  assert.equal(res1.roundSubmissions.length, 3);
  assert.equal(res1.scoreboard.find((p) => p.id === 'p2').score, 1);
  assert.equal(res1.scoreboard.find((p) => p.id === 'p3').score, 0);

  // Q2
  const q2 = await bus.waitFor('kbc:question');
  assert.equal(q2.roundNumber, 2);
  const fullQ2 = engine.questions[1];
  const gameOverWait = bus.waitFor('kbc:game_over');
  engine.submitAnswer('p1', fullQ2.correctIndex);

  const gameOverEvt = await gameOverWait;
  assert.equal(engine.phase, 'finished');
  assert.equal(gameOverEvt.scoreboard.find((p) => p.id === 'p1').score, 1);
  assert.equal(gameOverEvt.scoreboard.find((p) => p.id === 'p2').score, 1);

  engine.destroy();
});
