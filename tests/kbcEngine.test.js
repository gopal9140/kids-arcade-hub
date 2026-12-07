const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager } = require('../src/rooms/roomManager');
const { KbcGameEngine } = require('../src/games/kbc/engine');
const { QUESTIONS, selectQuestions } = require('../src/games/kbc/questions');
const {
  PRIZE_LADDER_16,
  SAFE_MILESTONES,
  getSafeMilestonePrize,
  formatRupees,
} = require('../src/games/kbc/ladder');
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
  assert.equal(PRIZE_LADDER_16[4].amount, 40000);
  assert.equal(PRIZE_LADDER_16[5].amount, 100000);
  assert.equal(PRIZE_LADDER_16[11].amount, 5000000);
  assert.equal(PRIZE_LADDER_16[12].amount, 10000000);
  assert.equal(PRIZE_LADDER_16[15].amount, 70000000);
  assert.deepEqual(SAFE_MILESTONES, [40000, 100000, 5000000, 10000000, 70000000]);
  assert.equal(getSafeMilestonePrize(20000), 0);
  assert.equal(getSafeMilestonePrize(40000), 40000);
  assert.equal(getSafeMilestonePrize(80000), 40000);
  assert.equal(getSafeMilestonePrize(1600000), 100000);
  assert.equal(getSafeMilestonePrize(5000000), 5000000);
  assert.equal(getSafeMilestonePrize(20000000), 10000000);
  assert.equal(formatRupees(100000), '₹1 Lakh');
  assert.equal(formatRupees(5000000), '₹50 Lakh');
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

test('KbcGameEngine multiplayer blocks claimed options, keeps players active, and crowns highest-prize winner', async () => {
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
  const wrongIdx2 = (fullQ1.correctIndex + 2) % 4;

  const lock1Wait = bus.waitFor('kbc:player_locked');
  assert.equal(engine.submitAnswer('p1', wrongIdx).accepted, true); // P1 claims wrongIdx first -> NOT eliminated
  const lock1 = await lock1Wait;
  assert.equal(lock1.claimedOptions[wrongIdx].name, 'Aarav');

  // Another player cannot pick the option already blocked by P1
  const blockedWrong = engine.submitAnswer('p2', wrongIdx);
  assert.equal(blockedWrong.accepted, false);
  assert.match(blockedWrong.reason, /Aarav/);

  const res1Wait = bus.waitFor('kbc:round_result');
  assert.equal(engine.submitAnswer('p2', fullQ1.correctIndex).accepted, true);

  // Third player cannot pick option already blocked by P2, must pick another unclaimed option
  await new Promise((r) => setTimeout(r, 25));
  const blockedCorrect = engine.submitAnswer('p3', fullQ1.correctIndex);
  assert.equal(blockedCorrect.accepted, false);
  assert.match(blockedCorrect.reason, /Diya/);
  assert.equal(engine.submitAnswer('p3', wrongIdx2).accepted, true);

  // Multiplayer waits for timer end before revealing result & winner
  const res1 = await res1Wait;
  assert.equal(res1.winner.id, 'p2');
  assert.equal(res1.winner.prizeWon, 1000);
  assert.deepEqual(res1.eliminatedPlayerIds, []);

  const q2Wait = bus.waitFor('kbc:question');
  engine.signalResultDone();
  const q2 = await q2Wait;
  assert.equal(q2.prizeAmount, 70000000);

  const clock2Wait = bus.waitFor('kbc:clock_start');
  engine.startClock();
  await clock2Wait;

  // Wrong-answer player p1 is still active on Q2 in multiplayer and can keep playing
  const fullQ2 = engine.questions[1];
  const p1WrongQ2 = (fullQ2.correctIndex + 1) % 4;
  assert.equal(engine.submitAnswer('p1', p1WrongQ2).accepted, true);

  // P2 answers Q2 right and wins after timer ends; highest cumulative ₹ wins
  const gameOverWait = bus.waitFor('kbc:game_over');
  assert.equal(engine.submitAnswer('p2', fullQ2.correctIndex).accepted, true);

  const gameOverEvt = await gameOverWait;
  assert.equal(engine.phase, 'finished');
  assert.equal(gameOverEvt.winner.id, 'p2');
  assert.equal(gameOverEvt.winner.score, 70000000);
  assert.equal(gameOverEvt.winner.prizeLabel, '₹7 Crore');

  engine.destroy();
});

test('Solo KBC drops to ₹0 if lost before ₹40K, and locks Safe Padav ₹40K / ₹1 Lakh once crossed', async () => {
  // Case A: Win ₹1,000 then lose before ₹40,000 -> receives ₹0
  const rmA = new RoomManager();
  const { room: roomA } = rmA.createRoom({ socketId: 'soloA', playerName: 'Aarav', gameId: 'kbc' });
  roomA.gameSettings.rounds = 16;

  const busA = createEventWaiter();
  const engA = new KbcGameEngine({
    room: roomA,
    emit: busA.emit,
    timingOverrides: {
      getReadyMs: 5,
      readingFallbackMs: 200,
      questionMs: 5000,
      soloLockDelayMs: 15,
      roundResultMs: 15,
    },
  });

  let qWait = busA.waitFor('kbc:question');
  engA.start();
  await qWait;
  engA.startClock();
  let rWait = busA.waitFor('kbc:round_result');
  const lockStart = Date.now();
  const ansA1 = engA.submitAnswer('soloA', engA.questions[0].correctIndex);
  assert.equal(ansA1.soloImmediate, true);
  const res1 = await rWait;
  assert.ok(Date.now() - lockStart < 1000, 'Solo mode should stop timer and reveal immediately');
  assert.equal(res1.endedReason, 'solo_locked');
  assert.equal(res1.scoreboard[0].score, 1000);

  qWait = busA.waitFor('kbc:question');
  engA.signalResultDone();
  await qWait;
  engA.startClock();
  const overA = busA.waitFor('kbc:game_over');
  engA.submitAnswer('soloA', (engA.questions[1].correctIndex + 1) % 4);
  const endA = await overA;
  assert.equal(endA.endedByElimination, true);
  assert.equal(endA.winner.score, 0, 'Losing before ₹40,000 yields ₹0');
  engA.destroy();

  // Case B: Cross ₹40,000 (Q5) and ₹1 Lakh (Q6), reach ₹2 Lakh (Q7), then lose on Q8 -> keeps ₹1 Lakh
  const rmB = new RoomManager();
  const { room: roomB } = rmB.createRoom({ socketId: 'soloB', playerName: 'Diya', gameId: 'kbc' });
  roomB.gameSettings.rounds = 16;

  const busB = createEventWaiter();
  const engB = new KbcGameEngine({
    room: roomB,
    emit: busB.emit,
    timingOverrides: {
      getReadyMs: 5,
      readingFallbackMs: 200,
      questionMs: 5000,
      soloLockDelayMs: 15,
      roundResultMs: 15,
    },
  });

  const qFirst = busB.waitFor('kbc:question');
  engB.start();
  await qFirst;

  for (let i = 0; i < 7; i++) {
    engB.startClock();
    const rw = busB.waitFor('kbc:round_result');
    engB.submitAnswer('soloB', engB.questions[i].correctIndex);
    await rw;
    const nq = busB.waitFor('kbc:question');
    engB.signalResultDone();
    await nq;
  }

  // Now at Q8 (already won ₹2 Lakh, highest Safe Padav crossed is ₹1 Lakh) -> lose on Q8
  engB.startClock();
  const overB = busB.waitFor('kbc:game_over');
  engB.submitAnswer('soloB', (engB.questions[7].correctIndex + 1) % 4);
  const endB = await overB;
  assert.equal(endB.winner.score, 100000, 'Crossing ₹1 Lakh guarantees ₹1 Lakh on later loss');
  assert.equal(endB.winner.prizeLabel, '₹1 Lakh');
  engB.destroy();
});
