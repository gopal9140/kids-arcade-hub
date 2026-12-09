const fs = require('fs');
const os = require('os');
const path = require('path');
const { getLadderForRounds } = require('./ladder');

const JSON_BANK_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'public',
  'mixed_mcq_5500_questions.json'
);

const OPTION_LETTER_INDEX = { A: 0, B: 1, C: 2, D: 3 };

function loadQuestionsFromJson() {
  const raw = JSON.parse(fs.readFileSync(JSON_BANK_PATH, 'utf8'));
  const items = Array.isArray(raw) ? raw : Array.isArray(raw?.questions) ? raw.questions : [];
  return items.map((q, idx) => {
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o)) : [];
    let correctIndex = OPTION_LETTER_INDEX[String(q.correct_option || '').toUpperCase()];
    if (!Number.isInteger(correctIndex) || options[correctIndex] !== q.correct_answer) {
      const byText = options.indexOf(q.correct_answer);
      correctIndex = byText >= 0 ? byText : 0;
    }
    const questionText = String(q.question || '').trim();
    const questionTextHi = String(q.question_hi || q.questionHi || '').trim();
    const optionsHi = Array.isArray(q.options_hi)
      ? q.options_hi.map((o) => String(o))
      : Array.isArray(q.optionsHi)
      ? q.optionsHi.map((o) => String(o))
      : [...options];
    const answerText = String(q.correct_answer ?? options[correctIndex] ?? '').trim();
    const categoryName = String(q.category || 'General').trim();
    const diffName = String(q.difficulty || 'Easy').trim().toLowerCase();

    const answerHiText = String(
      (optionsHi[correctIndex] ?? answerText) || answerText
    ).trim();

    return {
      id: `mcq_${q.id ?? idx + 1}`,
      factGroupId: String(q.fact_group_id || `mcq_${q.id ?? idx + 1}`),
      educationLevel: String(q.education_level || '').trim(),
      category: categoryName,
      difficulty: diffName === 'medium' || diffName === 'hard' ? diffName : 'easy',
      question: questionText,
      questionHi: questionTextHi || questionText,
      questionHinglish:
        String(q.question_hinglish || q.questionHinglish || '').trim() ||
        questionTextHi ||
        questionText,
      options,
      optionsHi: optionsHi.length === options.length ? optionsHi : [...options],
      correctIndex,
      funFact: `Correct Answer: ${answerText}`,
      funFactHi: `Sahi Jawaab: ${answerHiText}`,
    };
  });
}

const QUESTIONS = loadQuestionsFromJson();
const CATEGORIES_CYCLE = Array.from(new Set(QUESTIONS.map((q) => q.category)));

const CATEGORY_ALIASES = {
  math: ['mathematics', 'mathematics & logic'],
  'mathematics & logic': ['mathematics', 'mathematics & logic'],
  gk: ['india', 'geography', 'history'],
  english: ['literature'],
  animals: ['nature'],
  physics: ['science'],
};

const IS_TEST_ENV =
  Boolean(process.env.NODE_TEST_CONTEXT) ||
  process.env.NODE_ENV === 'test' ||
  process.argv.some((arg) => arg.endsWith('.test.js'));

const RECENT_STORE_PATH = path.join(os.tmpdir(), 'kids-arcade-kbc-recent-questions.json');
const MAX_RECENT_MEMORY = 4500;
const recentQuestionIds = [];

(function loadRecentQuestions() {
  if (IS_TEST_ENV) return;
  try {
    if (fs.existsSync(RECENT_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(RECENT_STORE_PATH, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const id of parsed.slice(-MAX_RECENT_MEMORY)) {
          if (typeof id === 'string') recentQuestionIds.push(id);
        }
      }
    }
  } catch {
    // Ignore cache load failure
  }
})();

function saveRecentQuestions() {
  if (IS_TEST_ENV) return;
  try {
    fs.writeFileSync(RECENT_STORE_PATH, JSON.stringify(recentQuestionIds), 'utf8');
  } catch {
    // Ignore cache persistence errors
  }
}

function rememberQuestionId(id) {
  const existingIdx = recentQuestionIds.indexOf(id);
  if (existingIdx !== -1) recentQuestionIds.splice(existingIdx, 1);
  recentQuestionIds.push(id);
  while (recentQuestionIds.length > MAX_RECENT_MEMORY) {
    recentQuestionIds.shift();
  }
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function matchesCategory(questionCat, filterCat) {
  if (!filterCat || filterCat === 'all') return true;
  const qLower = questionCat.toLowerCase();
  const fLower = String(filterCat).toLowerCase();
  if (qLower === fLower) return true;
  const aliases = CATEGORY_ALIASES[fLower];
  return Boolean(aliases && aliases.includes(qLower));
}

function normalizeTargetDifficulty(rawDiff) {
  const d = String(rawDiff || 'easy').toLowerCase();
  // Map ladder 'expert' tier cleanly to the JSON bank's 'hard' tier
  if (d === 'expert') return 'hard';
  if (d === 'medium' || d === 'hard') return d;
  return 'easy';
}

/**
 * Selects questions from the requested student band, aligned to the KBC prize
 * ladder (Class 6–10 -> Graduation -> Advanced), shuffling category rotation
 * each match and avoiding recently asked questions across games.
 */
function selectQuestions({ category = 'all', difficulty = 'progressive', count = 16 } = {}) {
  const ladder = getLadderForRounds(count);
  const usedInMatch = new Set();
  const recentSet = new Set(recentQuestionIds);
  const categoryCycle = shuffleArray(CATEGORIES_CYCLE);

  const selected = ladder.map((step, idx) => {
    const rawDifficulty =
      difficulty === 'progressive' || difficulty === 'mixed' ? step.difficulty : difficulty;
    const targetDifficulty = normalizeTargetDifficulty(rawDifficulty);
    const preferredCat = category === 'all' ? categoryCycle[idx % categoryCycle.length] : category;

    const findPool = ({ catFilter = null, diffSet = null, skipRecent = true }) =>
      QUESTIONS.filter(
        (q) =>
          !usedInMatch.has(q.factGroupId || q.id) &&
          (!skipRecent || !recentSet.has(q.id)) &&
          (!diffSet || diffSet.has(q.difficulty)) &&
          matchesCategory(q.category, catFilter)
      );

    const exactDiff = new Set([targetDifficulty]);
    // Prefer the requested student level in the rotating topic.
    let pool = findPool({ catFilter: preferredCat, diffSet: exactDiff, skipRecent: true });

    // Keep the selected education band even when another topic must be used.
    if (pool.length === 0) {
      pool = findPool({
        catFilter: category === 'all' ? null : category,
        diffSet: exactDiff,
        skipRecent: true,
      });
    }

    // A topic can have a smaller band pool, so broaden the topic while keeping the level.
    if (pool.length === 0 && category !== 'all') {
      pool = findPool({ catFilter: null, diffSet: exactDiff, skipRecent: true });
    }

    // Reuse a question only from the same education band after unseen questions run out.
    if (pool.length === 0) {
      pool = findPool({
        catFilter: category === 'all' ? null : category,
        diffSet: exactDiff,
        skipRecent: false,
      });
    }
    if (pool.length === 0) {
      pool = findPool({ catFilter: null, diffSet: exactDiff, skipRecent: false });
    }

    if (pool.length === 0) {
      throw new Error(`No ${targetDifficulty} questions available for ${category}.`);
    }

    const chosen = pickRandomItem(pool);
    usedInMatch.add(chosen.factGroupId || chosen.id);
    recentSet.add(chosen.id);
    rememberQuestionId(chosen.id);

    return {
      ...chosen,
      prizeAmount: step.amount,
      prizeLabel: step.label,
      isMilestone: step.milestone,
      ladderLevel: step.level,
    };
  });

  saveRecentQuestions();
  return selected;
}

module.exports = {
  QUESTIONS,
  CATEGORIES_CYCLE,
  selectQuestions,
  recentQuestionIds,
};
