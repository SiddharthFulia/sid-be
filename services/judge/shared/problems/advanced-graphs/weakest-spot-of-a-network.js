// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const sum = (ropes) => ropes.reduce((s, r) => s + r[2], 0)
function byChance(r, n, count) {
  const ropes = upTo(n - 1).map((i) => [i + 1, r.int(0, i), r.int(1, 1000000)])
  while (ropes.length < count) { const a = r.int(0, n - 1), b = r.int(0, n - 2); ropes.push([a, b < a ? b : b + 1, r.int(1, 1000000)]) }
  return { barrels: n, ropes: r.shuffle(ropes).slice(0, 50000) }
}
function layers(r, n) {
  const wide = Math.min(30, n >> 2) || 1, at = r.shuffle(upTo(n)), layer = (x) => Math.floor(x / wide), middle = layer(n - 1) >> 1, ropes = []
  for (let x = 0; x < n; x++) for (let y = 0; y < x; y++) {
    const d = layer(x) - layer(y)
    if (d > 1 || (d === 1 && x % wide === y % wide && wide > 1 && r.chance(0.2))) continue
    ropes.push([at[x], at[y], d && layer(y) === middle ? r.int(1, 1000) : r.int(500000, 1000000)])
  }
  return { barrels: n, ropes: r.shuffle(ropes) }
}
export default {
  level: 'very hard',
  sections: ['graph-search', 'heaps'],
  call: {
    name: 'weakestSpot',
    takes: {
      barrels: { type: 'int', label: 'Barrels', min: 2, max: 300, most: 7 },
      ropes: { type: 'int[][]', label: 'Ropes (from, to, strength)', min: 0, max: 1000000, least: 0, upTo: 50000, most: 12 },
    },
    gives: 'long',
    valid({ barrels, ropes }) {
      if (ropes.some((r) => r.length !== 3)) return 'Each rope needs two barrels and a strength, such as [0, 3, 5].'
      for (const [a, b, s] of ropes) {
        if (a >= barrels || b >= barrels) return `There is no barrel ${Math.max(a, b)}. With ${barrels} barrels the last one is ${barrels - 1}.`
        if (a === b) return 'A rope has to tie two different barrels.'
        if (s < 1) return 'A rope has a strength of at least 1.'
      }
    },
  },
  examples: [
    { in: { barrels: 7, ropes: [[0, 3, 5], [3, 5, 4], [5, 1, 2], [0, 5, 3], [1, 2, 4], [6, 2, 5], [4, 6, 3], [2, 3, 1], [1, 4, 6], [6, 1, 2]] }, out: 3, why: 'Between 0, 3, 5 and 1, 2, 4, 6 there are only the ropes of strength 2 and 1. To tear off a single barrel takes at least 8.' },
    { in: { barrels: 4, ropes: [[2, 0, 4], [0, 1, 2], [1, 2, 3], [3, 1, 9]] }, out: 5, why: 'Barrel 3 is tied very strongly to 1. So 1 and 3 stay together, and the ropes of strength 2 and 3 break.' },
    { in: { barrels: 5, ropes: [[1, 4, 7], [0, 2, 3], [2, 3, 6], [3, 0, 2]] }, out: 0, why: 'Barrels 1 and 4 drift away by themselves. No rope holds them to the others.' },
  ],
  hidden: [
    { name: 'Two barrels, two ropes', in: { barrels: 2, ropes: [[0, 1, 3], [1, 0, 4]] }, breaks: 'Keeping only one rope for two barrels. Both have to break here, 3 and 4.', catches: ['Keeps only the last rope between two barrels'] },
    { name: 'Nothing is tied', in: { barrels: 3, ropes: [] }, breaks: 'Code that takes at least one rope for granted. Here nothing has to break.' },
    { name: 'Four in a row', in: { barrels: 4, ropes: [[0, 1, 6], [1, 2, 2], [2, 3, 7]] }, breaks: 'Tearing off single barrels only. The thinnest rope is in the middle, with two barrels on each side.', catches: ['Tears off single barrels only', 'Melts the last one into the first'] },
    { name: 'The first and the last stay together', in: { barrels: 4, ropes: [[0, 3, 8], [1, 2, 5], [1, 0, 1], [2, 3, 1]] }, breaks: 'Asking only what holds barrel 0 and the last one together. Here those two are the most strongly tied of all.', catches: ['Looks only between the first and the last barrel'] },
    { name: 'Many thin ropes', in: { barrels: 5, ropes: [[0, 1, 4], [0, 2, 3], [1, 2, 3], [0, 3, 3], [3, 1, 2], [2, 3, 1], [4, 2, 5], [3, 4, 3]] }, breaks: 'Pulling in the barrel with the thickest single rope. What counts is the sum of its ropes to the lump.', catches: ['Pulls in by the thickest single rope'] },
    { name: 'One thick rope, three middling ones', in: { barrels: 4, ropes: [[0, 3, 8], [1, 3, 8], [2, 1, 1], [1, 2, 9], [1, 0, 9]] }, breaks: 'Comparing single ropes. 2 hangs on 1 by ropes of 9 and 1, and that makes 10, more than the 9 of the thickest rope alone.', catches: ['Pulls in by the thickest single rope'] },
    { name: 'The first barrel is loose', in: { barrels: 5, ropes: [[1, 0, 1], [0, 3, 2], [1, 2, 6], [2, 3, 5], [3, 4, 6], [4, 1, 7]] }, breaks: 'Stopping one round too early. Only the last round, with two lumps left, says that barrel 0 hangs on ropes of 1 and 2.' },
    { name: 'The spot shows up late', in: { barrels: 6, ropes: [[0, 1, 2], [1, 2, 9], [0, 2, 1], [3, 4, 9], [4, 5, 8], [5, 3, 7], [3, 0, 7], [0, 5, 2]] }, breaks: 'Stopping after the first round. It only says what the last barrel costs.', catches: ['Stops after the first round'] },
    { name: 'Middle size, by chance', size: 50, make: (r, n) => byChance(r, n, 6 * n), breaks: 'Going through all splits. 50 barrels have more than 500 trillion of them.', catches: ['try-every-split', 'Ropes of a melted barrel get lost'] },
    { name: 'Only two barrels, all the ropes', size: 50000, make: (r, n) => ({ barrels: 2, ropes: upTo(n).map((i) => (i % 2 ? [0, 1, 1000000] : [1, 0, 1000000])) }), want: ({ ropes }) => ropes.length * 1000000, breaks: 'Adding up in 32 bits. 50,000 ropes of strength 1,000,000 hold with 50 billion.', catches: ['Keeps only the last rope between two barrels'] },
    { name: 'As strong as it gets', size: 30, make: (r, n) => ({ barrels: n, ropes: upTo(n).flatMap((a) => upTo(a).flatMap((b) => Array(50).fill([a, b, 1000000]))) }), want: ({ barrels }) => (barrels - 1) * 50000000, breaks: 'Adding up in 32 bits inside. The answer fits, but two lumps of 15 barrels hold with more than 11 billion.', catches: ['try-every-split', 'Keeps only the last rope between two barrels'] },
    { name: 'Largest size, two halves', size: 300, make: (r, n) => layers(r, n), want: ({ ropes }) => sum(ropes.filter((x) => x[2] <= 1000)), breaks: 'Sending a flow to each of the 299 others. Each of them searches hundreds of times, and a search looks at up to 90,000 pairs.', catches: ['try-every-split', 'flow-to-every-other', 'Tears off single barrels only', 'Stops after the first round'] },
    { name: 'Largest size, by chance', size: 300, make: (r, n) => byChance(r, n, 50000), breaks: 'Searching all pairs of barrels for every single step. With 300 barrels n³ is all there is time for.', catches: ['try-every-split', 'flow-to-every-other'] },
  ],
  random(r, n) {
    if (n) return byChance(r, n, 4 * n)
    const barrels = r.int(2, 6), ropes = []
    for (let a = 0; a < barrels; a++) for (let b = a + 1; b < barrels; b++) if (r.chance(barrels > 4 ? 0.6 : 0.8)) ropes.push(r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)])
    if (ropes.length && r.chance(0.3)) { const [a, b] = r.pick(ropes); ropes.push([b, a, r.int(1, 9)]) }
    return { barrels, ropes: r.shuffle(ropes).slice(0, 12) }
  },
  worst: (n) => ({ barrels: n, ropes: upTo(n).flatMap((a) => upTo(a).map((b) => [a, b, 1 + ((a * 7 + b * 13) % 10)])) }),
  approaches: [{ code: { js: `
function weakestSpot(barrels, ropes) {
  const tie = Array.from({ length: barrels }, () => Array(barrels).fill(0));
  for (const [a, b, s] of ropes) {
    tie[a][b] += s;
    tie[b][a] += s;
  }
  let left = Array.from({ length: barrels }, (_, x) => x), best = Infinity;
  while (left.length > 1) {
    const held = [...tie[left[0]]], rest = left.slice(1);   //@ begin
    let before = left[0], last = left[0];
    while (rest.length > 0) {
      let k = 0;
      for (let i = 1; i < rest.length; i++) if (held[rest[i]] > held[rest[k]]) k = i;   //@ pull
      before = last;
      last = rest[k];                                   //@ pull
      rest.splice(k, 1);                                //@ pull
      for (const y of rest) held[y] += tie[last][y];    //@ pull
    }
    if (held[last] < best) best = held[last];           //@ cut best
    for (const y of left) {
      tie[before][y] += tie[last][y];                   //@ melt
      tie[y][before] = tie[before][y];                  //@ melt
    }
    left = left.filter((x) => x !== last);              //@ melt
  }
  return best;                                          //@ end
}
` } }],
}
