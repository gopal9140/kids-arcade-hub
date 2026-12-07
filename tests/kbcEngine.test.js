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

test('KBC uses 15s timer, bilingual questions, and ₹1,000 -> ₹7 Crore progressive ladder', () => {
  const meta = getGameMeta('kbc');
  assert.equal(meta.defaultSettings.secondsPerQuestion, 15);
  assert.equal(meta.defaultSettings.rounds, 16);
  assert.equal(meta.defaultSettings.language, 'both');

  assert.equal(PRIZE_LADDER_16[0].amount, 1000);
  assert.equal(PRIZE_LADDER_16[1].amount, 5000);
  assert.equal(PRIZE_LADDER_16[2].amount, 10000);
  assert.equal(PRIZE_LADDER_16[3].amount, 20000);
  assert.equal(PRIZE_LADDER_16[15].amount, 70000000);
  assert.equal(formatRupees(70000000), '₹7 Crore');

  for (const q of QUESTIONS) {
    assert.equal(q.options.length, 4, `English options missing on ${q.id}`);
    assert.equal(q.optionsHi.length, 4, `Hindi options missing on ${q.id}`);
    assert.ok(q.questionHi && q.questionHi.length > 3, `Hindi question missing on ${q.id}`);
    assert.ok(q.questionHinglish && q.questionHinglish.length > 3, `Hinglish missing on ${q.id}`);
    assert.ok(q.funFactHi && q.funFactHi.length > 3, `Hindi funFact missing on ${q.id}`);
  }

  const ladder16 = selectQuestions({ count: 16, difficulty: 'progressive' });
  assert.equal(ladder16.length, 16);
  assert.equal(ladder16[0].difficulty, 'easy');
  assert.equal(ladder16[0].prizeAmount, 1000);
  assert.equal(ladder16[6].difficulty, 'medium');
  assert.equal(ladder16[11].difficulty, 'hard');
  assert.equal(ladder16[15].difficulty, 'expert');
  assert.equal(ladder16[15].prizeAmount, 70000000);
});

test('KbcGameEngine holds clock until reading completes, then awards ₹ prize after timer ends', async () => {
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
  assert.equal(engine.phase, 'reading');

  // Answers blocked while host is still reading the question
  const fullQ1 = engine.questions[0];
  const earlyAttempt = engine.submitAnswer('p2', fullQ1.correctIndex);
  assert.equal(earlyAttempt.accepted, false);

  // Host finishes reading -> clock starts
  const clock1Wait = bus.waitFor('kbc:clock_start');
  engine.startClock();
  await clock1Wait;
  assert.equal(engine.phase, 'question');

  const wrongIdx = (fullQ1.correctIndex + 1) % 4;
  engine.submitAnswer('p1', wrongIdx);
  const res1Wait = bus.waitFor('kbc:round_result');
  engine.submitAnswer('p2', fullQ1.correctIndex);
  assert.equal(engine.phase, 'question');

  await new Promise((r) => setTimeout(r, 25));
  engine.submitAnswer('p3', fullQ1.correctIndex);

  const res1 = await res1Wait;
  assert.equal(res1.winner.id, 'p2');
  assert.equal(res1.winner.prizeWon, 1000);
  assert.equal(res1.scoreboard.find((p) => p.id === 'p2').score, 1000);

  // Host signals result speech + 2s pause finished -> Q2 starts
  const q2Wait = bus.waitFor('kbc:question');
  engine.signalResultDone();
  const q2 = await q2Wait;
  assert.equal(q2.prizeAmount, 70000000);
  const clock2Wait = bus.waitFor('kbc:clock_start');
  engine.startClock();
  await clock2Wait;

  const fullQ2 = engine.questions[1];
  const gameOverWait = bus.waitFor('kbc:game_over');
  engine.submitAnswer('p1', fullQ2.correctIndex);

  const gameOverEvt = await gameOverWait;
  assert.equal(engine.phase, 'finished');
  assert.equal(gameOverEvt.winner.id, 'p1');
  assert.equal(gameOverEvt.winner.score, 70000000);
  assert.equal(gameOverEvt.winner.prizeLabel, '₹7 Crore');

  engine.destroy();
});

test('Solo KBC mode has zero AI bots and climbs ladder cleanly', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'solo1', playerName: 'Aarav', gameId: 'kbc' });
  room.gameSettings.rounds = 2;

  const bus = createEventWaiter();
  const engine = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: { getReadyMs: 10, readingFallbackMs: 200, questionMs: 80, roundResultMs: 20 },
  });

  assert.equal(engine.getActivePlayers().length, 1);
  const q1Wait = bus.waitFor('kbc:question');
  engine.start();
  await q1Wait;
  engine.startClock();

  const res1Wait = bus.waitFor('kbc:round_result');
  engine.submitAnswer('solo1', engine.questions[0].correctIndex);
  const res1 = await res1Wait;
  assert.equal(res1.roundSubmissions.length, 1, 'Only solo player should be in submissions');
  assert.equal(res1.scoreboard[0].score, 1000);

  engine.destroy();
});
