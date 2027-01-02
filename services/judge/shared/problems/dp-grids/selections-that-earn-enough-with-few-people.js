// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const M = 1000000007
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const list = (places, tone = {}) => ({ rows: [0, 1].map((f) => places.map((p) => p[f])), top: upTo(places.length), left: ['scouts', 'euros'], tone: Object.fromEntries(Object.entries(tone).map(([name, ids]) => [name, ids.flatMap((i) => [[0, i], [1, i]])])) })
const allButPoor = ({ places, goal }) => {
  const exact = [1, ...Array(Math.max(0, goal - 1)).fill(0)]
  let all = 1
  for (const [, euros] of places) {
    all = (2 * all) % M
    for (let e = goal - 1; e >= euros; e--) exact[e] = (exact[e] + exact[e - euros]) % M
  }
  return goal ? (((all - exact.reduce((a, b) => (a + b) % M)) % M) + M) % M : all
}
export default {
  level: 'hard',
  call: {
    name: 'countSelections',
    takes: {
      places: { type: 'int[][]', label: 'Places [scouts, euros]', min: 0, max: 5000, least: 1, upTo: 100, most: 5, width: 2 },
      scouts: { type: 'int', label: 'Number of scouts', min: 1, max: 100, most: 6 },
      goal: { type: 'int', label: 'Price of the tent', min: 0, max: 100, most: 7 },
    },
    gives: 'int',
    valid: ({ places }) => (places.some(([need]) => need < 1 || need > 100) ? 'Each place needs 1 to 100 scouts.' : undefined),
  },
  examples: [
    { in: { places: [[2, 3], [1, 2], [3, 6], [1, 2]], scouts: 5, goal: 5 }, out: 8, why: 'The third place earns 6 euros on its own. The two other scouts can stay at home, go to the first place, or to one or both of the small ones: 5 selections. Without the third place there are 3 more: the first one with one or both of the small ones.' },
    { in: { places: [[1, 4], [2, 0]], scouts: 2, goal: 0 }, out: 3, why: 'The tent is free, so any selection is enough, also the empty one. Only both places together would take three scouts.' },
    { in: { places: [[3, 9], [1, 1]], scouts: 2, goal: 3 }, out: 0, why: 'The first place would earn enough, but it takes three scouts. The other one earns only 1 euro.' },
  ],
  hidden: [
    { name: 'The tent is free', in: { places: [[1, 2], [2, 1], [1, 0]], scouts: 3, goal: 0 }, breaks: 'Forgetting the empty selection. Nothing has to be earned, so staying at home is allowed too.', catches: ['Leaves out the empty selection'] },
    { name: 'Far more than enough', in: { places: [[1, 5000], [2, 3]], scouts: 2, goal: 4 }, breaks: 'Stepping 5,000 columns to the left in a table with five columns. Such a place leaves nothing to earn, so the first column is meant.', catches: ['Counts only the exact price'] },
    { name: 'Too few hands', in: { places: [[2, 9], [3, 9]], scouts: 1, goal: 1 }, breaks: 'Looking only at the money. Each place earns enough, but none can be visited.' },
    { name: 'The money is never enough', in: { places: [[1, 2], [1, 3], [1, 1]], scouts: 3, goal: 7 }, breaks: 'Counting the best selection even if it is too poor. All three places together earn 6 euros.' },
    { name: 'One place and many scouts', in: { places: [[1, 2]], scouts: 6, goal: 4 }, breaks: 'Going through the scouts from the small end. The place then finds itself in the table and is visited again and again.', catches: ['Goes through the scouts from the front'] },
    { name: 'Somebody stays at home', in: { places: [[2, 5], [3, 5]], scouts: 4, goal: 5 }, breaks: 'Wanting work for every scout. No selection takes exactly four of them, but each place alone is fine.', catches: ['Wants work for every scout'] },
    { name: 'Four places alike', in: { places: [[1, 1], [1, 1], [1, 1], [1, 1]], scouts: 3, goal: 2 }, breaks: 'Remembering only which sums are possible and not how often. Any two or three of the four will do, and that makes 6 + 4.', catches: ['Counts sums and not selections'] },
    { name: 'Places that earn nothing', in: { places: [[1, 0], [2, 0], [1, 3]], scouts: 4, goal: 3 }, breaks: 'Leaving out places without money. They take scouts and change the selection, so they double the number.' },
    { name: 'Largest size, by chance', size: 100, make: 'random', breaks: 'A table with a column for every sum. It grows to hundreds of thousands of columns.', catches: ['every-selection', 'exact-sums', 'Forgets the remainder'] },
    { name: 'Largest size, one scout each', size: 100, make: (r, n) => ({ places: r.list(n, (i) => [1, i ? r.int(0, r.pick([3, 40, 5000])) : 5000]), scouts: 100, goal: 100 }), want: allButPoor, breaks: 'Keeping all sums apart. Hundred scouts can visit everything, so almost every one of the 2¹⁰⁰ selections earns enough.', catches: ['every-selection', 'exact-sums', 'Forgets the remainder'] },
    { name: 'Largest size, half of the scouts each', size: 100, make: (r, n) => ({ places: r.list(n, () => [50, 5000]), scouts: 100, goal: 100 }), want: ({ places: { length: n } }) => n + (n * (n - 1)) / 2, breaks: 'Counting pairs only, or single places only. One place is enough, and two are possible.', catches: ['Wants work for every scout', 'Counts only the exact price'] },
    { name: 'Largest size, 10 euros each', size: 100, make: (r, n) => ({ places: r.list(n, () => [1, 10]), scouts: 100, goal: 100 }), want: allButPoor, breaks: 'Adding up without remainders. The number has 31 digits, and JavaScript keeps only about 16 of them.', catches: ['every-selection', 'Forgets the remainder'] },
    { name: 'Largest size, every euro counts', size: 100, make: (r, n) => ({ places: r.list(n, () => [1, 1]), scouts: 100, goal: 100 }), breaks: 'A limit that is off by one. With 100 places of 1 euro each only the selection of all of them is enough.', catches: ['every-selection'] },
  ],
  random: (r, n) => (n
    ? { places: r.list(n, () => [r.int(1, r.pick([3, 3, 3, 100])), r.int(0, r.pick([5, 100, 5000]))]), scouts: 100, goal: 100 }
    : { places: r.list(r.int(1, 5), () => [r.int(1, 3), r.int(0, 5)]), scouts: r.int(1, 6), goal: r.int(0, 7) }),
  worst: (n) => ({ places: upTo(n).map((i) => [1, (i * 37) % 5001]), scouts: 100, goal: 100 }),
  approaches: [{ code: { js: `
function countSelections(places, scouts, goal) {
  const ways = [];
  for (let h = 0; h <= scouts; h++) {
    ways.push(new Array(goal + 1).fill(0));
    ways[h][0] = 1;                                        //@ begin
  }
  for (const [need, euros] of places) {                    //@ place
    for (let h = scouts; h >= need; h--) {
      for (let e = 0; e <= goal; e++) {
        ways[h][e] = (ways[h][e] + ways[h - need][Math.max(0, e - euros)]) % 1000000007;   //@ add
      }
    }
  }
  return ways[scouts][goal];                               //@ end
}
` } }],
}
