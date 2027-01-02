// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const id = (r, c) => (r * (r + 1)) / 2 + c
const shape = (rows) => ({
  pos: rows.flatMap((row, r) => upTo(r + 1).map((c) => [c - r / 2, r * 0.8])),
  edges: rows.slice(1).flatMap((row, r) => upTo(r + 1).flatMap((c) => [[id(r, c), id(r + 1, c)], [id(r, c), id(r + 1, c + 1)]])),
})
const letters = (rows, tone = {}, paths = {}) => ({ nodes: rows.flatMap((row) => [...row]), ...shape(rows), tone, paths })
const readings = ({ rows, word }) => {
  let below = null
  for (let r = rows.length - 1; r >= 0; r--) { const last = below; below = [...rows[r]].map((x, c) => (x !== word[r] ? 0 : last ? last[c] + last[c + 1] : 1)) }
  return below[0]
}
export default {
  level: 'easy',
  sections: ['matrices', 'strings'],
  call: {
    name: 'countReadings',
    takes: {
      rows: { type: 'string[]', label: 'Triangle, row by row', least: 1, upTo: 50, most: 5, length: [1, 50], letters: 'a-z', lettersSay: 'only small letters from a to z' },
      word: { type: 'string', label: 'Code word', least: 1, upTo: 50, most: 5, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'long',
    valid: ({ rows, word }) => (rows.some((row, r) => row.length !== r + 1) ? 'The first row has 1 letter, the second 2, the third 3, and so on.' : word.length !== rows.length ? 'The word needs one letter for each row.' : undefined),
  },
  examples: [
    { in: { rows: ['l', 'aa', 'mmo', 'pipp'], word: 'lamp' }, out: 3, why: 'One way runs down the left edge. Two more meet at the m in the middle and go on to the third letter of the last row.' },
    { in: { rows: ['n', 'oo'], word: 'go' }, out: 0, why: 'The word has to begin on top, and there stands an n.' },
    { in: { rows: ['s'], word: 's' }, out: 1, why: 'One row and one letter, and it fits.' },
  ],
  hidden: [
    { name: 'One letter that does not fit', in: { rows: ['k'], word: 'z' }, breaks: 'Beginning with 1 without a look at the letter on top.', catches: ['Does not look at the letter on top'] },
    { name: 'Only the top is wrong', in: { rows: ['b', 'oo', 'ooo'], word: 'moo' }, breaks: 'Comparing the letters only from the second row on.', catches: ['Does not look at the letter on top'] },
    { name: 'Down the left edge', in: { rows: ['t', 'ae', 'xoo'], word: 'tax' }, breaks: 'Looking up a place left of the edge. In some languages index -1 is the last number of the row, without any error.', catches: ['Reads past the left edge'] },
    { name: 'Down the right edge', in: { rows: ['t', 'oa', 'eex'], word: 'tax' }, breaks: 'Keeping the number of an earlier row at a letter that does not fit.', catches: ['Leaves an old number where the letter does not fit'] },
    { name: 'Two ways meet', in: { rows: ['d', 'ii', 'xgx'], word: 'dig' }, breaks: 'Counting the last letters that can be reached. There is one g, but two ways lead to it.', catches: ['Counts letters instead of ways'] },
    { name: 'Every letter fits', in: { rows: ['e', 'ee', 'eee', 'eeee'], word: 'eeee' }, breaks: 'Changing the row in place from the left. Then the next letter adds a number that is new already.', catches: ['Changes the row above too early', 'Counts letters instead of ways'] },
    { name: 'The last letter is missing', in: { rows: ['h', 'oo', 'ppp', 'rarr'], word: 'hope' }, breaks: 'Returning the ways to the third row. The word has to be read to its end.', catches: ['Leaves an old number where the letter does not fit'] },
    { name: 'Largest size, every letter fits', size: 50, make: (r, n) => ({ rows: upTo(n).map((k) => 'e'.repeat(k + 1)), word: 'e'.repeat(n) }), want: ({ rows }) => 2 ** (rows.length - 1), breaks: 'Following each way on its own, and numbers with 32 bits. There are 563 trillion ways.', catches: ['follow-every-way', 'Counts letters instead of ways', 'Changes the row above too early', 'Reads past the left edge'] },
    { name: 'Largest size, a few do not fit', size: 50, make: 'random', want: readings, breaks: 'A few gaps do not help whoever follows the ways one by one. Most of them still go on.', catches: ['follow-every-way', 'Leaves an old number where the letter does not fit'] },
    { name: 'Largest size, no last letter', size: 50, make: (r, n) => ({ rows: upTo(n).map((k) => (k === n - 1 ? 'i' : 'e').repeat(k + 1)), word: 'e'.repeat(n) }), want: () => 0, breaks: 'Walking down every way, only to find out each time that the last letter is wrong.', catches: ['follow-every-way', 'Leaves an old number where the letter does not fit'] },
    { name: 'Largest size, another letter on top', size: 50, make: (r, n) => ({ rows: upTo(n).map((k) => (k ? 'e' : 'i').repeat(k + 1)), word: 'e'.repeat(n) }), want: () => 0, breaks: 'Beginning with 1 without a look at the letter on top.', catches: ['Does not look at the letter on top'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 5), word = r.word(size, 'aeot'), fits = n ? 0.94 : r.pick([0.6, 0.8, 0.95])
    return { rows: upTo(size).map((k) => r.list(k + 1, () => (r.chance(fits) ? word[k] : r.word(1, 'aeot'))).join('')), word }
  },
  worst: (n) => ({ rows: upTo(n).map((k) => 'e'.repeat(k + 1)), word: 'e'.repeat(n) }),
  approaches: [{ code: { js: `
function countReadings(rows, word) {
  let ways = [rows[0][0] === word[0] ? 1 : 0];             //@ top
  for (let r = 1; r < rows.length; r++) {
    const below = new Array(r + 1).fill(0);
    for (let c = 0; c <= r; c++) {
      if (rows[r][c] !== word[r]) continue;                //@ look
      const fromLeft = c > 0 ? ways[c - 1] : 0;
      const fromRight = c < r ? ways[c] : 0;
      below[c] = fromLeft + fromRight;                     //@ add
    }
    ways = below;
  }
  return ways.reduce((a, b) => a + b, 0);                  //@ end
}
` } }],
}
