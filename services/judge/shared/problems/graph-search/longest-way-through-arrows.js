// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const things = (n) => Array.from({ length: n }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nextOf = (n, offers) => { const next = things(n).map(() => []); for (const [a, b] of offers) next[a].push(b); return next }
const runsInCircle = (n, offers) => {
  const next = nextOf(n, offers), into = Array(n).fill(0)
  for (const [, b] of offers) into[b]++
  const free = things(n).filter((x) => !into[x])
  for (const x of free) for (const y of next[x]) if (--into[y] === 0) free.push(y)
  return free.length < n
}
export default {
  level: 'medium',
  call: {
    name: 'mostSwaps',
    takes: {
      n: { type: 'int', label: 'Things', min: 1, max: 100000, most: 8 },
      offers: { type: 'int[][]', label: 'Offers (give, get)', min: 0, max: 99999, least: 0, upTo: 100000, most: 11 },
    },
    gives: 'int',
    valid({ n, offers }) {
      if (offers.some((o) => o.length !== 2)) return 'Each offer needs two things, such as [0, 3].'
      const far = offers.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no thing ${far}. With ${n} things the last one is ${n - 1}.`
      if (runsInCircle(n, offers)) return 'With these offers a chain of swaps can lead back to where it began. The task says that does not happen.'
    },
  },
  examples: [
    { in: { n: 6, offers: [[5, 4], [1, 5], [3, 1], [0, 3], [0, 5], [2, 1], [0, 1]] }, out: 4, why: 'Begin with 0 and swap it for 3, 1, 5 and 4. That is 4 swaps. Whoever swaps 0 for 5 at once is finished after 2.' },
    { in: { n: 5, offers: [[2, 0], [2, 3], [1, 4], [2, 4]] }, out: 1, why: 'Nobody wants 0, 3 or 4, so after one swap it is over, whatever you begin with.' },
    { in: { n: 4, offers: [] }, out: 0, why: 'Without offers there is nothing to swap.' },
  ],
  cases: [
    { name: 'One thing', in: { n: 1, offers: [] } },
    { name: 'One offer', in: { n: 2, offers: [[1, 0]] } },
    { name: 'One long chain, listed backwards', in: { n: 7, offers: [[5, 6], [4, 5], [3, 4], [2, 3], [1, 2], [0, 1]] } },
    { name: 'The long chain does not begin with 0', in: { n: 7, offers: [[0, 6], [3, 5], [5, 1], [1, 2], [2, 4]] } },
    { name: 'A shortcut past every thing', in: { n: 6, offers: [[0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] } },
    { name: 'Forks one after the other', in: { n: 7, offers: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6]] } },
    { name: 'The same offer twice', in: { n: 3, offers: [[2, 1], [2, 1], [1, 0]] } },
    { name: 'Two separate markets', in: { n: 8, offers: [[0, 1], [1, 2], [6, 5], [5, 4], [4, 3], [6, 3]] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 8)) {
    // Offers lead from right to left in a hidden order
    const order = r.shuffle(things(n)), m = n < 2 ? 0 : n > 8 ? n : r.int(0, 11), near = n > 8 ? 60 : 8
    return { n, offers: r.list(m, () => { const i = r.int(1, n - 1); return [order[i], order[r.int(Math.max(0, i - near), i - 1)]] }) }
  },
  worst(n) {
    const long = Math.min(n, 4000), offers = []
    for (let i = long - 1; i > 0; i--) offers.push([i - 1, i])
    for (let i = long; i < n; i++) offers.push([long - 1 - (i % 9 === 0 ? 1 : 0), i])
    while (offers.length < n) offers.push([0, long - 1])
    return { n, offers }
  },
  approaches: [{ code: { js: `
function mostSwaps(n, offers) {
  const wantedBy = Array.from({ length: n }, () => []);
  const stillOpen = Array(n).fill(0);                //@ count
  for (const [a, b] of offers) {
    wantedBy[a].push(b);
    stillOpen[b]++;                                  //@ count
  }

  const swaps = Array(n).fill(0), ready = [];
  for (let x = 0; x < n; x++) if (stillOpen[x] === 0) ready.push(x);   //@ ready
  let best = 0;
  for (const thing of ready) {                       //@ take
    best = Math.max(best, swaps[thing]);
    for (const other of wantedBy[thing]) {
      swaps[other] = Math.max(swaps[other], swaps[thing] + 1);         //@ hand
      stillOpen[other]--;                            //@ hand
      if (stillOpen[other] === 0) ready.push(other);
    }
  }
  return best;                                       //@ end
}
` } }],
}
