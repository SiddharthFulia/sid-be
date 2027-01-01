// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  call: {
    name: 'bushesOnTheWay',
    takes: {
      berries: { type: 'int[]', label: 'Bushes on each field', min: 0, max: 1000, least: 1, upTo: 50000, most: 10 },
      hops: { type: 'int[][]', label: 'Kangaroos: [start, width]', min: 0, max: 50000, least: 1, upTo: 50000, most: 6 },
    },
    gives: 'int[]',
    valid({ berries, hops }) {
      for (const h of hops) {
        if (h.length !== 2) return 'Kangaroos: each one needs two numbers, the start and the width.'
        if (h[0] >= berries.length) return `Kangaroos: there is no field ${h[0]}. The last one is ${berries.length - 1}.`
        if (h[1] < 1) return 'Kangaroos: a hop has a width of at least 1.'
      }
    },
  },
  examples: [
    { in: { berries: [2, 0, 3, 1, 4, 1, 5, 0, 2, 6], hops: [[1, 2], [0, 5], [4, 2], [3, 1], [2, 7]] }, out: [8, 3, 11, 19, 9], why: 'The first kangaroo lands on the fields 1, 3, 5, 7 and 9: 0 + 1 + 1 + 0 + 6 = 8. The second one lands on 0 and 5 and is out of the row with its next hop.' },
    { in: { berries: [7, 1, 1, 8], hops: [[0, 3], [1, 9], [0, 2]] }, out: [15, 1, 8], why: 'A hop can be wider than the whole row. Then only the first field counts, as for the second kangaroo.' },
  ],
  cases: [
    { name: 'One field', in: { berries: [4], hops: [[0, 1], [0, 3]] } },
    { name: 'All hop by one', in: { berries: [1, 2, 3, 4, 5], hops: [[0, 1], [4, 1], [2, 1]] } },
    { name: 'Everybody begins on the last field', in: { berries: [9, 9, 9, 5], hops: [[3, 1], [3, 2], [3, 4]] } },
    { name: 'Nothing grows on the first field', in: { berries: [0, 3, 0, 2], hops: [[0, 1], [0, 2], [2, 1]] } },
    { name: 'The same kangaroo twice', in: { berries: [3, 1, 4, 1, 5, 9], hops: [[1, 2], [0, 4], [1, 2]] } },
    { name: 'Lands exactly on the last field', in: { berries: [1, 0, 0, 0, 2, 0, 0, 0, 4], hops: [[0, 4], [0, 8], [0, 2], [4, 4]] } },
    { name: 'Widths around the root of the length', in: { berries: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1000, 7, 6, 5, 3, 9], hops: [[0, 5], [0, 4], [0, 3], [1, 4], [2, 5], [1, 3]] } },
    { name: 'Wide hops asked first', in: { berries: [5, 1, 1, 1, 7, 1, 1, 1, 9], hops: [[0, 8], [0, 4], [0, 2], [0, 1]] } },
    { name: 'Hops wider than the row', in: { berries: [6, 0, 8], hops: [[0, 3], [2, 50000], [1, 4]] } },
    { name: 'Many bushes on each field', in: { berries: Array(1000).fill(1000), hops: [[0, 1], [1, 2], [999, 1], [0, 999]] } },
    { name: 'A single kangaroo', in: { berries: [4], hops: [[0, 1]] } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const n = size ?? r.int(1, 10), wide = size === undefined ? r.pick([2, 4, 11]) : 0
    return {
      berries: r.ints(n, 0, 9),
      hops: r.list(size ?? r.int(1, 6), () => [r.int(0, n - 1), size === undefined ? r.int(1, wide) : r.chance(0.5) ? r.int(1, Math.max(1, Math.round(1.2 * Math.sqrt(n)))) : r.int(1, n)]),
    }
  },
  worst(n) {
    const border = Math.floor(Math.sqrt(n))
    return { berries: range(0, n).map((i) => (i * 7919) % 10), hops: range(0, n).map((i) => (i < border - 1 ? [i % n, i + 1] : i % 2 ? [i % Math.min(n, 7), 1] : [i % border, border])) }
  },
  approaches: [{ code: { js: `
function bushesOnTheWay(berries, hops) {
  const n = berries.length;
  const border = Math.floor(Math.sqrt(n));       //@ border
  const sameWidth = Array.from({ length: border }, () => []);
  const answer = Array(hops.length).fill(0);
  hops.forEach(([start, width], q) => {
    if (width < border) {
      sameWidth[width].push(q);                  //@ wait
    } else {
      for (let i = start; i < n; i += width) {   //@ hop
        answer[q] += berries[i];                 //@ hop
      }
    }
  });

  for (let width = 1; width < border; width++) {
    if (sameWidth[width].length === 0) continue;
    const note = [...berries];                   //@ note
    for (let i = n - 1 - width; i >= 0; i--) {   //@ note
      note[i] += note[i + width];                //@ note
    }
    for (const q of sameWidth[width]) {
      answer[q] = note[hops[q][0]];              //@ read
    }
  }
  return answer;                                 //@ end
}
` } }],
}
