// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (list) => [...list].sort((a, b) => a - b)
const at = (i) => [Math.floor(i / 8), i % 8]
export default {
  level: 'hard',
  sections: ['two-pointers', 'sorting'],
  call: {
    name: 'kthScore',
    takes: {
      red: { type: 'int[]', label: 'Red cards, sorted', min: -100000, max: 100000, least: 1, upTo: 50000, most: 5 },
      blue: { type: 'int[]', label: 'Blue cards, sorted', min: -100000, max: 100000, least: 1, upTo: 50000, most: 5 },
      k: { type: 'long', label: 'Which score, k', min: 1, max: 2500000000, most: 25 },
    },
    gives: 'long',
    valid({ red, blue, k }) {
      for (const [name, list] of [['Red', red], ['Blue', blue]]) if (list.some((x, i) => i && list[i - 1] > x)) return `${name} cards: they have to be sorted from small to large.`
      if (k > red.length * blue.length) return `Which score: there are only ${(red.length * blue.length).toLocaleString('en-US')} pairs.`
    },
  },
  examples: [
    { in: { red: [-3, -1, 2, 4], blue: [-2, 0, 3, 5], k: 12 }, out: 6, why: 'The 16 scores are −15, −9, −8, −5, −4, −3, four times 0, then 2, 6, 6, 10, 12 and 20. Number 12 is the first 6.' },
    { in: { red: [-3, -1, 2, 4], blue: [-2, 0, 3, 5], k: 3 }, out: -8, why: 'The same cards. Smaller than −8 are only −15 and −9.' },
    { in: { red: [-5, -3], blue: [-4, -1], k: 1 }, out: 3, why: 'Two negative numbers make a positive score: 20, 5, 12 and 3. The smallest comes from the two cards nearest to 0.' },
  ],
  hidden: [
    { name: 'One card of each colour', in: { red: [-7], blue: [6], k: 1 }, breaks: 'A search that begins at 0. The only score is −42.', catches: ['Searches only from 0 upwards'] },
    { name: 'Only negative cards', in: { red: [-6, -5, -2], blue: [-4, -3], k: 2 }, breaks: 'Walking through the table as if it rose to the right. With negative cards every row and every column falls.', catches: ['Walks as if every row rises'] },
    { name: 'Red cards that are all 0', in: { red: [0, 0], blue: [-3, 0, 9], k: 4 }, breaks: 'Dividing by the red card. All six scores are 0, whatever the blue card says.' },
    { name: 'The same score many times', in: { red: [1, 1, 2], blue: [1, 2, 2], k: 6 }, breaks: 'Counting each score once. 1, 2 and 4 are only three different ones, but there are nine pairs.', catches: ['Counts equal scores only once'] },
    { name: 'The smallest of all', in: { red: [-4, -1, 3], blue: [-5, 2, 6], k: 1 }, breaks: 'Looking at the smallest cards only. −4 and −5 make 20, and −24 comes from −4 and 6.', catches: ['Searches only from 0 upwards', 'Counts the negative scores from the wrong end'] },
    { name: 'The second from below', in: { red: [-4, -1, 3], blue: [-5, 2, 6], k: 2 }, breaks: 'Counting the negative scores by their size. The largest size is the smallest score, so the count runs backwards.', catches: ['Counts the negative scores from the wrong end'] },
    { name: 'Quotients that do not come out even', in: { red: [-3, 2, 3], blue: [-3, 1, 2], k: 3 }, breaks: 'Dividing a negative score by a card and cutting off the decimals. That rounds up where it has to round down.', catches: ['Cuts off the decimals of negative quotients'] },
    { name: 'Cards at both ends', in: { red: [-100000, 100000], blue: [-100000, 99999], k: 4 }, breaks: 'Middles or products in 32 bits. The answer is 10 billion, about five times as much as fits in there.', catches: ['Halves with a shift of 32 bits'] },
    { name: 'A score far below 0', in: { red: [-100000, 3], blue: [-2, 100000], k: 1 }, breaks: 'A first value for `lo` of −2 billion, as the smallest number of 32 bits. The answer is −10 billion.', catches: ['Halves with a shift of 32 bits'] },
    { name: 'Nothing but large cards', in: { red: [50000, 60000, 70000], blue: [70000, 80000], k: 3 }, breaks: 'Products in 32 bits. All six scores are larger than 3 billion, and the third of them is 4.2 billion.', catches: ['Halves with a shift of 32 bits'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Writing down the scores. There are 2.5 billion of them, which would fill 20 gigabytes.', catches: ['all-scores'] },
    { name: 'Largest size, just below 0', size: 50000, make: (r, n) => { const own = () => rising(r.ints(n, -100000, 100000).map((x) => x || 1)), red = own(), blue = own(), [a, b] = [red, blue].map((l) => l.filter((x) => x < 0).length); return { red, blue, k: Math.max(1, a * (n - b) + b * (n - a) - r.int(2 * n, 3 * n)) } }, breaks: 'Mixing up the two sides of 0. The score is small and negative, and billions of pairs stand on both sides of it.', catches: ['all-scores'] },
    { name: 'Largest size, the very last score', size: 50000, make: 'worst', want: ({ red, blue }) => Math.max(red[0] * blue[0], red.at(-1) * blue.at(-1)), breaks: 'Taking out one score after the other. k is the full 2.5 billion here.', catches: ['all-scores'] },
    { name: 'Largest size, all cards alike', size: 50000, make: (r, n) => ({ red: Array(n).fill(-100000), blue: Array(n).fill(100000), k: r.int(1, n * n) }), want: () => -10000000000, breaks: 'A count that stops at the first equal score. All 2.5 billion scores are the same, the lowest that is possible.', catches: ['all-scores', 'Searches only from 0 upwards'] },
  ],
  random(r, n) {
    if (!n || n <= 8) {
      const wide = r.pick([2, 4, 7]), red = rising(r.ints(n ?? r.int(1, 5), -wide, wide)), blue = rising(r.ints(n ?? r.int(1, 5), -wide, wide))
      return { red, blue, k: r.int(1, red.length * blue.length) }
    }
    return { red: rising(r.ints(n, -100000, 100000)), blue: rising(r.ints(n, -100000, 100000)), k: r.int(1, n * n) }
  },
  worst(n) {
    const list = range(0, n).map((i) => Math.round((i * 200000) / Math.max(1, n - 1)) - 100000)
    return { red: list, blue: [...list], k: n * n }
  },
  approaches: [{ code: { js: `
function kthScore(red, blue, k) {
  const [redNeg, redPos] = split(red);                 //@ split
  const [blueNeg, bluePos] = split(blue);              //@ split
  const below = redNeg.length * bluePos.length + redPos.length * blueNeg.length;   //@ below
  if (k <= below) {
    const fields = [[redNeg, bluePos], [redPos, blueNeg]];
    return 0 - kthSize(fields, below - k + 1);         //@ negative
  }
  const fields = [[redNeg, blueNeg], [redPos, bluePos]];
  return kthSize(fields, k - below);                   //@ positive
}

function split(cards) {
  const negative = cards.filter((x) => x < 0).map((x) => -x);
  return [negative.reverse(), cards.filter((x) => x >= 0)];
}

function kthSize(fields, want) {
  let lo = -1, hi = 0;                                 //@ begin
  for (const [rows, cols] of fields) {
    if (rows.length && cols.length) hi = Math.max(hi, rows.at(-1) * cols.at(-1));   //@ begin
  }
  while (hi - lo > 1) {
    const guess = Math.floor((lo + hi) / 2);
    if (countUpTo(fields, guess) >= want) hi = guess;  //@ enough
    else lo = guess;                                   //@ few
  }
  return hi;                                           //@ done
}

function countUpTo(fields, guess) {
  let count = 0;
  for (const [rows, cols] of fields) {
    let fit = cols.length;
    for (const x of rows) {
      while (fit > 0 && x * cols[fit - 1] > guess) fit--;   //@ back
      count += fit;                                    //@ add
    }
  }
  return count;
}
` } }],
}
