const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager } = require('../src/rooms/roomManager');
const { KbcGameEngine } = require('../src/games/kbc/engine');
const { QUESTIONS, selectQuestions } = require('../src/games/kbc/questions');
const { PRIZE_LADDER_16, formatRupees } = require('../src/games/kbc/ladder');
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

test('KBC has 5,000+ unique bilingual questions, progressive ₹7 Crore ladder, and avoids repeats', () => {
  const meta = getGameMeta('kbc');
  assert.equal(meta.defaultSettings.secondsPerQuestion, 15);
  assert.equal(meta.defaultSettings.rounds, 16);
  assert.equal(meta.defaultSettings.language, 'both');

  assert.equal(PRIZE_LADDER_16[0].amount, 1000);
  assert.equal(PRIZE_LADDER_16[15].amount, 70000000);
  assert.equal(formatRupees(70000000), '₹7 Crore');

  assert.ok(QUESTIONS.length >= 5000, `Expected >= 5000 questions, got ${QUESTIONS.length}`);
  const idSet = new Set();
  for (const q of QUESTIONS) {
    assert.equal(idSet.has(q.id), false, `Duplicate question id: ${q.id}`);
    idSet.add(q.id);
    assert.equal(q.options.length, 4, `English options missing on ${q.id}`);
    assert.equal(q.optionsHi.length, 4, `Hindi options missing on ${q.id}`);
    assert.ok(q.questionHi && q.questionHi.length > 2, `Hindi question missing on ${q.id}`);
    assert.ok(q.questionHinglish && q.questionHinglish.length > 2, `Hinglish missing on ${q.id}`);
  }

  // Consecutive matches should not repeat questions
  const match1 = selectQuestions({ count: 16, difficulty: 'progressive' });
  const match2 = selectQuestions({ count: 16, difficulty: 'progressive' });
  assert.equal(match1.length, 16);
  assert.equal(match1[0].prizeAmount, 1000);
  assert.equal(match1[15].prizeAmount, 70000000);

  const ids1 = new Set(match1.map((q) => q.id));
  const overlap = match2.filter((q) => ids1.has(q.id));
  assert.equal(overlap.length, 0, 'Consecutive matches should not repeat questions');
});

test('KbcGameEngine eliminates wrong-answer players while survivors continue to ₹7 Crore', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'kbc' });
  rm.joinRoom({ code: room.code, socketId: 'p2', playerName: 'Diya' });
  rm.joinRoom({ code: room.code, socketId: 'p3', playerName: 'Kabir' });
  room.gameSettings.rounds = 2;

  const bus = createEventWaiter();
  const engine = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: { getReadyMs: 10, readingFallbackMs: 400, questionMs: 140, roundResultMs: 40 },
  });

  const q1Wait = bus.waitFor('kbc:question');
  engine.start();
  const q1 = await q1Wait;
  assert.equal(q1.clockRunning, false);

  const fullQ1 = engine.questions[0];
  assert.equal(engine.submitAnswer('p2', fullQ1.correctIndex).accepted, false);

  const clock1Wait = bus.waitFor('kbc:clock_start');
  engine.startClock();
  await clock1Wait;

  const wrongIdx = (fullQ1.correctIndex + 1) % 4;
  engine.submitAnswer('p1', wrongIdx); // P1 wrong -> will be eliminated
  const res1Wait = bus.waitFor('kbc:round_result');
  engine.submitAnswer('p2', fullQ1.correctIndex);

  await new Promise((r) => setTimeout(r, 25));
  engine.submitAnswer('p3', fullQ1.correctIndex);

  const res1 = await res1Wait;
  assert.equal(res1.winner.id, 'p2');
  assert.equal(res1.winner.prizeWon, 1000);
  assert.deepEqual(res1.eliminatedPlayerIds, ['p1']);

  const q2Wait = bus.waitFor('kbc:question');
  engine.signalResultDone();
  const q2 = await q2Wait;
  assert.equal(q2.prizeAmount, 70000000);

  const clock2Wait = bus.waitFor('kbc:clock_start');
  engine.startClock();
  await clock2Wait;

  // Eliminated player p1 cannot submit on Q2
  const fullQ2 = engine.questions[1];
  assert.equal(engine.submitAnswer('p1', fullQ2.correctIndex).accepted, false);

  // Survivor p2 answers Q2 right and wins ₹7 Crore
  const gameOverWait = bus.waitFor('kbc:game_over');
  engine.submitAnswer('p2', fullQ2.correctIndex);

  const gameOverEvt = await gameOverWait;
  assert.equal(engine.phase, 'finished');
  assert.equal(gameOverEvt.winner.id, 'p2');
  assert.equal(gameOverEvt.winner.score, 70000000);
  assert.equal(gameOverEvt.winner.prizeLabel, '₹7 Crore');

  engine.destroy();
});

test('Solo KBC ends immediately on wrong answer and awards already-won prize', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'solo1', playerName: 'Aarav', gameId: 'kbc' });
  room.gameSettings.rounds = 3;

  const bus = createEventWaiter();
  const engine = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: { getReadyMs: 10, readingFallbackMs: 200, questionMs: 80, roundResultMs: 20 },
  });

  // Q1 right -> wins ₹1,000
  const q1Wait = bus.waitFor('kbc:question');
  engine.start();
  await q1Wait;
  engine.startClock();
  const res1Wait = bus.waitFor('kbc:round_result');
  engine.submitAnswer('solo1', engine.questions[0].correctIndex);
  const res1 = await res1Wait;
  assert.equal(res1.scoreboard[0].score, 1000);
  assert.equal(res1.matchEndingOnLoss, false);

  // Q2 wrong -> eliminated, keeps ₹1,000 won prize, and ends game
  const q2Wait = bus.waitFor('kbc:question');
  engine.signalResultDone();
  await q2Wait;
  engine.startClock();
  const res2Wait = bus.waitFor('kbc:round_result');
  const gameOverWait = bus.waitFor('kbc:game_over');
  const wrongQ2 = (engine.questions[1].correctIndex + 1) % 4;
  engine.submitAnswer('solo1', wrongQ2);

  const res2 = await res2Wait;
  assert.equal(res2.matchEndingOnLoss, true);
  assert.deepEqual(res2.eliminatedPlayerIds, ['solo1']);

  const gameOver = await gameOverWait;
  assert.equal(gameOver.endedByElimination, true);
  assert.equal(gameOver.winner.score, 1000);
  assert.equal(gameOver.winner.prizeLabel, '₹1,000');

  engine.destroy();
});
