// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 4], [1, 2, 3], [3, 2, 2], [0, 3, 8], [1, 4, 6], [4, 2, 1]]
export default {
  level: 'very hard',
  time: 1500,
  sections: ['offline-methods', 'dp-advanced'],
  call: {
    name: 'sumsWithoutOneTown',
    takes: {
      n: { type: 'int', label: 'Towns', min: 1, max: 240, most: 6 },
      roads: { type: 'int[][]', label: 'Roads (two towns, length)', min: 0, max: 10000, least: 0, upTo: 28680, most: 9 },
    },
    gives: 'long[]',
    valid({ n, roads }) {
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two towns and a length, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no town ${Math.max(road[0], road[1])}. With ${n} towns the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from town ${road[0]} to itself.`
        if (road[2] < 1) return 'A road is at least 1 long.'
      }
    },
  },
  examples: [
    { in: { n: 5, roads: FIRST }, out: [18, 35, 58, 27, 29], why: 'Without town 2 the roads 0-1, 0-3 and 1-4 are left. 0-1 is 4, 0-3 is 8, 0-4 is 10, 1-3 is 12, 1-4 is 6 and 3-4 is 18. Together that makes 58. Without town 0 nobody needs a way round, and the sum is only 18.' },
    { in: { n: 4, roads: [[0, 3, 5], [3, 1, 2], [2, 3, 4], [0, 1, 9]] }, out: [12, 18, 14, 7], why: 'Without town 3 only the road from 0 to 1 is left. It counts 9, and the two pairs with town 2 count -1 each: 7.' },
    { in: { n: 5, roads: [[0, 1, 2], [3, 2, 6], [1, 0, 5]] }, out: [1, 1, -3, -3, 4], why: 'Two roads join 0 and 1, and the shorter one counts. Without town 4 the pairs 0-1 and 2-3 have 2 and 6, and the other four have no way: 2 + 6 - 4 = 4.' },
  ],
  hidden: [
    { name: 'One town', in: { n: 1, roads: [] }, breaks: 'Halving a single town for ever. There is no pair at all, so the sum is 0.' },
    { name: 'Two towns', in: { n: 2, roads: [[1, 0, 7]] }, breaks: 'Counting the pair with the closed town. There is no pair of two other towns, so both sums are 0.', catches: ['Counts the closed town as well'] },
    { name: 'All roads meet in one town', in: { n: 5, roads: [[2, 0, 1], [1, 2, 3], [2, 4, 5], [3, 2, 2]] }, breaks: 'Leaving out pairs without a way. Without town 2 all six pairs count -1.', catches: ['Says 0 if there is no way'] },
    { name: 'The longer road comes last', in: { n: 4, roads: [[0, 1, 2], [1, 3, 4], [3, 1, 9], [1, 0, 8], [2, 3, 5]] }, breaks: 'Writing each road into the table without a look at what is there already.', catches: ['Takes the last road between two towns'] },
    { name: 'A ring of six', in: { n: 6, roads: [[0, 1, 1], [1, 2, 2], [2, 3, 3], [3, 4, 4], [4, 5, 5], [5, 0, 6]] }, breaks: 'Calling a pair lost when its shortest way is closed. On a ring there is always the other way round.', catches: ['Finds no way round'] },
    { name: 'A shortcut through each town', in: { n: 6, roads: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [0, 2, 9], [1, 3, 9], [2, 4, 9], [3, 5, 9]] }, breaks: 'Going on with a table in which the closed town was opened before. Each half needs a copy of its own.', catches: ['Uses one table for both halves'] },
    { name: 'The last town of a half', in: { n: 4, roads: [[3, 0, 1], [3, 1, 1], [3, 2, 1], [0, 1, 50], [1, 2, 50]] }, breaks: 'Opening the towns from `mid` to `hi` without the last one. Town 3 is on all short ways.', catches: ['Forgets the last town of a half'] },
    { name: 'Every pair has a road', size: 240, make: 'random', breaks: 'Filling a new table for each town. That is a fourth power.', catches: ['anew: js, python'], near: ['anew: java, cpp'] },
    { name: 'Few roads', size: 240, make: (r, n) => ({ n, roads: [...range(1, n).map((v) => [v, r.int(Math.max(0, v - 9), v - 1), r.int(1, 10000)]), ...range(0, n).map((v) => [v, (v + r.int(1, n - 1)) % n, r.int(5000, 10000)])] }), breaks: 'Filling a new table for each town. With few roads a table takes nearly as long as with many.', catches: ['anew: js, python'], near: ['anew: java, cpp'] },
    { name: 'A chain of long roads', size: 240, make: (r, n) => ({ n, roads: r.shuffle(range(1, n).map((v) => [v - 1, v, 10000])) }), want: ({ n }) => range(0, n).map((t) => { const all = (m) => ((m * (m * m - 1)) / 6) * 10000, left = t, right = n - 1 - t; return all(left) + all(right) - left * right }), breaks: 'Adding up in 32 bits. Without an end of the chain the sum is 22,752,800,000.', catches: ['anew: js, python', 'Adds up in 32 bits'], near: ['anew: java, cpp'] },
    { name: 'A large ring', size: 240, make: (r, n) => ({ n, roads: range(0, n).map((v) => [(v * 7 + 7) % n, (v * 7) % n, 10000]).filter((x) => x[0] !== x[1]) }), breaks: 'Calling pairs lost that only have to go round the other way. The way round has up to 238 roads.', catches: ['anew: js, python', 'Adds up in 32 bits'], near: ['anew: java, cpp'] },
    { name: 'Two halves that never meet', size: 240, make: (r, n) => { const half = n >> 1, side = (from, to) => range(from + 1, to).flatMap((v) => [[v, r.int(from, v - 1), r.int(9000, 10000)], [v, from + ((v - from) >> 1), r.int(9000, 10000)]]); return { n, roads: [...side(0, half), ...side(half, n)] } }, breaks: 'Leaving out the pairs without a way. More than 14,000 pairs count -1 here.', catches: ['anew: js, python', 'Says 0 if there is no way'], near: ['anew: java, cpp'] },
  ],
  random(r, n) {
    if (n) return { n, roads: range(1, n).flatMap((a) => range(0, a).map((b) => (r.chance(0.5) ? [a, b, r.int(1, 10000)] : [b, a, r.int(1, 10000)]))) }
    const few = r.int(3, 6), all = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(2, 9))
    return { n: few, roads: all.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 20)] : [b, a, r.int(1, 20)])) }
  },
  worst: (n) => ({ n, roads: range(1, n).flatMap((v) => [[v - 1, v, 1 + (v % 9)], [v, v >> 1, 5 + (v % 7)]]).filter((x) => x[0] !== x[1]) }),
  approaches: [{ code: { js: `
const FAR = 1e9;

// A copy of the table in which the towns from first to last - 1 are open as well
function openTowns(old, first, last) {
  const n = old.length, table = old.map((row) => row.slice());           //@ open
  for (let k = first; k < last; k++) {               //@ open
    const way = new Int32Array(n);
    for (let b = 0; b < n; b++) way[b] = b < k ? table[k][b] : b > k ? table[b][k] : 0;
    for (let a = 0; a < n; a++) {
      const row = table[a], x = way[a];
      if (x === FAR) continue;
      for (let b = 0; b < a; b++) {
        if (x + way[b] < row[b]) row[b] = x + way[b];
      }
    }
  }
  return table;                                      //@ open
}

function sumsWithoutOneTown(n, roads) {
  // Row a keeps the lengths to the towns below a: both directions are alike
  const table = Array.from({ length: n }, (_, a) => new Int32Array(a).fill(FAR));  //@ begin
  for (const [a, b, length] of roads) {              //@ begin
    const row = table[Math.max(a, b)], low = Math.min(a, b);
    row[low] = Math.min(row[low], length);
  }

  const answer = Array(n).fill(0);                   //@ begin
  const halve = (table, lo, hi) => {
    if (hi - lo === 1) {
      for (let a = 0; a < n; a++) {                  //@ leaf
        for (let b = 0; b < a; b++) {
          if (a !== lo && b !== lo) answer[lo] += table[a][b] < FAR ? table[a][b] : -1;
        }
      }
      return;
    }
    const mid = (lo + hi) >> 1;
    halve(openTowns(table, mid, hi), lo, mid);       //@ left
    halve(openTowns(table, lo, mid), mid, hi);       //@ right
  };
  halve(table, 0, n);
  return answer;                                     //@ end
}
` } }],
}
