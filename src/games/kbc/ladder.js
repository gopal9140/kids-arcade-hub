/**
 * Authentic KBC 16-step Prize Ladder from ₹1,000 up to ₹7 Crore
 * with Safe Checkpoints (Padav): ₹40,000, ₹1 Lakh, ₹50 Lakh, ₹1 Crore, and ₹7 Crore.
 */
const SAFE_MILESTONES = [40000, 100000, 5000000, 10000000, 70000000];

const PRIZE_LADDER_16 = [
  { level: 1, amount: 1000, label: '₹1,000', difficulty: 'easy', milestone: false },
  { level: 2, amount: 5000, label: '₹5,000', difficulty: 'easy', milestone: false },
  { level: 3, amount: 10000, label: '₹10,000', difficulty: 'easy', milestone: false },
  { level: 4, amount: 20000, label: '₹20,000', difficulty: 'easy', milestone: false },
  { level: 5, amount: 40000, label: '₹40,000', difficulty: 'easy', milestone: true },
  { level: 6, amount: 100000, label: '₹1 Lakh', difficulty: 'medium', milestone: true },
  { level: 7, amount: 200000, label: '₹2 Lakh', difficulty: 'medium', milestone: false },
  { level: 8, amount: 400000, label: '₹4 Lakh', difficulty: 'medium', milestone: false },
  { level: 9, amount: 800000, label: '₹8 Lakh', difficulty: 'medium', milestone: false },
  { level: 10, amount: 1600000, label: '₹16 Lakh', difficulty: 'medium', milestone: false },
  { level: 11, amount: 3200000, label: '₹32 Lakh', difficulty: 'hard', milestone: false },
  { level: 12, amount: 5000000, label: '₹50 Lakh', difficulty: 'hard', milestone: true },
  { level: 13, amount: 10000000, label: '₹1 Crore', difficulty: 'hard', milestone: true },
  { level: 14, amount: 20000000, label: '₹2 Crore', difficulty: 'hard', milestone: false },
  { level: 15, amount: 35000000, label: '₹3.5 Crore', difficulty: 'expert', milestone: false },
  { level: 16, amount: 70000000, label: '₹7 Crore', difficulty: 'expert', milestone: true },
];

const LADDER_INDICES_8 = [0, 2, 4, 5, 9, 11, 12, 15];
const LADDER_INDICES_12 = [0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 13, 15];

function getLadderForRounds(rounds = 16) {
  const count = Math.max(1, Math.min(16, Number(rounds) || 16));
  if (count === 16) return PRIZE_LADDER_16;
  if (count === 1) return [{ ...PRIZE_LADDER_16[15], level: 1 }];
  if (count === 8) return LADDER_INDICES_8.map((idx, i) => ({ ...PRIZE_LADDER_16[idx], level: i + 1 }));
  if (count === 12) return LADDER_INDICES_12.map((idx, i) => ({ ...PRIZE_LADDER_16[idx], level: i + 1 }));

  const selected = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i / (count - 1)) * (PRIZE_LADDER_16.length - 1));
    selected.push({ ...PRIZE_LADDER_16[idx], level: i + 1 });
  }
  return selected;
}

function getSafeMilestonePrize(amount) {
  const num = Number(amount) || 0;
  let safe = 0;
  for (const milestone of SAFE_MILESTONES) {
    if (num >= milestone) safe = milestone;
  }
  return safe;
}

function formatRupees(amount) {
  const num = Number(amount) || 0;
  if (num >= 10000000) {
    const cr = num / 10000000;
    const clean = Number.isInteger(cr) ? String(cr) : cr.toFixed(2).replace(/\.?0+$/, '');
    return `₹${clean} Crore`;
  }
  if (num >= 100000) {
    const lakh = num / 100000;
    const clean = Number.isInteger(lakh) ? String(lakh) : lakh.toFixed(2).replace(/\.?0+$/, '');
    return `₹${clean} Lakh`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
}

module.exports = {
  SAFE_MILESTONES,
  PRIZE_LADDER_16,
  getLadderForRounds,
  getSafeMilestonePrize,
  formatRupees,
};
