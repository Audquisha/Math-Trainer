const { rand, pick, nonZero, shuffle } = require('./random');

const MAX_RANK = 6;
const MIXED = 'mixed';

const ask = (prompt, answer, { step = 1, negative = false } = {}) => ({ prompt, answer, step, negative });
const signed = (value) => (value < 0 ? `(${value})` : `${value}`);
const tenths = (value) => value / 10;
const hundredths = (value) => value / 100;
const sequence = (...terms) => `${terms.join(', ')}, ?`;

const ADDITION = [
  [
    () => { const a = rand(0, 10), b = rand(0, 10 - a); return ask(`${a} + ${b} = ?`, a + b); },
    () => { const a = rand(1, 9); return ask(`10 + ${a} = ?`, 10 + a); },
  ],
  [
    () => { const a = rand(1, 19), b = rand(1, 20 - a); return ask(`${a} + ${b} = ?`, a + b); },
    () => { const a = rand(1, 10), b = rand(a, 20); return ask(`${a} + ? = ${b}`, b - a); },
    () => { const a = rand(1, 11) * 10, b = rand(1, 9); return ask(`${a} + ${b} = ?`, a + b); },
    () => { const a = rand(10, 99); return ask(`${a} + 10 = ?`, a + 10); },
  ],
  [
    () => { const a = rand(10, 89), b = rand(1, 100 - a); return ask(`${a} + ${b} = ?`, a + b); },
    () => { const a = rand(1, 9) * 100, b = rand(1, 9) * 10, c = rand(1, 9); return ask(`${a} + ${b} + ${c} = ?`, a + b + c); },
  ],
  [
    () => { const a = rand(100, 899), b = rand(10, 999 - a); return ask(`${a} + ${b} = ?`, a + b); },
    () => { const a = rand(10, 99), b = rand(10, 99), c = rand(10, 99); return ask(`${a} + ${b} + ${c} = ?`, a + b + c); },
  ],
  [
    () => { const a = rand(10, 90) * 100, b = rand(10, 90) * 100; return ask(`${a} + ${b} = ?`, a + b, { step: 100 }); },
    () => { const a = rand(1000, 8999), b = rand(100, 999); return ask(`${a} + ${b} = ?`, a + b); },
  ],
  [
    () => { const a = rand(10000, 89999), b = rand(1000, 9999); return ask(`${a} + ${b} = ?`, a + b); },
    () => { const a = rand(100, 999), b = rand(100, 999), c = rand(100, 999); return ask(`${a} + ${b} + ${c} = ?`, a + b + c); },
  ],
  [
    () => { const a = rand(-12, 12), b = rand(-12, 12); return ask(`${a} + ${signed(b)} = ?`, a + b, { negative: true }); },
    () => { const a = rand(-50, 50), b = rand(-50, 50); return ask(`${a} + ${signed(b)} = ?`, a + b, { negative: true }); },
  ],
];

const SUBTRACTION = [
  [
    () => { const a = rand(0, 10), b = rand(0, a); return ask(`${a} - ${b} = ?`, a - b); },
    () => { const a = rand(1, 10); return ask(`${a} - ${a} = ?`, 0); },
  ],
  [
    () => { const a = rand(1, 20), b = rand(0, a); return ask(`${a} - ${b} = ?`, a - b); },
    () => { const a = rand(20, 110); return ask(`${a} - 10 = ?`, a - 10); },
  ],
  [
    () => { const a = rand(10, 100), b = rand(1, a); return ask(`${a} - ${b} = ?`, a - b); },
    () => { const a = rand(20, 100), b = rand(1, a); return ask(`${a} - ? = ${a - b}`, b); },
  ],
  [
    () => { const a = rand(100, 999), b = rand(10, a); return ask(`${a} - ${b} = ?`, a - b); },
    () => { const a = rand(2, 9) * 100, b = rand(1, a / 10 - 1) * 10; return ask(`${a} - ${b} = ?`, a - b); },
  ],
  [
    () => { const a = rand(1000, 9999), b = rand(100, a); return ask(`${a} - ${b} = ?`, a - b); },
    () => { const a = rand(20, 99) * 100, b = rand(10, a / 100 - 1) * 100; return ask(`${a} - ${b} = ?`, a - b, { step: 100 }); },
  ],
  [
    () => { const a = rand(10000, 99999), b = rand(1000, 9999); return ask(`${a} - ${b} = ?`, a - b); },
    () => { const a = rand(1000, 9999), b = rand(1000, a); return ask(`${a} - ? = ${a - b}`, b); },
  ],
  [
    () => { const a = rand(-12, 12), b = rand(-12, 12); return ask(`${a} - ${signed(b)} = ?`, a - b, { negative: true }); },
    () => { const a = rand(0, 20), b = rand(a + 1, 40); return ask(`${a} - ${b} = ?`, a - b, { negative: true }); },
  ],
];

const MULTIPLICATION = [
  [
    () => { const a = rand(1, 5), b = rand(1, 5); return ask(`${a} × ${b} = ?`, a * b); },
    () => { const a = rand(1, 10); return ask(`${a} × 2 = ?`, a * 2); },
  ],
  [
    () => { const a = rand(1, 10), b = rand(1, 10); return ask(`${a} × ${b} = ?`, a * b); },
    () => { const a = rand(2, 10), b = rand(1, 10); return ask(`${a} × ? = ${a * b}`, b); },
    () => { const a = rand(2, 9), b = rand(2, 9) * 10; return ask(`${a} × ${b} = ?`, a * b, { step: 10 }); },
  ],
  [
    () => { const a = rand(11, 99), b = rand(2, 9); return ask(`${a} × ${b} = ?`, a * b); },
    () => { const a = rand(2, 12), b = rand(2, 12); return ask(`${a} × ? = ${a * b}`, b); },
    () => { const a = rand(100, 999), b = rand(2, 9); return ask(`${a} × ${b} = ?`, a * b); },
  ],
  [
    () => { const a = rand(11, 30), b = rand(11, 20); return ask(`${a} × ${b} = ?`, a * b); },
    () => { const a = rand(11, 99), b = rand(11, 99); return ask(`${a} × ${b} = ?`, a * b); },
  ],
  [
    () => { const a = rand(-9, 9), b = rand(-9, 9); return ask(`${a} × ${signed(b)} = ?`, a * b, { negative: true }); },
    () => { const a = rand(2, 12); return ask(`${a}² = ?`, a * a); },
    () => { const a = rand(2, 5); return ask(`${a}³ = ?`, a ** 3); },
  ],
];

const DIVISION = [
  [
    () => { const a = rand(1, 10), b = rand(1, 10); return ask(`${a * b} ÷ ${a} = ?`, b); },
    () => { const a = rand(2, 10), b = rand(1, 10); return ask(`${a * b} ÷ ? = ${b}`, a); },
  ],
  [
    () => { const a = rand(2, 9), b = rand(11, 99); return ask(`${a * b} ÷ ${a} = ?`, b); },
    () => { const a = rand(2, 12), b = rand(2, 12); return ask(`${a * b} ÷ ${a} = ?`, b); },
  ],
  [
    () => { const a = rand(11, 25), b = rand(2, 30); return ask(`${a * b} ÷ ${a} = ?`, b); },
    () => { const a = rand(2, 9), b = rand(100, 999); return ask(`${a * b} ÷ ${a} = ?`, b); },
  ],
  [
    () => { const a = nonZero(9), b = rand(-9, 9); return ask(`${a * b} ÷ ${signed(a)} = ?`, b, { negative: true }); },
    () => { const a = rand(12, 40), b = rand(20, 99); return ask(`${a * b} ÷ ${a} = ?`, b); },
  ],
];

const FRACTIONS = [
  [
    () => { const d = pick([2, 3, 4, 6, 8]), n = rand(1, d - 1), k = rand(2, 4); return ask(`${n}/${d} = ?/${d * k}`, n * k); },
    () => { const d = pick([2, 3, 4, 5]), k = rand(2, 9); return ask(`1/${d} of ${d * k} = ?`, k); },
  ],
  [
    () => { const d = pick([5, 6, 8, 10, 12]), a = rand(1, d - 2), b = rand(1, d - 1 - a); return ask(`${a}/${d} + ${b}/${d} = ?/${d}`, a + b); },
    () => { const d = pick([5, 6, 8, 10, 12]), a = rand(2, d - 1), b = rand(1, a - 1); return ask(`${a}/${d} - ${b}/${d} = ?/${d}`, a - b); },
    () => { const a = rand(1, 9), b = rand(1, 9); return ask(`${tenths(a)} + ${tenths(b)} = ?`, tenths(a + b), { step: 0.1 }); },
    () => { const a = rand(1, 9); return ask(`${a}/10 = ?/100`, a * 10, { step: 10 }); },
  ],
  [
    () => { const a = rand(101, 999), b = rand(101, 999); return ask(`${hundredths(a)} + ${hundredths(b)} = ?`, hundredths(a + b), { step: 0.1 }); },
    () => { const a = rand(201, 999), b = rand(101, a - 1); return ask(`${hundredths(a)} - ${hundredths(b)} = ?`, hundredths(a - b), { step: 0.1 }); },
    () => { const a = rand(1, 9), b = rand(1, 9); return ask(`${tenths(a)} × ${tenths(b)} = ?`, hundredths(a * b), { step: 0.01 }); },
    () => { const d = pick([2, 3, 4, 5]), n = rand(1, d - 1), k = rand(2, 6); return ask(`${n}/${d} × ${d * k} = ?`, n * k); },
    () => { const a = rand(2, 9), d = rand(2, 6); return ask(`${a} ÷ 1/${d} = ?`, a * d); },
    () => { const b = pick([2, 3, 4, 5]), k = pick([2, 3]), a = rand(1, b - 1), c = rand(1, b * k - 1); return ask(`${a}/${b} + ${c}/${b * k} = ?/${b * k}`, a * k + c); },
  ],
  [
    () => { const a = rand(1, 6), b = rand(1, 6), k = rand(2, 6); return ask(`${a}:${b} = ${a * k}:?`, b * k); },
    () => { const d = rand(2, 5), n = rand(1, d - 1), k = rand(2, 4); return ask(`${n}/${d} ÷ 1/${d * k} = ?`, n * k); },
    () => { const a = rand(2, 9), b = rand(1, 9); return ask(`${tenths(a * b)} ÷ ${a} = ?`, tenths(b), { step: 0.1 }); },
    () => { const p = pick([10, 20, 25, 50]), n = (100 / p) * rand(1, 12); return ask(`${p}% of ${n} = ?`, (p * n) / 100); },
  ],
];

const PATTERNS = [
  [
    () => { const a = rand(1, 96); return ask(sequence(a, a + 1, a + 2), a + 3); },
    () => { const a = rand(1, 6) * 10; return ask(sequence(a, a + 10, a + 20), a + 30); },
  ],
  [
    () => { const a = rand(4, 120); return ask(sequence(a, a - 1, a - 2), a - 3); },
    () => { const a = rand(1, 80); return ask(sequence(a, a + 10, a + 20), a + 30); },
  ],
  [
    () => { const b = pick([2, 5, 10, 100]), a = b * rand(1, 6); return ask(sequence(a, a + b, a + 2 * b), a + 3 * b, { step: b }); },
    () => { const a = rand(4, 10) * 10; return ask(sequence(a, a - 10, a - 20), a - 30, { step: 10 }); },
  ],
  [
    () => { const b = rand(3, 9), a = b * rand(1, 6); return ask(sequence(a, a + b, a + 2 * b), a + 3 * b); },
    () => { const b = rand(3, 9), a = b * rand(4, 10); return ask(sequence(a, a - b, a - 2 * b), a - 3 * b); },
  ],
  [
    () => { const a = rand(1, 12); return ask(sequence(a, 2 * a, 4 * a), 8 * a, { step: a }); },
    () => { const a = rand(1, 50), b = rand(3, 25); return ask(`${a}, ${a + b}, ?, ${a + 3 * b}`, a + 2 * b); },
  ],
  [
    () => { const a = rand(1, 50), s = pick([1, 2, 5]); return ask(sequence(tenths(a), tenths(a + s), tenths(a + 2 * s)), tenths(a + 3 * s), { step: tenths(s) }); },
    () => { const a = rand(1, 5); return ask(sequence(a, 3 * a, 9 * a), 27 * a, { step: a }); },
  ],
  [
    () => { const a = rand(0, 10), b = rand(3, 6); return ask(sequence(a, a - b, a - 2 * b), a - 3 * b, { negative: true }); },
    () => { const n = rand(1, 9); return ask(sequence(n ** 2, (n + 1) ** 2, (n + 2) ** 2), (n + 3) ** 2); },
  ],
];

const EXPRESSIONS = [
  [
    () => { const a = rand(2, 9), b = rand(2, 9), c = rand(2, 9); return ask(`(${a} + ${b}) × ${c} = ?`, (a + b) * c); },
    () => { const a = rand(2, 9), b = rand(2, 9), c = rand(1, b - 1); return ask(`${a} × (${b} - ${c}) = ?`, a * (b - c)); },
    () => { const a = rand(1, 20), b = rand(2, 9), c = rand(2, 9); return ask(`${a} + ${b} × ${c} = ?`, a + b * c); },
  ],
  [
    () => { const a = rand(1, 20), x = rand(1, 20); return ask(`x + ${a} = ${x + a}, x = ?`, x); },
    () => { const a = rand(1, 20), x = rand(a + 1, 40); return ask(`x - ${a} = ${x - a}, x = ?`, x); },
    () => { const a = rand(2, 12), x = rand(2, 12); return ask(`${a}x = ${a * x}, x = ?`, x); },
    () => { const a = rand(2, 9), b = rand(1, 9), x = rand(2, 9); return ask(`x = ${x}, ${a}x + ${b} = ?`, a * x + b); },
  ],
];

const STATISTICS = [
  [
    () => { const m = rand(3, 12), d = rand(1, m - 1), e = rand(0, d); return ask(`mean(${m - d}, ${m + e}, ${m + d - e}) = ?`, m); },
    () => { const values = shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, 5); return ask(`median(${values.join(', ')}) = ?`, [...values].sort((a, b) => a - b)[2]); },
    () => { const values = Array.from({ length: 5 }, () => rand(1, 30)); return ask(`range(${values.join(', ')}) = ?`, Math.max(...values) - Math.min(...values)); },
  ],
];

const RANKED_TOPICS = [
  { id: 'addition', label: 'Addition', symbol: '+', minRank: 0, levels: ADDITION },
  { id: 'subtraction', label: 'Subtraction', symbol: '−', minRank: 0, levels: SUBTRACTION },
  { id: 'patterns', label: 'Patterns', symbol: '…', minRank: 0, levels: PATTERNS },
  { id: 'multiplication', label: 'Multiplication', symbol: '×', minRank: 2, levels: MULTIPLICATION },
  { id: 'division', label: 'Division', symbol: '÷', minRank: 3, levels: DIVISION },
  { id: 'fractions', label: 'Fractions, Decimals & Ratios', symbol: '½', minRank: 3, levels: FRACTIONS },
  { id: 'expressions', label: 'Expressions & Equations', symbol: 'x', minRank: 5, levels: EXPRESSIONS },
  { id: 'statistics', label: 'Statistics', symbol: 'x̄', minRank: 6, levels: STATISTICS },
];

const MIXED_TOPIC = { id: MIXED, label: 'Mixed', symbol: '?', minRank: 0 };
const TOPIC_IDS = [MIXED, ...RANKED_TOPICS.map(topic => topic.id)];
const findTopic = (id) => (id === MIXED ? MIXED_TOPIC : RANKED_TOPICS.find(topic => topic.id === id));
const isTopicId = (value) => typeof value === 'string' && TOPIC_IDS.includes(value);
const isUnlocked = (topic, overallRank) => topic.minRank <= overallRank;
const unlockedTopics = (overallRank) => RANKED_TOPICS.filter(topic => isUnlocked(topic, overallRank));
const topicRankFor = (topicId, { rank, ranks }) =>
  (topicId === MIXED ? rank ?? 0 : ranks?.[topicId] ?? findTopic(topicId).minRank);

const clampRank = (rank) => (Number.isInteger(rank) ? Math.min(Math.max(rank, 0), MAX_RANK) : 0);
const generatorsFor = (topic, rank) => topic.levels[Math.max(0, clampRank(rank) - topic.minRank)];

module.exports = {
  MAX_RANK, MIXED, RANKED_TOPICS, MIXED_TOPIC, TOPIC_IDS,
  findTopic, isTopicId, isUnlocked, unlockedTopics, topicRankFor, generatorsFor,
};
