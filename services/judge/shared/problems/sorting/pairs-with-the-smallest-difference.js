// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'closestPairs',
    takes: { tones: { type: 'int[]', label: 'Tones', min: 1, max: 1000000, least: 2, upTo: 20000, most: 8 } },
    gives: 'int[][]',
    valid: ({ tones }) => (new Set(tones).size < tones.length ? 'Tones: all numbers are different.' : undefined),
  },
  examples: [
    { in: { tones: [31, 12, 24, 40, 15, 27, 52] }, out: [[12, 15], [24, 27]], why: '12 and 15 are 3 apart, 24 and 27 as well. No two others are that close, 27 and 31 come nearest with 4.' },
    { in: { tones: [70, 10, 40] }, out: [[10, 40], [40, 70]], why: 'Both pairs are 30 apart. One tone may belong to two pairs.' },
    { in: { tones: [90, 88, 50, 51] }, out: [[50, 51]], why: '90 and 88 look close, but 50 and 51 are only 1 apart. So the first pair does not count any more.' },
  ],
  cases: [
    { name: 'Two forks', in: { tones: [44, 20] } },
    { name: 'All steps are equal', in: { tones: [10, 20, 30, 40, 50] } },
    { name: 'A falling list', in: { tones: [90, 70, 60, 40, 30, 10] } },
    { name: 'A closer pair comes last', in: { tones: [10, 14, 30, 34, 60, 61] } },
    { name: 'First and last belong together', in: { tones: [33, 80, 60, 10, 32] } },
    { name: 'Numbers of different length', in: { tones: [1000, 10, 100, 11] } },
    { name: 'Lowest and highest tone', in: { tones: [1000000, 1, 500000] } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(2, 8)) {
    const top = n > 8 ? 99999 : r.pick([12, 40, 99]), all = new Set()
    while (all.size < n) all.add(r.int(1, top))
    return { tones: [...all] }
  },
  worst: (n) => ({ tones: range(0, n).map((i) => 3 * ((i * 7919) % n) + 1) }),
  approaches: [{ code: { js: `
function closestPairs(tones) {
  const sorted = [...tones].sort((a, b) => a - b);   //@ sort
  let best = Infinity, pairs = [];
  for (let i = 1; i < sorted.length; i++) {
    const low = sorted[i - 1], high = sorted[i];
    const gap = high - low;                      //@ gap
    if (gap < best) {
      best = gap;                                //@ fresh
      pairs = [];
    }
    if (gap === best) pairs.push([low, high]);   //@ add
  }
  return pairs;                                  //@ end
}
` } }],
}
