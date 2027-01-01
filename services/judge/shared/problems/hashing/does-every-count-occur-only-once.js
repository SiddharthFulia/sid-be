// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function stairs(n) {
  const out = []
  for (let level = 1; out.length < n; level++) {
    const left = n - out.length, often = left - level > level ? level : left
    for (let i = 0; i < often; i++) out.push(level - 300)
  }
  return out
}
export default {
  level: 'easy',
  call: {
    name: 'allCountsDiffer',
    takes: { levels: { type: 'int[]', label: 'Levels', min: -10000, max: 10000, least: 1, upTo: 200000, most: 9 } },
    gives: 'bool',
  },
  examples: [
    { in: { levels: [40, -25, 40, 7, 7] }, out: false, why: 'Level 40 occurs twice and level 7 occurs twice. That −25 comes once does not help.' },
    { in: { levels: [5, -30, -30, 0, 5, -30, -30] }, out: true, why: 'Four times −30, twice 5 and once 0. The counts 4, 2 and 1 are all different.' },
    { in: { levels: [8, 8, 8] }, out: true, why: 'There is only one level, so there is only one count.' },
  ],
  hidden: [
    { name: 'One reading', in: { levels: [-10000] }, breaks: 'Code that compares the first count with a second one and does not ask whether there is one.' },
    { name: 'The same level twice', in: { levels: [10000, 10000] }, breaks: 'Asking whether the levels are different. They are equal here, but there is just one count.', catches: ['Asks whether the levels are different'] },
    { name: 'Four different levels', in: { levels: [1, 2, 3, 4] }, breaks: 'The same the other way round: the levels are all different, and the counts are all 1.', catches: ['Asks whether the levels are different'] },
    { name: 'Equal counts below zero', in: { levels: [-1, -1, -4, -4, 3] }, breaks: 'A list of counters. It has no places −1 and −4, so their readings are lost and only the 3 is counted.', catches: ['Counts in a list with no places below 0'] },
    { name: 'Equal counts far apart', in: { levels: [1, 1, 1, 9, 6, 6, 2, 2, 2] }, breaks: 'Comparing each count only with the one before. The counts are 3, 1, 2, 3, and the two threes do not stand side by side.', catches: ['Compares each count only with the one before'] },
    { name: 'A clear winner', in: { levels: [5, 5, 5, 1, 2] }, breaks: 'Looking only for a tie at the top. Level 5 leads alone, but 1 and 2 occur once each.', catches: ['Looks only for a tie at the top'] },
    { name: 'Two levels in turns', in: { levels: [6, 1, 6, 1, 6] }, breaks: 'Counting runs of equal neighbours. There are five runs of one reading, but level 6 occurs 3 times and level 1 twice.', catches: ['Counts runs of equal neighbours'] },
    { name: 'A tie with large counts', size: 600, make: (r, n) => ({ levels: [17, -17].flatMap((level) => Array(Math.floor(n / 2)).fill(level)) }), want: () => false, breaks: 'In Java, comparing two counts from a map with `==`. Above 127 these are two objects, and 300 is not “the same” as 300.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Walking through the whole list once for every level. With 20,000 levels that is 4 billion looks.' },
    { name: 'Largest size, one level all day', size: 200000, make: (r, n) => ({ levels: Array(n).fill(-10000) }), want: () => true, breaks: 'A counter with room for small numbers only. The level occurs 200,000 times.', catches: ['Asks whether the levels are different'] },
    { name: 'Largest size, every count another', size: 200000, make: (r, n) => ({ levels: r.shuffle(stairs(n)) }), want: () => true, breaks: 'Calling it a tie because there are hundreds of levels. They occur 1, 2, 3 … times, and no count comes back.', catches: ['Counts runs of equal neighbours'] },
    { name: 'Largest size, one tie in the middle', size: 200000, make: (r, n) => { const k = Math.min(25, Math.max(1, Math.floor(Math.sqrt(n / 4)))); return { levels: [...Array(k).fill(5000), ...r.shuffle(stairs(n - k))] } }, want: () => false, breaks: 'Looking only at the largest counts. Two levels occur 25 times each, all the others differ.', catches: ['Looks only for a tie at the top', 'Compares each count only with the one before', 'Counts in a list with no places below 0'] },
  ],
  random: (r, n = r.int(1, 9)) => ({ levels: n > 9 ? r.ints(n, -10000, 10000) : r.list(n, () => r.pick([-3, 4, 4, 4, 4, 9, 9])) }),
  worst: (n) => ({ levels: stairs(n) }),
  approaches: [{ code: { js: `
function allCountsDiffer(levels) {
  const count = new Map();                     //@ begin
  for (const level of levels) {
    count.set(level, (count.get(level) ?? 0) + 1);   //@ count
  }
  const seen = new Set();
  for (const often of count.values()) {
    if (seen.has(often)) return false;         //@ twice
    seen.add(often);                           //@ new
  }
  return true;                                 //@ end
}
` } }],
}
