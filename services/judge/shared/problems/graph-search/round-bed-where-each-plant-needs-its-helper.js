// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [4, 6, 8, 7, 0, 1, 5, 0, 2, 0]
const renamed = (r, helper) => { const name = r.shuffle(range(0, helper.length)), out = []; helper.forEach((to, i) => { out[name[i]] = name[to] }); return { helper: out } }
const inARow = (k) => range(0, k).map((i) => (i ? i - 1 : 1))
const ring = (k) => range(0, k).map((i) => (i + 1) % k)
export default {
  level: 'very hard',
  sections: ['dp-advanced'],
  call: {
    name: 'mostPlants',
    takes: { helper: { type: 'int[]', label: 'The helper of each plant', min: 0, max: 99999, least: 2, upTo: 100000, most: 10 } },
    gives: 'int',
    valid({ helper }) {
      const n = helper.length, far = helper.findIndex((to) => to >= n), own = helper.findIndex((to, i) => to === i)
      if (far >= 0) return `With ${n} plants the last one is ${n - 1}, so plant ${far} cannot have ${helper[far]} as its helper.`
      if (own >= 0) return `Plant ${own} is its own helper. Every plant needs another one.`
    },
  },
  examples: [
    { in: { helper: FIRST }, out: 6, why: 'The round 3, 7, 0, 4, 2, 8 works. 4 has 0 on its left and 0 has 4 on its right, 2 and 8 have each other, 3 has 7 and 7 has 0. Plants 1, 5 and 6 could only stand in a bed of their own.' },
    { in: { helper: [3, 3, 1, 5, 6, 2, 4] }, out: 4, why: '1, 3, 5 and 2 need one another all the way round. 4 and 6 want each other as well, but nobody can stand between those four, so the round of four is the best.' },
    { in: { helper: [1, 0, 1] }, out: 3, why: 'In the round 0, 1, 2 everybody stands beside everybody, and 1 may help two plants at once.' },
  ],
  hidden: [
    { name: 'Two plants', in: { helper: [1, 0] }, breaks: 'Counting only rounds of three or more. Two plants stand beside each other, and that is a whole bed.' },
    { name: 'Two pairs', in: { helper: [3, 2, 1, 0] }, breaks: 'Choosing the best pair. A pair does not mind who stands on its far sides, so both fit into one bed.', catches: ['Takes only the best pair', 'Looks only for the longest ring'] },
    { name: 'A row on both sides', in: { helper: [1, 0, 0, 1, 2] }, breaks: 'Counting a pair as two plants. Here 4, 2, 0, 1, 3 stand in one row, each with its helper beside it.', catches: ['Counts a pair as two', 'Looks only for the longest ring'] },
    { name: 'A fork in the row', in: { helper: [1, 0, 1, 2, 2, 4] }, breaks: 'Adding up all plants behind 1. At 2 the row forks, 3 on one side, 4 and 5 on the other, and just one branch can go on.', catches: ['Seats the whole group of a pair'] },
    { name: 'Ring with a tail', in: { helper: [1, 3, 1, 4, 0, 2] }, breaks: 'Hanging plants onto a ring of four. 2 would have to stand beside 1, but 0 and 3 stand there, and both places are needed.', catches: ['Adds a tail to the ring'] },
    { name: 'A ring and a pair', in: { helper: [4, 3, 0, 1, 2] }, breaks: 'Putting a pair into the same bed as a ring. Wherever it goes, it stands between two plants that need each other.', catches: ['Puts the ring beside the pairs'] },
    { name: 'Two rings', in: { helper: [1, 2, 3, 0, 5, 6, 4] }, breaks: 'Adding up rings. Each of the two fills a bed of its own, so the larger one is the answer.', catches: ['Adds up all rings'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Trying all rows. Behind every pair any other plant may follow, and there are more than 12,000 pairs here.', catches: ['plant-and-try', 'Takes only the best pair', 'Counts a pair as two', 'Seats the whole group of a pair'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => renamed(r, inARow(n)), want: ({ helper }) => helper.length, breaks: 'Following the arrows from every plant: 5 billion steps, because all of them run down the same long row to its end.', catches: ['plant-and-try', 'follow-from-each', 'Looks only for the longest ring'] },
    { name: 'Largest size, one ring', size: 100000, make: (r, n) => renamed(r, ring(n)), want: ({ helper }) => helper.length, breaks: 'Going round the whole ring once for each of its plants. That is 10 billion steps for a single ring.', catches: ['plant-and-try', 'follow-from-each'] },
    { name: 'Largest size, pairs only', size: 100000, make: (r, n) => renamed(r, range(0, n).map((i) => (i === n - 1 && n % 2 ? 0 : i ^ 1))), want: ({ helper }) => helper.length, breaks: 'Looking for one best group. All 50,000 pairs go into the same bed, in any order.', catches: ['plant-and-try', 'Takes only the best pair', 'Looks only for the longest ring'] },
    { name: 'Largest size, one helps nearly all', size: 100000, make: (r, n) => renamed(r, range(0, n).map((i) => (i ? 0 : 1))), want: () => 3, breaks: 'Counting everybody who needs the same plant. It has two places beside it, and one of them goes to its own helper.', catches: ['plant-and-try', 'Seats the whole group of a pair'] },
    { name: 'Largest size, rings of three', size: 100000, make: (r, n) => renamed(r, range(0, n).map((i) => (i >= n - (n % 3) ? (n % 3 === 2 ? (i === n - 1 ? i - 1 : i + 1) : 0) : i % 3 === 2 ? i - 2 : i + 1))), want: () => 3, breaks: 'Adding up rings. There are 33,333 of them, and each one makes a bed of its own with three plants.', catches: ['plant-and-try', 'Adds up all rings'] },
    { name: 'Largest size, half ring, half tail', size: 100000, make: (r, n, k = Math.max(3, n >> 1)) => renamed(r, range(0, n).map((i) => (i < k ? (i + 1) % k : i === k ? 0 : i - 1))), want: ({ helper }) => helper.length >> 1, breaks: 'Adding the tail to the ring. It is as long as the ring, but both places beside each plant of a ring are taken.', catches: ['plant-and-try', 'follow-from-each', 'Adds a tail to the ring'] },
    { name: 'Largest size, a ring or the pairs', size: 100000, make: (r, n, k = (n >> 1) + 1) => renamed(r, range(0, n).map((i) => (i < k ? (i + 1) % k : i === n - 1 && (n - k) % 2 ? k : k + ((i - k) ^ 1)))), want: ({ helper }) => (helper.length >> 1) + 1, breaks: 'Adding both kinds of beds. The ring has 50,001 plants and the pairs 49,999, and only one of the two can be had.', catches: ['plant-and-try', 'follow-from-each', 'Puts the ring beside the pairs'] },
  ],
  random(r, n = r.int(2, 8)) {
    const helper = range(0, n).map((i) => { const to = r.int(0, n - 2); return to < i ? to : to + 1 }), name = r.shuffle(range(0, n))
    if (n > 5 && n < 9 && r.chance(0.4)) return renamed(r, range(0, n).map((i) => (i === 2 ? 0 : i === n - 1 ? 3 : i + 1)))
    for (let k = n > 8 ? n >> 3 : r.int(0, n >> 1); k > 0; k--) { helper[name[2 * k - 1]] = name[2 * k - 2]; helper[name[2 * k - 2]] = name[2 * k - 1] }
    return { helper }
  },
  worst: (n) => ({ helper: inARow(n) }),
  approaches: [{ code: { js: `
function mostPlants(helper) {
  const n = helper.length, needed = Array(n).fill(0), tail = Array(n).fill(1);
  for (const to of helper) needed[to]++;
  const free = [];
  for (let x = 0; x < n; x++) if (needed[x] === 0) free.push(x);    //@ begin
  for (const x of free) {
    const to = helper[x];                              //@ cut
    tail[to] = Math.max(tail[to], tail[x] + 1);        //@ cut
    needed[to]--;                                      //@ cut
    if (needed[to] === 0) free.push(to);               //@ next
  }
  let ring = 0, pairs = 0;
  for (let x = 0; x < n; x++) {
    let size = 0;
    for (let y = x; needed[y] > 0; y = helper[y]) {
      needed[y] = 0;                                   //@ round
      size++;                                          //@ round
    }
    if (size === 2) pairs += tail[x] + tail[helper[x]];    //@ pair
    else if (size > 2) ring = Math.max(ring, size);    //@ ring
  }
  return Math.max(ring, pairs);                        //@ end
}
` } }],
}
