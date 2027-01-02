// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
export default {
  level: 'very hard',
  sections: ['offline-methods', 'hashing'],
  call: {
    name: 'countLevelLoads',
    takes: { weights: { type: 'int[]', label: 'Weights of the crates', min: 1, max: 1000000000, least: 1, upTo: 22, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { weights: [6, 3, 3, 6] }, out: 5, why: 'The two crates of 3, the two of 6, either 6 against both 3, and all four. All four can be loaded in more than one way, but they count once.' },
    { in: { weights: [7, 4, 2, 6, 5] }, out: 5, why: '7 against 2 and 5, 6 against 4 and 2, 7 and 4 against 6 and 5, 7 and 2 against 4 and 5, and all five: 7 and 5 against the others.' },
    { in: { weights: [7, 12, 30] }, out: 0, why: 'The heaviest crate weighs more than the two others together, and these two differ. Nothing can be loaded level.' },
  ],
  hidden: [
    { name: 'A single crate', in: { weights: [9] }, breaks: 'Counting the empty raft. One crate alone never stays level, so the answer is 0.' },
    { name: 'Six equal crates', in: { weights: [2, 2, 2, 2, 2, 2] }, breaks: 'Counting loadings, or taking equal crates for the same one. Every selection with 2, 4 or 6 crates works: 15, 15 and 1.', catches: ['Counts loadings instead of selections', 'Takes crates of the same weight for one'] },
    { name: 'One against all others', in: { weights: [10, 1, 2, 3, 4] }, breaks: 'Wanting the same number of crates on both sides. 10 stays level against the four others.', catches: ['Wants as many crates left as right'] },
    { name: 'Two against three', in: { weights: [3, 3, 2, 2, 2] }, breaks: 'Loading the heaviest first, always on the lighter side. Then the two crates of 3 never come to the same side.', catches: ['Puts the heaviest first on the lighter side', 'Takes crates of the same weight for one'] },
    { name: 'Five weights in a row', in: { weights: [4, 5, 6, 7, 8] }, breaks: 'Again the heaviest first: 8 and 7 belong together, against 4, 5 and 6.', catches: ['Puts the heaviest first on the lighter side'] },
    { name: 'Four crates of a billion', in: { weights: [1000000000, 1000000000, 1000000000, 1000000000, 294967296] }, breaks: 'Calculating with 32 bits. All five together weigh 4,294,967,296, and there that looks like 0.', catches: ['Calculates with 32 bits'] },
    { name: 'One kilogram more', in: { weights: [858993459, 858993459, 858993459, 858993459, 858993460] }, breaks: 'The same trap with five crates that weigh nearly the same. The fifth one fits to none of the others.', catches: ['Calculates with 32 bits'] },
    { name: 'Five large against one', in: { weights: [999999999, 999999998, 999999997, 999999996, 999999995, 705032689] }, breaks: 'A difference of 4,294,967,296 again, this time with crates on both sides.', catches: ['Calculates with 32 bits'] },
    { name: 'Twenty-two equal crates', size: 22, make: (r, n) => ({ weights: r.list(n, () => 1000000000) }), want: ({ weights }) => 2 ** (weights.length - 1) - 1, breaks: 'Going through all pairs with the same tilt. There are more than three billion, for only two million selections.', catches: ['every-loading', 'halves-pair-by-pair'] },
    { name: 'Round weights', size: 22, make: (r, n) => ({ weights: r.list(n, () => r.int(1, 10000) * 100000) }), breaks: 'Trying all 31 billion loadings. Equal tilts are rare here, so the two halves alone are enough.', catches: ['every-loading'] },
    { name: 'Every weight twice', size: 22, make: (r, n) => ({ weights: Array.from({ length: n }, (_, i) => 10000 * 3 ** (i % Math.ceil(n / 2))) }), breaks: 'Keeping too much for each tilt. Each weight is three times the one before, so all 177,147 tilts of a half differ.', catches: ['every-loading'] },
  ],
  random: (r) => ({ weights: r.list(r.int(2, 6), () => r.int(1, r.pick([4, 9]))) }),
  approaches: [{ code: { js: `
function loadings(part) {
  const rows = [[0, 0]];                                  // tilt and selection
  part.forEach((w, i) => {
    for (const side of [w, -w]) {
      const old = 3 ** i;
      for (let k = 0; k < old; k++) rows.push([rows[k][0] + side, rows[k][1] | 1 << i]);
    }
  });
  return rows;
}

function countLevelLoads(weights) {
  const half = weights.length >> 1, marks = new Map();
  const words = Math.ceil(2 ** (weights.length - half) / 32);
  for (const [tilt, chosen] of loadings(weights.slice(half))) {   //@ bits
    if (!marks.has(tilt)) marks.set(tilt, new Int32Array(words));   //@ bits
    marks.get(tilt)[chosen >> 5] |= 1 << (chosen & 31);   //@ bits
  }

  const table = Array.from({ length: 2 ** half }, () => new Int32Array(words));
  for (const [tilt, chosen] of loadings(weights.slice(0, half))) {   //@ rows
    const bits = marks.get(tilt), row = table[chosen];    //@ join
    for (let k = 0; bits && k < words; k++) row[k] |= bits[k];   //@ join
  }

  let count = 0;
  for (const row of table) {
    for (let word of row) for (; word !== 0; word &= word - 1) count++;
  }
  return count - 1;                                       //@ end
}
` } }],
}
