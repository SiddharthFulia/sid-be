// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const pairsOf = (n) => (n * (n - 1)) / 2
const common = (a, b) => (b ? common(b, a % b) : a)
const lowest = (a, b) => [a / common(a, b), b / common(a, b)]
const jugsOf = (n) => (n === 1 ? '1 pair' : `${n} pairs`)
const different = (r, n, top) => { const seen = new Set(); while (seen.size < Math.min(n, top)) seen.add(r.int(1, top)); return [...seen].sort((a, b) => a - b) }
export default {
  level: 'hard',
  sections: ['two-pointers', 'number-theory'],
  call: {
    name: 'fillLevel',
    takes: {
      jugs: { type: 'int[]', label: 'Sizes of the jugs', min: 1, max: 1000000, least: 2, upTo: 20000, most: 6 },
      k: { type: 'int', label: 'Level asked for', min: 1, max: 199990000, most: 15 },
    },
    gives: 'int[]',
    valid({ jugs, k }) {
      if (jugs.some((x, i) => i && x <= jugs[i - 1])) return 'The jugs have to be in rising order, and no two may be equal.'
      if (k > pairsOf(jugs.length)) return `So many jugs make only ${jugsOf(pairsOf(jugs.length))}.`
    },
  },
  examples: [
    { in: { jugs: [12, 18, 20, 30, 50], k: 8 }, out: [2, 3], why: 'The levels are 6/25, 9/25, 2/5, 2/5, 3/5, 3/5, 3/5, 2/3, 2/3 and 9/10. Number 8 comes from 12 poured into 18, which fills 2/3.' },
    { in: { jugs: [14, 21, 35, 40], k: 4 }, out: [3, 5], why: 'Lower than that are 14/40 = 7/20, 14/35 = 2/5 and 21/40. Then comes 21/35 = 3/5.' },
    { in: { jugs: [8, 20], k: 1 }, out: [2, 5], why: 'Two jugs make a single pair, and 8/20 is 2/5 in lowest terms.' },
  ],
  hidden: [
    { name: 'Each jug twice as large', in: { jugs: [3, 6, 12, 24, 48], k: 5 }, breaks: 'Counting equal levels once. 1/4 comes three times here, as numbers 4, 5 and 6.', catches: ['Counts equal levels once', 'Gives the two jugs as they stand'] },
    { name: 'A spoon and a tank', in: { jugs: [1, 2, 3, 1000000], k: 1 }, breaks: 'A lower end that is too high. One part in a million is a level like any other.', catches: ['Counts from the fullest jug'] },
    { name: 'Almost full, with a tank last', in: { jugs: [1, 2, 3, 1000000], k: 6 }, breaks: 'Keeping the last pair of the walk. The tank comes last, but 2/3 is higher than anything that the tank reaches.', catches: ['Keeps the last pair of the walk'] },
    { name: 'Five tanks of nearly the same size', in: { jugs: [999996, 999997, 999998, 999999, 1000000], k: 8 }, breaks: 'Stopping too early. Numbers 7 to 10 differ only in the twelfth decimal.', catches: ['Halves only 20 times'] },
    { name: 'Four large tanks', in: { jugs: [200000, 300000, 450000, 800000], k: 4 }, breaks: 'Multiplying crosswise in 32 bits. 450,000 · 450,000 is more than 200 billion.', catches: ['Compares products in 32 bits'] },
    { name: 'No level twice', in: { jugs: [8, 11, 30, 33, 40], k: 7 }, breaks: 'Counting from the other end. 8 poured into 11 is the seventh from below and only the fourth from above.', catches: ['Counts from the fullest jug'] },
    { name: 'Largest size, an early level', size: 20000, make: (r, n) => ({ jugs: different(r, n, 1000000), k: n >> 1 }), breaks: 'Laying out all pairs first. Here only the 10,000 lowest levels are needed.', catches: ['Keeps the last pair of the walk'] },
    { name: 'Largest size, a level in the middle', size: 20000, make: (r, n) => ({ jugs: different(r, n, 1000000), k: Math.ceil(pairsOf(n) / 2) }), breaks: 'Taking 100 million levels one by one.', catches: ['fronts', 'Compares products in 32 bits'] },
    { name: 'Largest size, 1 to 20,000', size: 20000, make: (r, n) => ({ jugs: range(1, n + 1), k: range(1, n + 1).reduce((s, b) => s + (b >> 1), 0) - (n >> 2) }), want: () => [1, 2], breaks: 'Waiting until exactly k pairs are below the line. 10,000 pairs have the level 1/2, so the count jumps past k.', catches: ['fronts'] },
    { name: 'Largest size, nearly full', size: 20000, make: (r, n) => ({ jugs: range(1000001 - n, 1000001), k: pairsOf(n) - Math.min(5, n - 2) }), want: ({ jugs }) => { const b = 1000000 - Math.min(5, jugs.length - 2); return [b - 1, b] }, breaks: 'Comparing levels that are almost equal. The last ones are 999,994/999,995, then 999,995/999,996 and so on.', catches: ['fronts', 'Halves only 20 times'] },
    { name: 'Largest size, the last level', size: 20000, make: (r, n) => ({ jugs: different(r, n, 1000000), k: pairsOf(n) }), want: ({ jugs }) => { let best = 1; for (let j = 2; j < jugs.length; j++) if (jugs[j - 1] * jugs[best] > jugs[best - 1] * jugs[j]) best = j; return lowest(jugs[best - 1], jugs[best]) }, breaks: 'A top end that is too low. The highest level always comes from two neighbours in the list.', catches: ['fronts'] },
  ],
  random(r, n) {
    const size = n ?? r.int(2, 6), jugs = different(r, size, n ? 1000000 : r.pick([9, 30, 90]))
    return { jugs, k: r.int(1, pairsOf(jugs.length)) }
  },
  approaches: [{ code: { js: `
function fillLevel(jugs, k) {
  let lo = 0, hi = 1;                                //@ begin
  while (hi - lo > 1e-13) {
    const guess = (lo + hi) / 2;                     //@ guess
    if (walk(jugs, guess)[0] >= k) hi = guess;       //@ down
    else lo = guess;                                 //@ up
  }
  const [, small, large] = walk(jugs, hi);           //@ best
  const d = gcd(small, large);                       //@ done
  return [small / d, large / d];                     //@ done
}

// how many pairs are at most at this level, and the highest of them
function walk(jugs, limit) {
  let count = 0, i = 0, small = 0, large = 1;
  for (const jug of jugs) {
    while (jugs[i] <= limit * jug) i++;              //@ walk
    count += i;                                      //@ count
    if (i > 0 && jugs[i - 1] * large > small * jug) {
      small = jugs[i - 1];
      large = jug;
    }
  }
  return [count, small, large];
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}
` } }],
}
