// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const reachOf = (digits, worth, n) => {
  const seen = new Set()
  digits.forEach((d, i) => {
    const rest = n - i - 1
    if (rest === 0 && d & 1) seen.add(0)
    if (rest > 0 && d & 2) seen.add(worth[rest])
    if (d & 4) for (let a = 1; 2 * a <= rest; a++) seen.add(worth[a] ^ worth[rest - a])
  })
  return seen
}
const worthsOf = (rule, N) => { const digits = [...rule].map(Number), worth = [0]; for (let n = 1; n <= N; n++) { const seen = reachOf(digits, worth, n); let w = 0; while (seen.has(w)) w++; worth.push(w) } return worth }
const TOP = 1200, known = new Map()
const patternOf = (rule) => {
  if (!known.has(rule)) {
    const worth = worthsOf(rule, TOP)
    let found
    for (let p = 1; p < TOP && !found; p++) {
      let start = TOP - p + 1
      while (start > 0 && worth[start - 1] === worth[start - 1 + p]) start--
      if (2 * start + 2 * p + rule.length <= TOP) found = { worth, start, p }
    }
    known.set(rule, found)
  }
  return known.get(rule)
}
const RULES = ['3', '33', '7', '77', '147', '15', '4', '73', '07', '5', '2', '05', '137', '1044', '55']
export default {
  level: 'very hard',
  sections: ['number-theory'],
  call: {
    name: 'lostPairs',
    takes: {
      rule: { type: 'string', label: 'Rule', letters: '01234567', lettersSay: 'only digits from 0 to 7', least: 1, upTo: 4, most: 4 },
      rows: { type: 'long[]', label: 'Pins in each row', min: 1, max: 1000000000000000, least: 1, upTo: 1000, most: 6 },
    },
    gives: 'int',
    valid: ({ rule }) => (patternOf(rule) ? undefined : 'For this rule no pattern is proven within the first 1,200 rows. Try another one, such as 77.'),
  },
  examples: [
    { in: { rule: '147', rows: [4, 5, 3, 1, 2, 9] }, out: 4, why: 'With 3 and 1 each giant has one throw, and then the first one is stuck. The same is true for 3 and 9, for 1 and 9, and for 4 and 5. With the other pairs the first one can win.' },
    { in: { rule: '3', rows: [4, 7, 2, 9] }, out: 2, why: 'Each throw takes one pin from an end. So the game lasts 4 + 2 or 7 + 9 throws, an even number. With an even and an odd row the first giant makes the last throw.' },
    { in: { rule: '77', rows: [2, 7, 10] }, out: 3, why: 'One pin or two neighbouring ones may fall, anywhere. Each of the three pairs is lost for the one who begins, although no two rows are of the same length.' },
  ],
  hidden: [
    { name: 'Only one row', in: { rule: '77', rows: [5] }, breaks: 'Counting a row with itself. One row gives no pair, so the answer is 0.' },
    { name: 'No throw at all', in: { rule: '4', rows: [1, 2, 3, 2] }, breaks: 'Letting a throw from the middle leave only one row. From 1 or 2 pins nothing can be taken here.', catches: ['Lets one side of the middle be empty'] },
    { name: 'The first lengths are different', in: { rule: '147', rows: [8, 7, 8] }, breaks: 'Dividing by the period from 0 on. A row of 8 pins is not worth the same as no row at all.', catches: ['Starts the pattern at 0'] },
    { name: 'Two parts that are alike', in: { rule: '07', rows: [9, 4, 2, 3, 7] }, breaks: 'Adding the worths of the two parts. Two equal parts are worth nothing together.', catches: ['Adds the two parts'] },
    { name: 'Rows that end in a 4', in: { rule: '1044', rows: [6, 9, 5, 1, 8] }, breaks: 'Mixing up the digits. Two pins may never fall, and three or four only in the middle.' },
    { name: 'All rows alike', size: 1000, make: (r, n) => ({ rule: '77', rows: Array(n).fill(1000000000000000) }), want: ({ rows }) => (rows.length * (rows.length - 1)) / 2, breaks: 'Playing at all. The second giant can copy each throw in the other row, so all pairs are lost.', catches: ['play-with-both-rows', 'worths-up-to-the-longest-row'] },
    { name: 'Rows up to 3,000 pins', size: 1000, make: (r, n) => ({ rule: '77', rows: r.ints(n, 1, 3000) }), breaks: 'Playing each pair. Already two rows of 50 pins can stand in millions of ways.', catches: ['play-with-both-rows', 'Starts the pattern at 0', 'Counts only rows of equal length'] },
    { name: 'The latest pattern, short rows', size: 1000, make: (r, n) => ({ rule: '0155', rows: r.ints(n, 1, 3000) }), breaks: 'Believing in a pattern too early. Here it begins with row 405 and has a length of 190.', catches: ['play-with-both-rows', 'Trusts the first 100 rows'] },
    { name: 'Longest rows, both throws allowed', size: 1000, make: 'random', breaks: 'A table up to the longest row. Nobody has room for a million billion numbers.', catches: ['play-with-both-rows', 'worths-up-to-the-longest-row', 'Adds the two parts'] },
    { name: 'Longest rows, the latest pattern', size: 1000, make: (r, n) => ({ rule: '0155', rows: r.ints(n, 999999999000000, 1000000000000000) }), breaks: 'Working out the remainder from the wrong start. Each row is far behind it, so one wrong place spoils all.', catches: ['play-with-both-rows', 'worths-up-to-the-longest-row', 'Trusts the first 100 rows', 'Starts the pattern at 0'] },
    { name: 'A late start and a short period', size: 1000, make: (r, n) => ({ rule: '451', rows: r.ints(n, 1, 2000) }), breaks: 'Looking for the pattern among the first rows. It has a length of 20 only, but it does not begin before row 498.', catches: ['play-with-both-rows', 'Trusts the first 100 rows'] },
  ],
  random: (r, n) => (n ? { rule: '77', rows: r.ints(n, 1, 1000000000000000) } : { rule: r.pick(RULES), rows: r.ints(r.int(1, 6), 1, 9) }),
  worst: (n) => ({ rule: '77', rows: upTo(n).map((i) => 1000000000000000 - i * 7919) }),
  approaches: [{ code: { js: `
function lostPairs(rule, rows) {
  const top = 1200, k = rule.length, worth = [0];
  for (let n = 1; n <= top; n++) {
    const seen = new Set();
    for (let taken = 1; taken <= k && taken <= n; taken++) {
      const d = Number(rule[taken - 1]), rest = n - taken;
      if (rest === 0 && d & 1) seen.add(0);
      if (rest > 0 && d & 2) seen.add(worth[rest]);
      if (d & 4) {
        for (let a = 1; 2 * a <= rest; a++) seen.add(worth[a] ^ worth[rest - a]);
      }
    }
    worth[n] = 0;
    while (seen.has(worth[n])) worth[n]++;           //@ table
  }
  let p = 0, start = top;
  do {
    p++;
    start = top - p + 1;
    while (start > 0 && worth[start - 1] === worth[start - 1 + p]) start--;   //@ start
  } while (2 * start + 2 * p + k > top);             //@ proof
  const count = new Map();
  let pairs = 0;
  for (const row of rows) {
    const place = row < start ? row : start + (row - start) % p;   //@ place
    const before = count.get(worth[place]) || 0;
    pairs += before;                                 //@ pairs
    count.set(worth[place], before + 1);
  }
  return pairs;                                      //@ end
}
` } }],
}
