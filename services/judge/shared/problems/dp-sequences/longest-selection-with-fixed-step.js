// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'longestSeries',
    takes: {
      numbers: { type: 'int[]', label: 'Shirt numbers in order', min: 0, max: 100000, least: 1, upTo: 20000, most: 9 },
      step: { type: 'int', label: 'Step', min: -1000, max: 1000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { numbers: [4, 1, 6, 3, 8, 4, 5, 7, 9], step: 2 }, out: 5, why: '1, 3, 5, 7, 9. The series 4, 6, 8 begins earlier but ends with three pictures.' },
    { in: { numbers: [9, 7, 2, 6, 3, 5], step: -3 }, out: 3, why: '9, 6, 3. With a negative step each number is 3 less than the last one.' },
    { in: { numbers: [5, 2, 5, 5, 1], step: 0 }, out: 3, why: 'With step 0 all numbers in the series are equal, and the 5 passes three times.' },
  ],
  cases: [
    { name: 'One runner', in: { numbers: [7], step: 3 } },
    { name: 'Nobody fits', in: { numbers: [1, 2, 3, 4], step: 5 } },
    { name: 'Everybody fits', in: { numbers: [3, 6, 9, 12, 15], step: 3 } },
    { name: 'The right numbers in the wrong order', in: { numbers: [8, 6, 4, 2], step: 2 } },
    { name: 'The same number twice in between', in: { numbers: [1, 2, 2, 3, 3, 4], step: 1 } },
    { name: 'A second start further back', in: { numbers: [2, 3, 1, 2, 3, 4], step: 1 } },
    { name: 'The first number comes last', in: { numbers: [5, 0, 3, 1], step: 4 } },
    { name: 'Down to zero', in: { numbers: [1000, 40, 0, 20], step: -1000 } },
    { name: 'A step of a thousand', in: { numbers: [500, 1500, 700, 2500], step: 1000 } },
    { name: 'All equal and step 0', in: { numbers: [6, 6, 6, 6], step: 0 } },
    { name: 'Downwards by a thousand', in: { numbers: [100000, 99000, 98000], step: -1000 } },
  ],
  large: [1000, 20000],
  random(r, n = null) {
    if (!n) return { numbers: r.ints(r.int(1, 9), 0, r.pick([5, 8, 12])), step: r.pick([-2, -1, 0, 1, 1, 2, 3]) }
    const step = r.pick([-7, 1, 3])
    return { numbers: range(0, n).map(() => r.int(0, r.pick([200, 100000]))), step }
  },
  worst: (n) => ({ numbers: range(0, n).map((i) => i * 5), step: 5 }),
  approaches: [{ code: { js: `
function longestSeries(numbers, step) {
  const ends = new Map();                            //@ start
  let best = 0;                                      //@ start
  for (const x of numbers) {
    const length = (ends.get(x - step) ?? 0) + 1;    //@ look
    ends.set(x, length);                             //@ write
    best = Math.max(best, length);                   //@ keep
  }
  return best;                                       //@ end
}
` } }],
}
