// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['search-trees'],
  call: {
    name: 'sameHand',
    takes: {
      cards: { type: 'int[]', label: 'Marks of the cards', min: 0, max: 1000000, least: 2, upTo: 50000, most: 7 },
      limit: { type: 'int', label: 'Limit', min: 1, max: 1000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { cards: [8, 14, 7, 1, 12, 11, 15], limit: 5 }, out: 6, why: '8 and 12, 8 and 11, 14 and 12, 14 and 15, 12 and 15, 11 and 15. The marks in which they differ are worth 4 at most.' },
    { in: { cards: [6, 6, 6], limit: 1 }, out: 3, why: 'Less than 1 is only 0, so two cards have to be equal. Three equal cards make three pairs.' },
    { in: { cards: [7, 8], limit: 10 }, out: 0, why: 'As numbers 7 and 8 are neighbours. But they differ in all four marks, and 8 + 4 + 2 + 1 = 15.' },
  ],
  hidden: [
    { name: 'Two equal cards', in: { cards: [6, 6], limit: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two different cards and the limit 1', in: { cards: [6, 7], limit: 1 }, breaks: 'Code that counts a difference equal to the limit.', catches: ['Counts a difference equal to the limit'] },
    { name: 'A difference equal to the limit', in: { cards: [12, 9], limit: 5 }, breaks: 'Code that subtracts the numbers in place of XOR.', catches: ['Counts a difference equal to the limit', 'Subtracts the numbers in place of XOR'] },
    { name: 'Neighbours that differ in every mark', in: { cards: [15, 16], limit: 16 }, breaks: 'Code that subtracts the numbers in place of XOR.', catches: ['Subtracts the numbers in place of XOR'] },
    { name: 'The limit is above everything', in: { cards: [1, 2, 3], limit: 100 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A limit full of ones', in: { cards: [0, 3, 5, 6, 7], limit: 7 }, breaks: 'Code that counts only the first whole branch.', catches: ['Counts a difference equal to the limit', 'Counts only the first whole branch', 'Keeps one map for all blocks'] },
    { name: 'A limit with a single 1', in: { cards: [1, 9, 8, 3, 10], limit: 8 }, breaks: 'Code that counts a difference equal to the limit, or that subtracts the numbers in place of XOR.', catches: ['Counts a difference equal to the limit', 'Subtracts the numbers in place of XOR'] },
    { name: 'Cards without any mark', in: { cards: [0, 0, 0, 0], limit: 3 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The largest numbers', in: { cards: [1000000, 475712, 1000000, 48576], limit: 1000000 }, breaks: 'Code that keeps one map for all blocks.', catches: ['Subtracts the numbers in place of XOR', 'Counts only the first whole branch', 'Keeps one map for all blocks'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Try every pair” runs out of time here in Python.', catches: ['every-pair: python'], near: ['every-pair: js, cpp'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every pair” runs out of time here in Python.', catches: ['every-pair: python', 'Counts only the first whole branch', 'Keeps one map for all blocks'], near: ['every-pair: js, java, cpp'] },
  ],
  random: (r, n) => ({ cards: r.ints(n ?? r.int(2, 7), 0, n ? r.pick([255, 1000000]) : r.pick([3, 7, 15])), limit: n ? r.int(1, 1000000) : r.int(1, 17) }),
  worst: (n) => ({ cards: range(0, n).map((i) => (i * 699053) % 1000001), limit: 983039 }),
  approaches: [{ code: { js: `
function sameHand(cards, limit) {
  let pairs = 0;                              //@ begin
  for (let p = 19; p >= 0; p--) {
    if ((limit >> p & 1) === 0) continue;
    const wanted = (limit >> p) ^ 1;          //@ block
    const times = new Map();
    for (const card of cards) {
      const start = card >> p;
      pairs += times.get(start ^ wanted) ?? 0;        //@ look
      times.set(start, (times.get(start) ?? 0) + 1);  //@ note
    }
  }
  return pairs;                               //@ done
}
` } }],
}
