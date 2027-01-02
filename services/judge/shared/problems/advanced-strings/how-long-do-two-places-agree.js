// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const WALK = `
function equalStitches(pattern, questions) {
  const n = pattern.length, answer = [];                  //@ begin
  for (const [a, b] of questions) {
    let k = 0;                                            //@ walk
    while (a + k < n && b + k < n && pattern[a + k] === pattern[b + k]) {  //@ walk
      k++;                                                //@ walk
    }
    answer.push(k);                                       //@ write
  }
  return answer;                                          //@ end
}
`
export default {
  level: 'easy',
  sections: ['strings', 'two-pointers'],
  call: {
    name: 'equalStitches',
    takes: {
      pattern: { type: 'string', label: 'Pattern', least: 1, upTo: 10000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      questions: { type: 'int[][]', label: 'Questions', min: 0, max: 9999, least: 1, upTo: 1000, most: 4 },
    },
    gives: 'int[]',
    valid({ pattern, questions }) {
      if (questions.some((q) => q.length !== 2)) return 'Each question needs two numbers, the two stitches.'
      if (questions.some((q) => q.some((x) => x >= pattern.length))) return `The last stitch of this pattern is ${pattern.length - 1}.`
    },
  },
  examples: [
    { in: { pattern: 'rgbwrgyw', questions: [[0, 4], [7, 3], [2, 6]] }, out: [2, 1, 0], why: 'From 0 and 4 both knit r and g, then b and y differ. Stitch 7 is the last one. It is w like stitch 3, and then the pattern is over. Stitches 2 and 6 differ at once.' },
    { in: { pattern: 'wwwwwb', questions: [[1, 3], [4, 4]] }, out: [2, 2], why: 'From 1 comes wwwwb and from 3 comes wwb, so the third stitch differs. Two people who both begin at 4 agree in both stitches that are left.' },
  ],
  hidden: [
    { name: 'A single stitch', in: { pattern: 'k', questions: [[0, 0]] }, breaks: 'Saying 0 when both begin at the same stitch. The one stitch agrees with itself.', catches: ['Says 0 for the same stitch', 'Leaves out the last stitch'] },
    { name: 'The later one ends first', in: { pattern: 'abcabc', questions: [[0, 3], [3, 0], [1, 4]] }, breaks: 'Looking only at whether the first finger is still inside. The one that began later reaches the end before.', catches: ['Goes on at the beginning after the end'] },
    { name: 'Different at once', in: { pattern: 'pq', questions: [[0, 1], [1, 0]] }, breaks: 'Counting the stitch that differs as well.', catches: ['Counts the stitch that differs'] },
    { name: 'Equal again later', in: { pattern: 'abaacaab', questions: [[0, 3], [0, 2]] }, breaks: 'Counting every place where the colours agree, also behind the first one that differs.', catches: ['Counts all stitches that agree'] },
    { name: 'The scarves overlap', in: { pattern: 'mmmmmmm', questions: [[0, 2], [1, 2], [0, 6]] }, breaks: 'Stopping where the other one began. Both read the same pattern, and their pieces may lie on top of each other.', catches: ['Stops where the other one began'] },
    { name: 'The last stitch differs', in: { pattern: 'xyxyxyxz', questions: [[0, 2], [2, 4], [0, 4]] }, breaks: 'Leaving out the last stitch, or going on behind it. Here it ends each answer.', catches: ['Counts the stitch that differs'] },
    { name: '300 stitches, two colours', size: 300, make: (r, n) => ({ pattern: r.word(n, 'ab'), questions: range(0, 100).map(() => [r.int(0, n - 1), r.int(0, n - 1)]) }), breaks: 'Any slip at the first difference or at the end, in one of a hundred questions.', catches: ['Counts the stitch that differs'] },
    { name: 'Largest size, one colour', size: 10000, make: (r, n) => ({ pattern: 'a'.repeat(n), questions: range(0, Math.min(1000, n)).map((i) => [i % 2, Math.min(n - 1, i >> 2)]) }), want: ({ pattern, questions }) => questions.map(([a, b]) => pattern.length - Math.max(a, b)), breaks: 'Comparing longer and longer pieces from their beginnings. Everything agrees up to the end, close to 10,000 stitches for each question.', catches: ['longer-and-longer-pieces', 'Stops where the other one began'] },
    { name: 'Largest size, two colours in turn', size: 10000, make: (r, n) => ({ pattern: `${'ab'.repeat(n).slice(0, n - 1)}c`, questions: range(0, Math.min(1000, n)).map((i) => [i % 50, Math.min(n - 1, (i % 50) + 2 + (i % 7))]) }), want: ({ pattern, questions }) => questions.map(([a, b]) => (a === b ? pattern.length - a : (b - a) % 2 ? 0 : pattern.length - 1 - b)), breaks: 'Beginning anew for each length. About every second question agrees up to the very last stitch.', catches: ['longer-and-longer-pieces'] },
    { name: 'Largest size, two colours by chance', size: 10000, make: (r, n) => ({ pattern: r.word(n, 'ab'), questions: range(0, Math.min(1000, n)).map(() => [r.int(0, n - 1), r.int(0, n - 1)]) }), breaks: 'Counting all stitches that agree. By chance that is about every second one, but the first difference comes soon.', catches: ['Counts all stitches that agree', 'Counts the stitch that differs'] },
  ],
  random(r, n = r.int(1, 9)) {
    const pattern = n > 10 ? 'ab'.repeat(n).slice(0, n) : r.word(n, r.pick(['ab', 'ab', 'a', 'abc']))
    return { pattern, questions: range(0, r.int(1, 4)).map(() => [r.int(0, n - 1), r.int(0, n - 1)]) }
  },
  approaches: [{ code: { js: WALK } }],
}
