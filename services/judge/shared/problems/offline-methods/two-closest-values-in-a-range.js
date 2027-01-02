// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const closestOf = (list) => { const s = [...list].sort((a, b) => a - b); return Math.min(...s.slice(1).map((x, i) => x - s[i])) }
export default {
  level: 'very hard',
  sections: ['range-queries', 'hashing'],
  call: {
    name: 'closestPairs',
    takes: {
      pearls: { type: 'int[]', label: 'Weight of each pearl', min: 1, max: 1000000, least: 2, upTo: 100000, most: 8 },
      parts: { type: 'int[][]', label: 'Parts: first, last', min: 0, max: 99999, least: 1, upTo: 100000, most: 5 },
    },
    gives: 'int[]',
    valid({ pearls, parts }) {
      for (const p of parts) {
        if (p.length !== 2) return 'Parts: each one needs two places, such as [0, 3].'
        if (p[0] >= p[1]) return `Parts: ${p[0]} to ${p[1]} does not hold two pearls. The second place has to be larger.`
        if (p[1] >= pearls.length) return `Parts: there is no place ${p[1]}. The last one is ${pearls.length - 1}.`
      }
    },
  },
  examples: [
    { in: { pearls: [31, 12, 47, 20, 28, 51, 14], parts: [[0, 3], [1, 6], [2, 5], [4, 5]] }, out: [8, 2, 4, 23], why: 'The first part holds 31, 12, 47 and 20, and 12 and 20 are the closest. In the second 12 and 14 match best, in the third 47 and 51. The last one has only 28 and 51.' },
    { in: { pearls: [4, 4, 9], parts: [[0, 2], [1, 2]] }, out: [0, 5], why: 'The whole string has two pearls of 4. In the part from place 1 on there is only one of them left, and 9 − 4 is 5.' },
  ],
  time: 2000,
  hidden: [
    { name: 'Two pearls, far apart', in: { pearls: [1, 1000000], parts: [[0, 1]] }, breaks: 'Beginning with a smallest difference that is too small. The lightest and the heaviest pearl differ by 999,999, and there is no other pair.' },
    { name: 'The same weight twice', in: { pearls: [8, 3, 8], parts: [[0, 2], [0, 1]] }, breaks: 'Putting the weights into a set first. It swallows the second 8, and so the best pair of all.', catches: ['Drops equal weights'] },
    { name: 'Three of a kind', in: { pearls: [6, 6, 6, 2], parts: [[0, 3], [2, 3], [0, 2]] }, breaks: 'Keeping each weight only once. In the whole string only 6 and 2 would be left, with a difference of 4 instead of 0.', catches: ['Drops equal weights'] },
    { name: 'At both ends of the part', in: { pearls: [10, 40, 11], parts: [[0, 2], [0, 1]] }, breaks: 'Leaving out the pearl at `last`. It belongs to the part, and here it is half of the best pair.', catches: ['Leaves out the last pearl', 'Compares only neighbours on the string'] },
    { name: 'A good part, then a poor one', in: { pearls: [5, 6, 90, 30], parts: [[0, 1], [2, 3]] }, breaks: 'Keeping the smallest difference of the part before. It can only get smaller, and the second customer needs 60.', catches: ['Keeps the best of the part before'] },
    { name: 'On two sides of a border', in: { pearls: [16, 13, 30], parts: [[0, 2], [1, 2]] }, breaks: 'Comparing a pearl only with those in its own stretch of weights. 13 and 16 are close, but 16 is where a new stretch begins.', catches: ['Looks only into its own stretch'] },
    { name: 'The lighter one came first', in: { pearls: [23, 28, 10], parts: [[0, 2], [0, 1]] }, breaks: 'Looking only for a heavier partner. When 28 comes in, its partner 23 is already there, and it is lighter.', catches: ['Finds only heavier partners'] },
    { name: 'Largest size, no two alike', size: 100000, make: (r, n) => ({ pearls: r.shuffle(range(1, n + 1)).map((x) => x * 10), parts: range(0, n).map(() => { const a = r.int(0, n - 2); return [a, r.int(a + 1, n - 1)] }) }), breaks: 'Comparing each pearl with all before it. No weight comes twice, so there is no early end, and 5 billion pairs are left.', catches: ['sort-each-part', 'walk-back-from-each-pearl'] },
    { name: 'Largest size, always half as heavy', size: 100000, make: (r, n) => ({ pearls: range(0, n).map((i) => 1000000 >> (i % 20)), parts: range(0, n).map(() => { const a = r.int(0, n - 2); return [a, Math.min(n - 1, a + r.int(1, 19))] }) }), want: ({ pearls, parts }) => parts.map(([a, b]) => closestOf(pearls.slice(a, b + 1))), breaks: 'A way that hopes for close pairs. No part is longer than 20 pearls, and in many of them even the two best are far apart.', catches: ['walk-back-from-each-pearl'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Sorting each part for itself. On average a part holds a third of the string, and there are 100,000 of them.', catches: ['sort-each-part', 'walk-back-from-each-pearl'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 8), top = size ? 1000000 : r.pick([9, 30, 99]), count = size ?? r.int(1, 5)
    return { pearls: r.ints(n, 1, top), parts: r.list(count, () => { const a = r.int(0, n - 2); return [a, r.int(a + 1, n - 1)] }) }
  },
  worst: (n) => ({ pearls: range(0, n).map((i) => 1 + ((i * 7919) % 999983)), parts: range(0, n).map((i) => [Math.floor((i * (n - 1)) / (2 * n)), n - 1 - (i % Math.max(1, n >> 2))]) }),
  approaches: [{ code: { js: `
function closestPairs(pearls, parts) {
  const n = pearls.length, far = 1e9, heaviest = pearls.reduce((a, b) => Math.max(a, b));
  const ending = pearls.map(() => []), answers = new Array(parts.length).fill(0);
  parts.forEach(([, last], number) => ending[last].push(number));
  const done = new Int32Array(n).fill(-1);
  let waiting = parts.length;
  for (let width = 1; waiting > 0; width *= 2) {                         //@ wider
    const latest = new Int32Array(Math.floor(heaviest / width) + 5).fill(-1);  //@ round
    const least = new Int32Array(n).fill(far);                           //@ round
    const tops = new Int32Array((n >> 8) + 2).fill(far);                 //@ round
    let reach = -1;                                                      //@ round
    for (let j = 0; j < n; j++) {
      const cell = Math.floor(pearls[j] / width) + 2, old = done[j];     //@ look
      reach = Math.max(reach, old);
      for (let c = cell - 2; c <= cell + 2; c++) {                       //@ look
        const i = latest[c];                                             //@ look
        if (i <= old) continue;
        const gap = Math.abs(pearls[j] - pearls[i]);                     //@ pair
        if (gap >= 2 * width) continue;                                  //@ pair
        reach = Math.max(reach, i);                                      //@ pair
        least[i] = Math.min(least[i], gap);                              //@ pair
        tops[i >> 8] = Math.min(tops[i >> 8], gap);
      }
      latest[cell] = j;                                                  //@ latest
      done[j] = reach;
      if (!ending[j].length) continue;
      const still = [];
      for (const number of ending[j]) {
        const first = parts[number][0], block = (first >> 8) + 1;
        if (first > reach) {
          still.push(number);
          continue;
        }
        let best = far;                                                  //@ answer
        for (let i = first; i < block << 8 && i < n; i++) best = Math.min(best, least[i]);  //@ answer
        for (let b = block; b < tops.length; b++) best = Math.min(best, tops[b]);  //@ answer
        answers[number] = best;                                          //@ answer
        waiting--;
      }
      ending[j] = still;
    }
  }
  return answers;                                                        //@ end
}
` } }],
}
