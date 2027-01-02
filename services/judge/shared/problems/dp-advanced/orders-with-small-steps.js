// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOD = 1000000007
const someHeights = (r, n, top) => { const all = range(0, top + 1); for (let i = 0; i < n; i++) { const j = r.int(i, top); [all[i], all[j]] = [all[j], all[i]] } return all.slice(0, n) }
const factorial = (n) => { let all = 1n; for (let i = 2; i <= n; i++) all = (all * BigInt(i)) % BigInt(MOD); return Number(all) }
export default {
  level: 'very hard',
  sections: ['sorting', 'dp-sequences'],
  call: {
    name: 'countOrders',
    takes: {
      heights: { type: 'int[]', label: 'Heights of the shelves', min: 0, max: 1000, least: 1, upTo: 100, most: 5 },
      limit: { type: 'int', label: 'Centimetres in all', min: 0, max: 500, most: 14 },
    },
    gives: 'int',
    valid: ({ heights }) => (new Set(heights).size === heights.length ? undefined : 'No two shelves may be equally high.'),
  },
  examples: [
    { in: { heights: [4, 1, 5, 2], limit: 6 }, out: 8, why: 'Going only up or only down takes 4 cm. Four orders take 5 cm, such as 5, 4, 1, 2. Two take 6 cm: 2, 1, 5, 4 and the same backwards.' },
    { in: { heights: [3, 9, 7], limit: 9 }, out: 4, why: '3, 7, 9 and 9, 7, 3 take 6 cm. 3, 9, 7 and 7, 9, 3 take 8. The other two begin or end with 9 or 7 and take 10.' },
    { in: { heights: [12, 2], limit: 9 }, out: 0, why: 'The two shelves are 10 cm apart, and that is too far in both directions.' },
    { in: { heights: [6], limit: 0 }, out: 1, why: 'With one shelf the arm does not move at all.' },
  ],
  hidden: [
    { name: 'One shelf at the very top', in: { heights: [1000], limit: 500 }, breaks: 'A single shelf is the beginning and the end at the same time. A count that wants two fixed ends finds no order here.' },
    { name: 'Two shelves, just enough', in: { heights: [8, 3], limit: 5 }, breaks: 'Counting the way back to the first box. The arm stops at the last one, so 5 cm are enough.', catches: ['Pays for the way back to the first box', 'Counts an order and its reverse only once'] },
    { name: 'Two shelves, one centimetre short', in: { heights: [3, 8], limit: 4 }, breaks: 'Comparing with < or ≤ at the wrong place. 5 cm are needed, and only 4 are there.' },
    { name: 'Five shelves, no limit', in: { heights: [3, 1, 5, 2, 4], limit: 30 }, breaks: 'Joining two pieces without choosing which ones. With three pieces there are two neighbouring pairs, and all 120 orders are only found with that.', catches: ['Joins two pieces in one way only', 'Counts only what uses up the limit'] },
    { name: 'Only straight up or down', in: { heights: [10, 2, 7, 4, 15], limit: 13 }, breaks: 'Looking only at where the arm begins and ends. Every detour in between is too much here.', catches: ['Looks only at the first and the last shelf', 'Pays for the way back to the first box'] },
    { name: 'Two groups far apart', in: { heights: [101, 3, 102, 1, 2, 100], limit: 106 }, breaks: 'A gap that is not multiplied by the number of loose ends. Crossing the gap of 97 cm more than once is not possible.', catches: ['Looks only at the first and the last shelf', 'Pays for the way back to the first box', 'Counts an order and its reverse only once'] },
    { name: 'Seven shelves, half the orders', in: { heights: [6, 0, 9, 4, 13, 1, 11], limit: 34 }, breaks: 'A small slip in one of the five ways to place a shelf. Here all of them are needed.', catches: ['Joins two pieces in one way only', 'Counts only what uses up the limit', 'Looks only at the first and the last shelf'] },
    { name: 'Thirteen shelves, any order', size: 13, make: (r, n) => ({ heights: r.shuffle(range(1, Math.min(13, n) + 1)), limit: 85 }), want: ({ heights }) => factorial(heights.length), breaks: 'Trying the orders one after the other. There are 6 billion, and all of them fit.', catches: ['try-every-order', 'Joins two pieces in one way only', 'Counts only what uses up the limit'], near: ['who-has-been-visited: python'] },
    { name: 'Twenty-five shelves, any order', size: 25, make: (r, n) => ({ heights: r.shuffle(range(1, Math.min(25, n) + 1)), limit: 500 }), want: ({ heights }) => factorial(heights.length), breaks: 'A table with a row for each set of shelves. 33 million sets, 25 last shelves for each and 500 centimetres fit into no memory.', catches: ['try-every-order', 'who-has-been-visited', 'Joins two pieces in one way only'] },
    { name: 'Most shelves, one above the other', size: 100, make: (r, n) => ({ heights: r.shuffle(range(0, n)), limit: 500 }), breaks: 'The sets again, in the case with the most pieces at a time: the gaps are as small as they can be.', catches: ['try-every-order', 'who-has-been-visited'] },
    { name: 'Most shelves, by chance', size: 100, make: 'random', breaks: 'Any table over the shelves that have been visited, and sums that go beyond 32 bits before the remainder is taken.', catches: ['try-every-order', 'who-has-been-visited'] },
    { name: 'Most shelves, not a centimetre to spare', size: 100, make: (r, n) => ({ heights: r.shuffle(range(0, n).map((i) => 5 * i + (i === n - 1 ? 5 : 0))), limit: Math.min(500, 5 * n) }), want: () => 2, breaks: 'A route that turns round at a loose end and gets it for nothing. Only straight up and straight down are left.', catches: ['who-has-been-visited', 'Pays for the way back to the first box'], near: ['try-every-order'] },
    { name: 'The highest shelf is out of reach', size: 100, make: (r, n) => ({ heights: r.shuffle([...range(0, n - 1), 1000]), limit: 500 }), want: () => 0, breaks: 'A cost that is larger than the table is wide. Going up to 1,000 cm takes more than is there.', catches: ['who-has-been-visited', 'Looks only at the first and the last shelf'], near: ['try-every-order'] },
  ],
  random: (r, n) => (n ? { heights: someHeights(r, Math.min(100, n), Math.min(1000, 4 * n)), limit: 500 } : { heights: someHeights(r, r.int(1, 5), r.pick([5, 7, 9])), limit: r.int(0, 14) }),
  worst: (n) => ({ heights: range(0, Math.min(100, n)).map((i) => (i * 37) % 101), limit: 500 }),
  approaches: [{ code: { js: `
function countOrders(heights, limit) {
  const h = heights.slice().sort((a, b) => a - b), n = h.length;   //@ sort
  if (n === 1) return 1;                       //@ one
  const table = () => Array.from({ length: n + 2 }, () => [null, null, null]);
  let ways = table();
  ways[0][0] = new Array(limit + 1).fill(0);
  ways[0][0][0] = 1;                           //@ empty
  for (let i = 0; i < n; i++) {
    const gap = i ? h[i] - h[i - 1] : 0, later = table();
    for (let pieces = 0; pieces <= i; pieces++) {
      for (let ends = 0; ends <= 2; ends++) {
        const row = ways[pieces][ends];
        if (!row) continue;
        const loose = 2 * pieces - ends, rise = gap * loose;   //@ rise
        if (rise > limit) continue;
        const add = (p, e, times) => {
          if (times <= 0) return;
          if (!later[p][e]) later[p][e] = new Array(limit + 1).fill(0);
          const to = later[p][e];
          for (let way = rise; way <= limit; way++) to[way] += times * row[way - rise];
        };
        add(pieces + 1, ends, pieces + 1 - ends);   //@ place
        add(pieces + 1, ends + 1, 2 - ends);        //@ place
        add(pieces, ends, loose);                   //@ place
        add(pieces, ends + 1, pieces ? 2 - ends : 0);   //@ place
        add(pieces - 1, ends, pieces - 1);          //@ place
      }
    }
    for (const row of later.flat()) {
      if (row) for (let way = 0; way <= limit; way++) row[way] %= 1000000007;
    }
    ways = later;
  }
  const done = ways[1][2] || [];
  return done.reduce((total, count) => (total + count) % 1000000007, 0);   //@ end
}
` } }],
}
