// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['range-queries', 'arrays'],
  call: {
    name: 'weigh',
    takes: {
      weights: { type: 'int[]', label: 'Weights of the crates', min: 1, max: 10000, least: 1, upTo: 100000, most: 11 },
      questions: { type: 'int[][]', label: 'Questions: first, last', min: 0, max: 99999, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[][]',
    valid({ weights, questions }) {
      if (questions.some((q) => q.length !== 2)) return 'Questions: each one has two places, such as [2, 7].'
      if (questions.some(([first, last]) => first > last)) return 'Questions: the first place cannot lie behind the last one.'
      if (questions.some(([, last]) => last >= weights.length)) return `Questions: the last crate has the number ${weights.length - 1}.`
    },
  },
  examples: [
    { in: { weights: [5, 2, 8, 1, 4, 7, 3, 6, 9, 2, 5], questions: [[1, 8], [4, 5], [6, 10]] }, out: [[40, 4], [11, 2], [25, 2]], why: 'The root of 11 is 3.3, so a block has 3 crates and the last one only 2. From 1 to 8 he reads crates 1 and 2 and the labels of blocks 1 and 2. From 4 to 5 there is no whole block. From 6 to 10 two labels are enough.' },
    { in: { weights: [3, 9], questions: [[0, 1]] }, out: [[12, 2]], why: 'The root of 2 is rounded down to 1, so each crate is a block of its own.' },
  ],
  hidden: [
    { name: 'A single crate', in: { weights: [7], questions: [[0, 0]] }, breaks: 'Dividing by a block size of 0. The root of 1 is 1, and the only crate is a whole block.' },
    { name: 'Inside one block', in: { weights: [1, 2, 3, 4, 5, 6, 7, 8, 9], questions: [[4, 4], [3, 4], [7, 8]] }, breaks: 'Walking to the end of the first block without asking whether the stretch ends before it.', catches: ['Reads the first block to its end'] },
    { name: 'A short block at the end', in: { weights: [4, 4, 4, 4, 1, 1, 1], questions: [[4, 6], [6, 6], [0, 6]] }, breaks: 'Reading behind the end of the row. The blocks have 2 crates here, but the last one has only crate 6.' },
    { name: 'Two crates in the last block', in: { weights: [2, 2, 2, 9, 9, 9, 5, 5, 5, 1, 1], questions: [[9, 10], [0, 10]] }, breaks: 'Asking whether a block has its full length. The last one has 2 of 3 crates, and its label is enough.', catches: ['Misses a last block that is shorter'] },
    { name: 'A root that is not whole', in: { weights: [1, 1, 1, 1, 1, 1, 1, 1], questions: [[0, 7], [1, 6]] }, breaks: 'Rounding the root up. The root of 8 is 2.8, so a block has 2 crates and not 3.', catches: ['Rounds the root up'] },
    { name: 'From the middle to the middle', in: { weights: [3, 1, 4, 1, 5, 9, 2, 6, 5], questions: [[2, 6], [1, 7]] }, breaks: 'Reading the label of a block that only begins in the stretch. Both ends lie inside blocks here.', catches: ['Takes blocks that stick out'] },
    { name: 'Largest size, nearly everything', size: 100000, make: (r, n) => ({ weights: Array(n).fill(10000), questions: r.list(Math.max(1, n >> 1), () => { const edge = Math.min(300, n >> 2); return [r.int(0, edge), n - 1 - r.int(0, edge)] }) }), breaks: 'Reading every crate of the stretch. Each of the 50,000 questions covers nearly all 100,000 crates.', catches: ['crate-by-crate: python, js', 'Misses a last block that is shorter'], near: ['crate-by-crate: java, cpp'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Rounding the root up. The root of 100,000 is 316.2, and with 317 crates in a block nearly every number of readings is different.', catches: ['crate-by-crate: python', 'Rounds the root up', 'Takes blocks that stick out'], near: ['crate-by-crate: js, java, cpp'] },
  ],
  random(r, size) {
    const n = size ?? r.int(1, 11)
    return { weights: r.ints(n, 1, size ? 10000 : 9), questions: r.list(size ? size >> 1 : r.int(1, 4), () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ weights: range(0, n).map((i) => 1 + (i % 10000)), questions: range(0, Math.max(1, n >> 1)).map(() => [n > 2 ? 1 : 0, Math.max(0, n - 2)]) }),
  approaches: [{ code: { js: `
function weigh(weights, questions) {
  const n = weights.length, size = Math.floor(Math.sqrt(n));  //@ begin
  const labels = new Array(Math.ceil(n / size)).fill(0);  //@ begin
  weights.forEach((w, i) => { labels[Math.floor(i / size)] += w; });  //@ begin
  return questions.map(([first, last]) => {           //@ end
    let total = 0, readings = 0, i = first;
    for (; i <= last && i % size !== 0; i++) {        //@ front
      total += weights[i];                            //@ front
      readings++;                                     //@ front
    }
    for (; i <= last && Math.min(n, i + size) - 1 <= last; i += size) {
      total += labels[i / size];                      //@ label
      readings++;                                     //@ label
    }
    for (; i <= last; i++) {                          //@ back
      total += weights[i];                            //@ back
      readings++;                                     //@ back
    }
    return [total, readings];
  });
}
` } }],
}
