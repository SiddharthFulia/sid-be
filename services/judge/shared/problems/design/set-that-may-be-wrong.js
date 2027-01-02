// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const TRILLION = 1000000000000
const ROUND = 10000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]
const productOf = (sizes) => sizes.reduce((all, p) => all * p, 1)
function busy(r, n, held, most, ask) {
  const calls = [], inside = [], every = Math.max(1, Math.floor(n / 10))
  for (let i = 0; i < n; i++) {
    if (i % every === every - 1 && i / every < 10) calls.push(['passed', ask(i)])
    else if (inside.length && r.chance(0.3)) calls.push(['maybe', r.int(0, most)])
    else if (inside.length >= held) calls.push(['take', inside.splice(r.int(0, inside.length - 1), 1)[0]])
    else { const x = r.int(0, most); inside.push(x); calls.push(['put', x]) }
  }
  return calls
}
export default {
  level: 'very hard',
  sections: ['hashing', 'number-theory'],
  call: {
    kind: 'class',
    name: 'LampSet',
    takes: {
      sizes: { type: 'int[]', label: 'Lamps on each board', min: 2, max: 47, least: 1, upTo: 10, most: 3 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: TRILLION, least: 1, upTo: 100000, most: 8 },
    },
    does: { put: { takes: { x: 'long' } }, take: { takes: { x: 'long' } }, maybe: { takes: { x: 'long' }, gives: 'bool' }, passed: { takes: { limit: 'long' }, gives: 'long' } },
    valid({ sizes, calls }) {
      if (new Set(sizes).size < sizes.length || sizes.some((p) => !PRIMES.includes(p))) return 'The sizes are different primes.'
      if (productOf(sizes) > ROUND) return 'All sizes multiplied make at most 10,000,000,000.'
      const inside = new Map()
      let counts = 0
      for (const [verb, x] of calls) {
        if (verb === 'put') inside.set(x, (inside.get(x) ?? 0) + 1)
        if (verb === 'take') { if (!inside.get(x)) return 'Only numbers that are in the set are taken out.'; inside.set(x, inside.get(x) - 1) }
        if (verb === 'passed' && ++counts > 10) return '`passed` is called at most 10 times.'
      }
    },
  },
  examples: [
    { in: { sizes: [3, 5], calls: [['put', 4], ['put', 8], ['maybe', 13], ['passed', 14], ['put', 7], ['take', 4], ['maybe', 7], ['passed', 40]] }, out: [null, null, true, 3, null, null, true, 11], why: '4 lights the lamps 1 and 4, 8 lights 2 and 3. So 13 passes with 1 and 3, although it was never put in. Below 14 the numbers 4, 8 and 13 pass. When 4 leaves, lamp 1 stays lit, because 7 needs it. At the end 2, 7, 8 and 13 pass, and again every 15 numbers.' },
    { in: { sizes: [2, 5, 3], calls: [['put', 9], ['put', 16], ['passed', 30], ['maybe', 21], ['take', 9], ['passed', 1000]] }, out: [null, null, 8, true, null, 33], why: 'With two lamps lit on each of the three boards, 8 of the first 30 numbers pass. Then only 16 is left. What passes now is 16, 46, 76 and so on, up to 976.' },
  ],
  hidden: [
    { name: 'Nothing was ever put in', in: { sizes: [2], calls: [['passed', 9]] }, breaks: 'Counting without looking at the lamps. All of them are dark, so nothing passes.' },
    { name: 'Two numbers need the same lamp', in: { sizes: [3, 7], calls: [['put', 5], ['put', 26], ['take', 5], ['maybe', 26], ['passed', 21]] }, breaks: 'Turning a lamp off when one of two owners leaves. 5 and 26 have the same lamps on both boards.', catches: ['Turns the lamps off when a number leaves'] },
    { name: 'Put in twice, taken out once', in: { sizes: [5, 7], calls: [['put', 12], ['put', 12], ['take', 12], ['maybe', 12], ['passed', 35], ['take', 12], ['maybe', 12]] }, breaks: 'Lamps that only know on and off. After the first `take` the number 12 is still in once.', catches: ['Turns the lamps off when a number leaves'] },
    { name: 'One board says yes, the other no', in: { sizes: [3, 7], calls: [['put', 5], ['maybe', 8], ['maybe', 12], ['maybe', 47], ['passed', 13]] }, breaks: 'Being content with one lit lamp. 8 has the same lamp as 5 on the first board, 12 on the second, and both are strangers.', catches: ['Is content with one lit lamp'] },
    { name: 'The limit itself would pass', in: { sizes: [5, 11], calls: [['put', 23], ['passed', 23], ['passed', 24], ['passed', 0], ['passed', 78]] }, breaks: 'Counting `limit` itself. 23 passes, but `passed(23)` asks only for the numbers up to 22.', catches: ['Counts the limit itself as well'] },
    { name: 'Six numbers at a time', in: { sizes: [2, 3], calls: [['put', 1], ['passed', 6], ['passed', 20], ['take', 1], ['passed', 20], ['put', TRILLION], ['maybe', 4]] }, breaks: 'Stopping after one round. Every round of 6 numbers has one that passes, and below 20 there are three rounds and a bit.', catches: ['Counts only one round'] },
    { name: 'Not evenly spread', in: { sizes: [7, 11], calls: [['put', 70], ['put', 75], ['put', 76], ['passed', 60], ['passed', 77], ['passed', 137]] }, breaks: 'Taking the share of the lit lamps times the limit. In a part of a round there can be more or less than that.', catches: ['Takes the share instead of counting'] },
    { name: 'Strangers that pass', in: { sizes: [5, 7, 3], calls: [['put', 3], ['put', 31], ['put', 104], ['passed', 50], ['passed', 105]] }, breaks: 'Counting the members of the set. Three numbers are in, but with the lamps of all three mixed more of them pass.', catches: ['Counts only the numbers that were put in'] },
    { name: 'Over the end of the round', in: { sizes: [5, 7], calls: [['put', 34], ['put', 33], ['put', 18], ['passed', 10], ['passed', 30], ['passed', 34]] }, breaks: 'Adding two parts and forgetting to begin anew at 35. Many small numbers come from sums that are larger than that.', catches: ['Does not see sums beyond the round'] },
    { name: 'One board with all lamps lit', in: { sizes: [2, 13], calls: [['put', 4], ['put', 17], ['passed', 26], ['passed', 18], ['take', 17], ['passed', 27]] }, breaks: 'Looking at the first board only. Both of its lamps are lit, so it lets everything through.', catches: ['Is content with one lit lamp'] },
    { name: 'A trillion, six at a time', size: 9, make: (r, n) => ({ sizes: [2, 3], calls: range(0, n).map((i) => [['put', 1], ['passed', TRILLION], ['take', 1], ['passed', TRILLION - 1], ['put', TRILLION - 1], ['maybe', 4], ['passed', TRILLION - 1], ['passed', TRILLION], ['passed', 1]][i]) }), breaks: 'Going through a trillion numbers, or keeping the answer in 32 bits. There are 166,666,666,666 rounds and a bit.', catches: ['every-number'] },
    { name: 'Ten boards', size: 40, make: (r, n) => ({ sizes: PRIMES.slice(0, 10), calls: busy(r, n, 2, TRILLION, () => TRILLION - r.int(0, 9)) }), breaks: 'Going through one whole round. With ten boards it has 6,469,693,230 numbers.', catches: ['every-number'] },
    { name: 'All lamps are lit', size: 100000, make: (r, n) => ({ sizes: PRIMES.slice(-6), calls: [...range(0, Math.min(47, n - 2)).map((x) => ['put', x]), ...range(Math.min(47, n - 2), n).map((i) => (i >= n - 9 ? ['passed', i % 2 ? TRILLION - r.int(0, 999) : ROUND / 4 + r.int(0, 999)] : ['maybe', r.int(0, TRILLION)]))] }), want: ({ calls }) => calls.map(([verb, x]) => (verb === 'put' ? null : verb === 'maybe' ? true : x)), breaks: 'Counting the numbers one by one, in whatever order. All 2,756,205,443 numbers of a round pass here.', catches: ['every-number', 'board-by-board'] },
    { name: 'Largest size, half of the lamps lit', size: 100000, make: 'worst', breaks: 'Finding every number that passes. There are some 50 million in each round, and `passed` is called ten times.', catches: ['every-number', 'board-by-board'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Asking `maybe` for every number below the limit. The limits are around 500 billion.', catches: ['every-number'], near: ['board-by-board: python'] },
  ],
  random(r, n = r.int(2, 8)) {
    if (n <= 8) {
      const sizes = r.pick([[3, 5], [5, 2], [2, 3, 5], [7, 3], [5, 3, 2], [7], [2, 7, 3]]), round = productOf(sizes)
      const calls = busy(r, n, 3, 2 * round, () => r.int(1, r.chance(0.3) ? 5 * round : round))
      return { sizes, calls: r.chance(0.7) ? [...calls.slice(0, -1), ['passed', r.int(1, round + 9)]] : calls }
    }
    const sizes = []
    for (const p of PRIMES.map((p) => [r.int(0, 999), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p)) if (sizes.length < 10 && productOf(sizes) * p <= ROUND) sizes.push(p)
    return { sizes, calls: busy(r, n, 6, TRILLION, () => r.int(1, TRILLION)) }
  },
  worst(n) {
    const sizes = PRIMES.slice(-6), calls = [], held = Math.min(28, n >> 1), every = Math.max(1, Math.floor((n - held) / 10)), x = (i) => (i * 618033988749 + 12345) % TRILLION
    let out = false
    for (let i = 0; i < held; i++) calls.push(['put', x(i)])
    for (let i = held, k = 0; i < n; i++) {
      if ((i - held) % every === every - 1 && (i - held) / every < 10) calls.push(['passed', TRILLION - 7 * i])
      else if (i % 3) calls.push(['maybe', x(k + 1) + 2756205443 < TRILLION ? x(k + 1) + 2756205443 : x(k + 1)])
      else if (out) { calls.push(['put', x(held + k)]); k++; out = false }
      else { calls.push(['take', x(k)]); out = true }
    }
    return { sizes, calls }
  },
  approaches: [{ code: { js: `
class LampSet {
  constructor(sizes) {
    this.sizes = [...sizes].sort((a, b) => b - a);   //@ begin
    this.boards = this.sizes.map((p) => new Array(p).fill(0));   //@ begin
    this.round = sizes.reduce((all, p) => all * p, 1);   //@ begin
    this.steps = this.sizes.map((p) => {
      const others = this.round / p;             //@ step
      let step = others;
      while (step % p !== 1) step += others;     //@ step
      return step;
    });
  }
  put(x) {
    this.sizes.forEach((p, i) => { this.boards[i][x % p]++; });   //@ light
  }
  take(x) {
    this.sizes.forEach((p, i) => { this.boards[i][x % p]--; });   //@ out
  }
  maybe(x) {
    return this.sizes.every((p, i) => this.boards[i][x % p] > 0);   //@ ask
  }
  passed(limit) {
    const round = this.round, rest = limit % round;   //@ rounds
    let left = [0], right = [0], whole = 1;
    this.boards.forEach((board, i) => {
      const parts = [];
      board.forEach((n, r) => { if (n > 0) parts.push(r * this.steps[i]); });   //@ parts
      whole *= parts.length;                     //@ parts
      const toLeft = left.length <= right.length, sums = [];
      for (const a of toLeft ? left : right) {
        for (const b of parts) sums.push((a + b) % round);   //@ join
      }
      if (toLeft) left = sums;                   //@ join
      else right = sums;
    });
    const sorted = Float64Array.from(right).sort();
    let count = Math.floor(limit / round) * whole;   //@ rounds
    for (const a of left) {
      count += this.below(sorted, rest - a);     //@ count
      count += this.below(sorted, round + rest - a) - this.below(sorted, round - a);   //@ count
    }
    return count;                                //@ end
  }
  below(list, x) {
    let from = 0, to = list.length;
    while (from < to) {
      const middle = (from + to) >> 1;
      if (list[middle] < x) from = middle + 1;
      else to = middle;
    }
    return from;
  }
}
` } }],
}
