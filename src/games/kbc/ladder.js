/**
 * Authentic KBC-style 16-step Prize Ladder from ₹1,000 up to ₹7 Crore,
 * with progressive difficulty tiers and safe milestones (Padav).
 */
const PRIZE_LADDER_16 = [
  { level: 1, amount: 1000, label: '₹1,000', difficulty: 'easy', milestone: false },
  { level: 2, amount: 5000, label: '₹5,000', difficulty: 'easy', milestone: false },
  { level: 3, amount: 10000, label: '₹10,000', difficulty: 'easy', milestone: false },
  { level: 4, amount: 20000, label: '₹20,000', difficulty: 'easy', milestone: false },
  { level: 5, amount: 40000, label: '₹40,000', difficulty: 'easy', milestone: true },
  { level: 6, amount: 80000, label: '₹80,000', difficulty: 'medium', milestone: false },
  { level: 7, amount: 160000, label: '₹1,60,000', difficulty: 'medium', milestone: false },
  { level: 8, amount: 320000, label: '₹3,20,000', difficulty: 'medium', milestone: false },
  { level: 9, amount: 640000, label: '₹6,40,000', difficulty: 'medium', milestone: false },
  { level: 10, amount: 1250000, label: '₹12,50,000', difficulty: 'medium', milestone: true },
  { level: 11, amount: 2500000, label: '₹25,00,000', difficulty: 'hard', milestone: false },
  { level: 12, amount: 5000000, label: '₹50,00,000', difficulty: 'hard', milestone: false },
  { level: 13, amount: 10000000, label: '₹1 Crore', difficulty: 'hard', milestone: false },
  { level: 14, amount: 20000000, label: '₹2 Crore', difficulty: 'hard', milestone: false },
  { level: 15, amount: 35000000, label: '₹3.5 Crore', difficulty: 'expert', milestone: false },
  { level: 16, amount: 70000000, label: '₹7 Crore', difficulty: 'expert', milestone: true },
];

function getLadderForRounds(rounds = 16) {
  const count = Math.max(1, Math.min(16, Number(rounds) || 16));
  if (count === 16) return PRIZE_LADDER_16;
  if (count === 1) return [{ ...PRIZE_LADDER_16[15], level: 1 }];

  // Always start at ₹1,000 and end at ₹7 Crore, sampling evenly in between
  const selected = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i / (count - 1)) * (PRIZE_LADDER_16.length - 1));
    selected.push({ ...PRIZE_LADDER_16[idx], level: i + 1 });
  }
  return selected;
}

function formatRupees(amount) {
  const num = Number(amount) || 0;
  if (num >= 10000000) {
    const cr = num / 10000000;
    const clean = Number.isInteger(cr) ? String(cr) : cr.toFixed(2).replace(/\.?0+$/, '');
    return `₹${clean} Crore`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
}

module.exports = {
  PRIZE_LADDER_16,
  getLadderForRounds,
  formatRupees,
};
