// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const gcd = (a, b) => { a = Math.abs(a); while (b) [a, b] = [b, a % b]; return a }
const CHAIN = upTo(77).flatMap((d) => upTo(d + 1).map((a) => [a + 1, d + 2])).filter(([a, d]) => gcd(a, d) === 1)
export default {
  level: 'very hard',
  sections: ['geometry', 'dp-advanced'],
  call: {
    name: 'mix',
    takes: {
      first: { type: 'int[]', label: 'First row', min: -50000, max: 50000, least: 1, upTo: 100000, most: 5 },
      second: { type: 'int[]', label: 'Second row', min: -50000, max: 50000, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'long[]',
    valid: ({ first, second }) => (first.length !== second.length ? 'Both rows need equally many numbers.' : undefined),
  },
  examples: [
    { in: { first: [4, 0, 3], second: [-1, 2, 3] }, out: [3, 7, 8, 7], why: 'With p = 3/7 column 0 brings 4 · 3/7 − 1 · 4/7 = 8/7, and column 1 brings 0 · 3/7 + 2 · 4/7 = 8/7 too. With any other p one of these two columns brings less.' },
    { in: { first: [5, 2, 7], second: [-4, 2, 6] }, out: [2, 3, 2, 1], why: 'Column 1 always brings 2, so more is not possible. From p = 2/3 on column 0 brings at least 2 as well, and column 2 does so anyway. 2/3 is the smallest such chance.' },
    { in: { first: [1, 3], second: [4, 5] }, out: [0, 1, 4, 1], why: 'The second row is better in each column. So never take the first one, and the captain pays you 4 each time.' },
    { in: { first: [-3, 2], second: [1, -4] }, out: [1, 2, -1, 1], why: 'Here you lose on average whatever you do. With p = 1/2 it is only 1 in each round, with both columns.' },
  ],
  hidden: [
    { name: 'A single column', in: { first: [5], second: [-2] }, breaks: 'Looking for a crossing where there is only one line. The first row is better, so p is 1.' },
    { name: 'The second row for ever', in: { first: [5, -1], second: [4, 1] }, breaks: 'Taking the crossing of the lines although it lies left of 0. A chance cannot be negative.', catches: ['Forgets that a chance ends at 0 and 1'] },
    { name: 'The first row for ever', in: { first: [-3, 4, 9], second: [-4, 6, 9] }, breaks: 'Taking a crossing that lies right of 1. The best you can do is to take the first row each time.', catches: ['Forgets that a chance ends at 0 and 1'] },
    { name: 'A flat top', in: { first: [7, 1, 0, 8], second: [-1, 1, 6, 0] }, breaks: 'Returning any place of the flat part. It reaches from 1/4 to 5/6 here, and the smallest chance is asked for.', catches: ['Takes the right end of a flat top'] },
    { name: 'Parallel lines', in: { first: [9, 5, 2, 0], second: [3, -1, 7, 5] }, breaks: 'Keeping the wrong one of two lines that are equally steep. Only the lower one matters.', catches: ['Keeps the higher of two parallel lines'] },
    { name: 'Three lines through one point', in: { first: [6, 3, 0, 4], second: [-2, 1, 4, 0] }, breaks: 'A division by zero or a wrong neighbour, because three columns are equal at p = 1/2.' },
    { name: 'The largest numbers', in: { first: [50000, -50000], second: [-50000, 49997] }, breaks: 'Searching the chance in steps. It is 99997/199997 here, very close to 1/2 but not equal to it.', catches: ['Tries the chances in hundredths'] },
    { name: 'Most columns, by chance', size: 100000, make: 'random', breaks: 'Trying the crossings of all pairs. Of five billion crossings only one is the answer.', catches: ['try-all-crossings', 'Tries the chances in hundredths'] },
    { name: 'Many lines on the lower edge', size: 100000, make: 'worst', breaks: 'Looking through all columns at each corner of the lower edge. It has more than 1,800 corners here.', catches: ['try-all-crossings', 'follow-the-lower-edge: python', 'Takes the better single row'], near: ['follow-the-lower-edge: js'] },
    { name: 'Two kinds of columns', size: 100000, make: (r, n) => { const up = r.list(n, () => r.int(0, 1)); return { first: up.map((u) => (u ? 40000 : 0) + r.int(0, 9999)), second: up.map((u) => (u ? 0 : 30000) + r.int(0, 9999)) } }, breaks: 'Comparing each rising line with each falling one. There are 50,000 of each kind.', catches: ['try-all-crossings', 'Takes the better single row'] },
  ],
  random: (r, n) => {
    const many = n || r.int(1, 5), top = n ? 50000 : r.pick([2, 4, 9])
    return { first: r.ints(many, -top, top), second: r.ints(many, -top, top) }
  },
  worst: (n) => {
    const corners = CHAIN.slice(0, Math.max(0, n - 1)).sort(([a, b], [c, d]) => a * d - c * b), first = [], second = []
    let rise = corners.reduce((x, [, d]) => x + d, 0), low = -50000
    for (const [a, d] of [...corners, [0, 0]]) { first.push(low + rise); second.push(low); low += a; rise -= d }
    for (let i = first.length; i < n; i++) { first.push(50000 - (i % 997)); second.push(50000 - ((i * 7) % 991)) }
    return { first, second }
  },
  approaches: [{ code: { js: `
function gcd(a, b) {
  a = Math.abs(a);
  while (b) [a, b] = [b, a % b];
  return a;
}

function mix(first, second) {
  const lines = first.map((a, j) => [a - second[j], second[j]]);
  lines.sort((v, w) => w[0] - v[0] || v[1] - w[1]);  //@ sort
  const edge = [];   // [rise, height at p = 0], the steepest first
  for (const [s, b] of lines) {
    if (edge.length && edge.at(-1)[0] === s) continue;   //@ same
    while (edge.length > 1) {
      const [s1, b1] = edge.at(-2), [s2, b2] = edge.at(-1);
      if ((b - b1) * (s1 - s2) > (b2 - b1) * (s1 - s)) break;
      edge.pop();                                    //@ off
    }
    edge.push([s, b]);                               //@ on
  }
  let k = 0;
  while (k < edge.length && edge[k][0] > 0) k++;
  let x = k ? 1 : 0, q = 1;                          //@ top
  if (k > 0 && k < edge.length) {
    x = edge[k][1] - edge[k - 1][1];                 //@ top
    q = edge[k - 1][0] - edge[k][0];                 //@ top
    if (x < 0) { x = 0; q = 1; }
    if (x > q) x = q = 1;
  }
  let worst = Infinity;
  for (let j = 0; j < first.length; j++) {
    worst = Math.min(worst, first[j] * x + second[j] * (q - x));
  }
  const g = gcd(x, q), h = gcd(worst, q);
  return [x / g, q / g, worst / h, q / h];           //@ end
}
` } }],
}
