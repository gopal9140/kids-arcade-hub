/**
 * Deterministic bilingual Math & Logic generator producing 5,000+ unique,
 * non-overlapping questions across Easy, Medium, Hard, and Expert KBC tiers.
 */
function buildNumericOptions(correctVal, deltas, seed, suffixEn = '', suffixHi = '') {
  const uniqueWrong = [];
  const seen = new Set([correctVal]);
  for (const d of deltas) {
    const candidate = correctVal + d;
    if (candidate >= 0 && !seen.has(candidate)) {
      seen.add(candidate);
      uniqueWrong.push(candidate);
      if (uniqueWrong.length === 3) break;
    }
  }
  let step = 1;
  while (uniqueWrong.length < 3) {
    const candidate = correctVal + step;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      uniqueWrong.push(candidate);
    }
    step++;
  }

  const pos = Math.abs(seed) % 4;
  const raw = [...uniqueWrong];
  raw.splice(pos, 0, correctVal);

  return {
    options: raw.map((n) => `${n}${suffixEn}`),
    optionsHi: raw.map((n) => `${n}${suffixHi}`),
    correctIndex: pos,
  };
}

function buildMathQuestions() {
  const list = [];
  let seq = 1;

  // 1. EASY: 2-digit additions (45 * 35 = 1,575 unique questions)
  for (let a = 12; a <= 56; a++) {
    for (let b = 11; b <= 45; b++) {
      const ans = a + b;
      const opt = buildNumericOptions(ans, [-10, -2, 2, 10, 4, -4], a + b);
      list.push({
        id: `m_add_${seq++}`,
        category: 'math',
        difficulty: 'easy',
        question: `What is ${a} + ${b}?`,
        questionHi: `${a} + ${b} का योग कितना होता है?`,
        questionHinglish: `${a} plus ${b} kitna hota hai?`,
        ...opt,
        funFact: `${a} + ${b} equals ${ans}.`,
        funFactHi: `${a} और ${b} को जोड़ने पर ${ans} प्राप्त होता है।`,
      });
    }
  }

  // 2. MEDIUM: Multiplication (a * b: 28 * 30 = 840) + Rectangle Perimeter/Area (~600) = 1,440
  for (let a = 11; a <= 38; a++) {
    for (let b = 6; b <= 35; b++) {
      const ans = a * b;
      const opt = buildNumericOptions(ans, [-a, a, -b, b, 10, -10], a * 3 + b);
      list.push({
        id: `m_mul_${seq++}`,
        category: 'math',
        difficulty: 'medium',
        question: `What is ${a} × ${b}?`,
        questionHi: `${a} × ${b} का गुणनफल कितना होता है?`,
        questionHinglish: `${a} guna ${b} kitna hota hai?`,
        ...opt,
        funFact: `${a} multiplied by ${b} is ${ans}.`,
        funFactHi: `${a} को ${b} से गुणा करने पर ${ans} आता है।`,
      });
    }
  }

  for (let l = 10; l <= 34; l++) {
    for (let w = 4; w <= 27; w++) {
      if (l <= w) continue;
      const area = l * w;
      const opt = buildNumericOptions(area, [-l, l, -w, w, 12, -12], l + w);
      list.push({
        id: `m_area_${seq++}`,
        category: 'math',
        difficulty: 'medium',
        question: `What is the area of a rectangle with length ${l} cm and width ${w} cm?`,
        questionHi: `${l} सेमी लंबाई और ${w} सेमी चौड़ाई वाले आयत का क्षेत्रफल कितना होगा?`,
        questionHinglish: `${l} cm length aur ${w} cm width wale rectangle ka area kitna hoga?`,
        ...opt,
        options: opt.options.map((v) => `${v} sq cm`),
        optionsHi: opt.optionsHi.map((v) => `${v} वर्ग सेमी`),
        funFact: `Area of a rectangle = length × width = ${l} × ${w} = ${area} sq cm.`,
        funFactHi: `आयत का क्षेत्रफल = लंबाई × चौड़ाई = ${l} × ${w} = ${area} वर्ग सेमी।`,
      });
    }
  }

  // 3. HARD: Percentages, Squares & Triangle Angles (~1,150 unique questions)
  const pcts = [10, 20, 25, 30, 40, 50, 60, 75, 80];
  for (const pct of pcts) {
    for (let base = 40; base <= 960; base += 10) {
      if ((pct * base) % 100 !== 0) continue;
      const ans = (pct * base) / 100;
      const opt = buildNumericOptions(ans, [-10, 10, -5, 15, -20, 20], pct + base);
      list.push({
        id: `m_pct_${seq++}`,
        category: 'math',
        difficulty: 'hard',
        question: `What is ${pct}% of ${base}?`,
        questionHi: `${base} का ${pct}% कितना होता है?`,
        questionHinglish: `${base} ka ${pct} percent kitna hota hai?`,
        ...opt,
        funFact: `${pct}% of ${base} = (${pct} × ${base}) ÷ 100 = ${ans}.`,
        funFactHi: `${base} का ${pct}% = (${pct} × ${base}) ÷ 100 = ${ans} होता है।`,
      });
      if (list.length > 4100) break;
    }
  }

  for (let a = 25; a <= 85; a += 3) {
    for (let b = 20; b <= 80; b += 4) {
      if (a + b >= 170) continue;
      const ans = 180 - a - b;
      const opt = buildNumericOptions(ans, [-10, 10, -5, 15, 20], a + b, '°', '°');
      list.push({
        id: `m_ang_${seq++}`,
        category: 'math',
        difficulty: 'hard',
        question: `Two angles of a triangle are ${a}° and ${b}°. What is the third angle?`,
        questionHi: `किसी त्रिभुज के दो कोण ${a}° और ${b}° हैं, तो तीसरा कोण कितना होगा?`,
        questionHinglish: `Ek triangle ke do angles ${a} aur ${b} degree hain, toh teesra angle kya hoga?`,
        ...opt,
        funFact: `Angles in a triangle total 180°, so 180° - (${a}° + ${b}°) = ${ans}°.`,
        funFactHi: `त्रिभुज के तीनों कोणों का योग 180° होता है, इसलिए तीसरा कोण ${ans}° है।`,
      });
    }
  }

  // 4. EXPERT: Arithmetic progressions, Cubes & Sum-of-Squares (~1,100 unique questions)
  for (let start = 3; start <= 45; start++) {
    for (let diff = 4; diff <= 28; diff++) {
      const n1 = start;
      const n2 = start + diff;
      const n3 = start + 2 * diff;
      const n4 = start + 3 * diff;
      const ans = start + 4 * diff;
      const opt = buildNumericOptions(ans, [-diff, diff, -2, 4, 6], start + diff);
      list.push({
        id: `m_seq_${seq++}`,
        category: 'math',
        difficulty: 'expert',
        question: `What comes next in the sequence: ${n1}, ${n2}, ${n3}, ${n4}, ___?`,
        questionHi: `इस श्रृंखला में अगली संख्या क्या होगी: ${n1}, ${n2}, ${n3}, ${n4}, ___?`,
        questionHinglish: `Is sequence mein agla number kya hoga: ${n1}, ${n2}, ${n3}, ${n4}?`,
        ...opt,
        funFact: `Each step increases by +${diff}, so ${n4} + ${diff} = ${ans}.`,
        funFactHi: `हर कदम पर +${diff} जुड़ रहा है, इसलिए ${n4} + ${diff} = ${ans}।`,
      });
      if (list.length >= 5250) break;
    }
    if (list.length >= 5250) break;
  }

  for (let a = 6; a <= 25; a++) {
    for (let b = 2; b <= 15; b++) {
      const ans = a * a + b * b;
      const opt = buildNumericOptions(ans, [-4, 4, -10, 10, 12], a + b);
      list.push({
        id: `m_sqsum_${seq++}`,
        category: 'math',
        difficulty: 'expert',
        question: `What is the value of ${a}² + ${b}²?`,
        questionHi: `${a}² + ${b}² का मान कितना होता है?`,
        questionHinglish: `${a} square plus ${b} square kitna hota hai?`,
        ...opt,
        funFact: `${a}² (${a * a}) + ${b}² (${b * b}) = ${ans}.`,
        funFactHi: `${a} का वर्ग (${a * a}) + ${b} का वर्ग (${b * b}) = ${ans}।`,
      });
    }
  }

  return list;
}

module.exports = {
  buildMathQuestions,
};
