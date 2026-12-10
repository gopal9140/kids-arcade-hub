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

test('KBC has 2,000 bilingual questions, progressive ₹7 Crore ladder, and avoids repeats', () => {
  const meta = getGameMeta('kbc');
  assert.equal(meta.defaultSettings.secondsPerQuestion, 30);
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

  assert.ok(QUESTIONS.length >= 2000, `Expected >= 2000 questions, got ${QUESTIONS.length}`);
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

  // Across 20 full 16-question matches (320 picks), zero IDs should repeat and Q1 varies across categories
  const seen320 = new Set([...ids1, ...match2.map((q) => q.id)]);
  const q1Categories = new Set([match1[0].category, match2[0].category]);
  for (let m = 0; m < 18; m++) {
    const nextMatch = selectQuestions({ count: 16, difficulty: 'progressive' });
    q1Categories.add(nextMatch[0].category);
    for (const q of nextMatch) {
      assert.equal(seen320.has(q.id), false, `Repeated question id across 20 games: ${q.id}`);
      seen320.add(q.id);
    }
  }
  assert.ok(q1Categories.size >= 4, `Expected varied Q1 categories, got ${q1Categories.size}`);

  assert.equal(QUESTIONS.length, 2000, 'Should load all 2,000 questions from mixed_mcq_5500_questions.json');
  for (const subj of ['Science', 'Geography', 'History', 'Technology', 'Sports']) {
    const subMed = QUESTIONS.filter((q) => q.category === subj && q.difficulty === 'medium');
    assert.ok(subMed.length >= 20, `Expected >= 20 medium questions for ${subj}, got ${subMed.length}`);
  }
  for (const diff of ['easy', 'medium', 'hard']) {
    assert.ok(QUESTIONS.some((q) => q.difficulty === diff), `Missing difficulty ${diff}`);
  }
  for (const q of QUESTIONS.slice(0, 100)) {
    assert.ok(/[\u0900-\u097F]/.test(q.questionHi), `Expected Hindi question_hi on ${q.id}`);
  }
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
    timingOverrides: {
      getReadyMs: 10,
      readingFallbackMs: 400,
      questionMs: 140,
      lockCheckMs: 25,
      roundResultMs: 40,
      jackpotWinMs: 25,
      jackpotLoseMs: 25,
    },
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
        lockCheckMs: 15,
        roundResultMs: 15,
      },
    });

    let qWait = busA.waitFor('kbc:question');
    engA.start();
    await qWait;
    engA.startClock();
    const lockWait = busA.waitFor('kbc:lock_check');
    let rWait = busA.waitFor('kbc:round_result');
    const lockStart = Date.now();
    const ansA1 = engA.submitAnswer('soloA', engA.questions[0].correctIndex);
    assert.equal(ansA1.soloImmediate, true);
    const lockEvt = await lockWait;
    assert.equal(lockEvt.checkMs, 15);
    const res1 = await rWait;
    assert.ok(Date.now() - lockStart < 1000, 'Solo mode should stop timer and reveal after lockCheckMs');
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
        lockCheckMs: 15,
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

test('KBC defaults 8s lock check & 5s lifeline pause/resume and supports Quit with Safe Padav', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'kbc' });
  room.gameSettings.rounds = 8; // Q3 = ₹40,000 Safe Padav

  const bus = createEventWaiter();
  const eng = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: {
      getReadyMs: 5,
      readingFallbackMs: 200,
      questionMs: 5000,
      roundResultMs: 20,
    },
  });
  assert.equal(eng.lockCheckMs, 3000);
  assert.equal(eng.lifelinePauseMs, 5000);
  eng.lockCheckMs = 20; // Speed up unit test after asserting defaults
  eng.lifelinePauseMs = 30;

  const q1Wait = bus.waitFor('kbc:question');
  eng.start();
  await q1Wait;
  eng.startClock();

  const q1 = eng.questions[0];

  // Cannot quit before crossing a Padav (safePrize = 0)
  assert.equal(eng.submitQuit('p1').ok, false);

  // 1. 50:50 pauses timer, removes 2 wrong answers, resumes timer without auto-answering
  const p50 = bus.waitFor('kbc:lifeline_pause');
  const r50 = bus.waitFor('kbc:lifeline_resume');
  const ll50 = eng.submitLifeline('p1', 'fiftyFifty');
  assert.equal(ll50.ok, true);
  assert.equal(ll50.paused, true);
  const pauseEvt = await p50;
  assert.equal(pauseEvt.type, 'fiftyFifty');
  const resEvt = await r50;
  assert.equal(resEvt.result.removedIndices.length, 2);
  assert.equal(resEvt.result.removedIndices.includes(q1.correctIndex), false);
  assert.equal(eng.submissions.has('p1'), false, 'Lifeline must never auto-select answer');
  assert.equal(eng.submitAnswer('p1', resEvt.result.removedIndices[0]).accepted, false);
  assert.equal(eng.submitLifeline('p1', 'fiftyFifty').ok, false);

  // 2. Audience Poll gives highest percentage bar to real answer (0% on 50:50 blanks)
  const rPoll = bus.waitFor('kbc:lifeline_resume');
  const llPoll = eng.submitLifeline('p1', 'audiencePoll');
  assert.equal(llPoll.ok, true);
  const pollEvt = await rPoll;
  const votes = pollEvt.result.votes;
  assert.equal(votes.reduce((a, b) => a + b, 0), 100);
  assert.equal(votes[q1.correctIndex], Math.max(...votes));
  assert.equal(votes[resEvt.result.removedIndices[0]], 0);

  // 3. Phone a Friend pauses and reveals correct answer after hold without auto-locking
  const rPhone = bus.waitFor('kbc:lifeline_resume');
  assert.equal(eng.submitLifeline('p1', 'phoneFriend').ok, true);
  const phoneEvt = await rPhone;
  assert.equal(phoneEvt.result.correctIndex, q1.correctIndex);

  // 4. Expert tells right answer after hold without auto-locking
  const rExp = bus.waitFor('kbc:lifeline_resume');
  assert.equal(eng.submitLifeline('p1', 'expert').ok, true);
  const expEvt = await rExp;
  assert.equal(expEvt.result.correctIndex, q1.correctIndex);
  assert.equal(eng.submissions.has('p1'), false);

  // Play Q1, Q2, Q3 right to cross ₹40,000 Safe Padav
  for (let i = 0; i < 3; i++) {
    if (i > 0) eng.startClock();
    const resWait = bus.waitFor('kbc:round_result');
    assert.equal(eng.submitAnswer('p1', eng.questions[i].correctIndex).accepted, true);
    await resWait;
    if (i < 2) {
      const nextQ = bus.waitFor('kbc:question');
      eng.signalResultDone();
      await nextQ;
    }
  }

  // After Q3 (₹40,000 Safe Padav crossed), player can quit cleanly with ₹40,000!
  const gameOverWait = bus.waitFor('kbc:game_over');
  const quitRes = eng.submitQuit('p1');
  assert.equal(quitRes.ok, true);
  assert.equal(quitRes.safePrize, 40000);
  const overEvt = await gameOverWait;
  assert.equal(overEvt.endedByQuit, true);
  assert.equal(overEvt.winner.score, 40000);
  assert.equal(overEvt.winner.prizeLabel, '₹40,000');

  eng.destroy();
});

test('KbcGameEngine solo timeout ends the game cleanly when no answer is given', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'SoloTimeout', gameId: 'kbc' });
  room.gameSettings.rounds = 4;

  const bus = createEventWaiter();
  const eng = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: {
      getReadyMs: 10,
      readingFallbackMs: 250,
      questionMs: 40,
      lockCheckMs: 20,
      roundResultMs: 25,
      jackpotWinMs: 25,
      jackpotLoseMs: 25,
    },
  });

  const q1Wait = bus.waitFor('kbc:question');
  eng.start();
  await q1Wait;

  const roundResWait = bus.waitFor('kbc:round_result');
  const gameOverWait = bus.waitFor('kbc:game_over');
  eng.startClock();

  const resEvt = await roundResWait;
  assert.deepEqual(resEvt.eliminatedPlayerIds, ['p1']);
  assert.equal(resEvt.matchEndingOnLoss, true);

  const overEvt = await gameOverWait;
  assert.equal(overEvt.endedByElimination, true);
  assert.equal(overEvt.winner.score, 0);

  eng.destroy();
});

test('KbcGameEngine ₹7 Crore finale skips lock_check, handles win (5s reveal) and loss cleanly', async () => {
  // 1. ₹7 Crore Correct Answer Finale
  {
    const rm = new RoomManager();
    const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Crorepati', gameId: 'kbc' });
    room.gameSettings.rounds = 1; // Starts directly at ₹7 Crore

    const bus = createEventWaiter();
    const eng = new KbcGameEngine({
      room,
      emit: bus.emit,
      timingOverrides: {
        getReadyMs: 10,
        readingFallbackMs: 250,
        questionMs: 200,
        lockCheckMs: 20,
        roundResultMs: 30,
        jackpotWinMs: 200,
        jackpotLoseMs: 200,
      },
    });

    const qWait = bus.waitFor('kbc:question');
    eng.start();
    await qWait;
    eng.startClock();

    const finaleWait = bus.waitFor('kbc:jackpot_finale');
    assert.equal(eng.submitAnswer('p1', eng.questions[0].correctIndex).accepted, true);
    const finaleEvt = await finaleWait;
    assert.equal(finaleEvt.isWinner, true);
    assert.equal(finaleEvt.revealBeforeEndMs, 5000);
    assert.equal(bus.events.some((e) => e.name === 'kbc:lock_check'), false);

    const resWait = bus.waitFor('kbc:round_result');
    const overWait = bus.waitFor('kbc:game_over');
    eng.signalJackpotDone(1);

    const resEvt = await resWait;
    assert.equal(resEvt.afterJackpotFinale, true);
    const overEvt = await overWait;
    assert.equal(overEvt.winner.score, 70000000);

    eng.destroy();
  }

  // 2. ₹7 Crore Wrong Answer Finale
  {
    const rm = new RoomManager();
    const { room } = rm.createRoom({ socketId: 'p1', playerName: 'RunnerUp', gameId: 'kbc' });
    room.gameSettings.rounds = 1;

    const bus = createEventWaiter();
    const eng = new KbcGameEngine({
      room,
      emit: bus.emit,
      timingOverrides: {
        getReadyMs: 10,
        readingFallbackMs: 250,
        questionMs: 200,
        lockCheckMs: 20,
        roundResultMs: 30,
        jackpotWinMs: 200,
        jackpotLoseMs: 200,
      },
    });

    const qWait = bus.waitFor('kbc:question');
    eng.start();
    await qWait;
    eng.startClock();

    const wrongIdx = (eng.questions[0].correctIndex + 1) % 4;
    const finaleWait = bus.waitFor('kbc:jackpot_finale');
    assert.equal(eng.submitAnswer('p1', wrongIdx).accepted, true);
    const finaleEvt = await finaleWait;
    assert.equal(finaleEvt.isWinner, false);
    assert.equal(finaleEvt.revealBeforeEndMs, 0);
    assert.equal(bus.events.some((e) => e.name === 'kbc:lock_check'), false);

    const resWait = bus.waitFor('kbc:round_result');
    const overWait = bus.waitFor('kbc:game_over');
    eng.signalJackpotDone(1);

    const resEvt = await resWait;
    assert.equal(resEvt.afterJackpotFinale, true);
    assert.equal(resEvt.matchEndingOnLoss, true);
    const overEvt = await overWait;
    assert.equal(overEvt.endedByElimination, true);
    assert.equal(overEvt.winner.score, 0);

    eng.destroy();
  }
});

test('KbcGameEngine multiplayer isolates lifelines per player and triggers lock_check when all active players lock', async () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 'p1', playerName: 'Aarav', gameId: 'kbc' });
  rm.joinRoom({ code: room.code, socketId: 'p2', playerName: 'Diya' });
  room.gameSettings.rounds = 2;

  const bus = createEventWaiter();
  const eng = new KbcGameEngine({
    room,
    emit: bus.emit,
    timingOverrides: {
      getReadyMs: 10,
      readingFallbackMs: 400,
      questionMs: 15000,
      lockCheckMs: 25,
      roundResultMs: 40,
      jackpotWinMs: 25,
      jackpotLoseMs: 25,
    },
  });

  const q1Wait = bus.waitFor('kbc:question');
  eng.start();
  await q1Wait;
  eng.startClock();

  const q1 = eng.questions[0];

  // Player 1 uses 50:50 -> stays completely independent without pausing room or marking Player 2's lifeline used
  const p1LifeWait = bus.waitFor('kbc:player_lifeline');
  const ll1 = eng.submitLifeline('p1', 'fiftyFifty');
  assert.equal(ll1.ok, true);
  assert.equal(ll1.independent, true);
  assert.equal(ll1.paused, false);
  assert.equal(ll1.removedIndices.length, 2);
  assert.equal(eng.phase, 'question');
  assert.equal(bus.events.some((e) => e.name === 'kbc:lifeline_pause'), false);

  const p1LifeEvt = await p1LifeWait;
  assert.equal(p1LifeEvt.playerId, 'p1');
  assert.equal(p1LifeEvt.result, undefined, 'Broadcast must not leak lifeline hints to teammates');

  const p1Stats = eng.playerStats.get('p1');
  const p2Stats = eng.playerStats.get('p2');
  assert.equal(p1Stats.lifelines.fiftyFifty, true);
  assert.equal(p2Stats.lifelines.fiftyFifty, false, 'Player 2 lifeline must remain unused');
  assert.deepEqual(p2Stats.hiddenOptions, [], 'Player 1 50:50 must not hide options for Player 2');

  // Player 2 can independently use 50:50 and Phone a Friend right away
  const ll2 = eng.submitLifeline('p2', 'fiftyFifty');
  assert.equal(ll2.ok, true);
  assert.equal(ll2.independent, true);
  assert.equal(eng.submitLifeline('p2', 'phoneFriend').ok, true);

  // When both players lock before the 15s timer expires, round enters lock_check immediately
  const lockCheckWait = bus.waitFor('kbc:lock_check');
  const resWait = bus.waitFor('kbc:round_result');
  const tStart = Date.now();
  assert.equal(eng.submitAnswer('p1', (q1.correctIndex + 1) % 4).accepted, true);
  assert.equal(eng.submitAnswer('p2', q1.correctIndex).accepted, true);

  const lc = await lockCheckWait;
  assert.equal(lc.reason, 'all_locked');
  const res1 = await resWait;
  assert.ok(Date.now() - tStart < 1000, 'Should not stall 15s once all players have locked');
  assert.equal(res1.winner.id, 'p2');

  eng.destroy();
});
