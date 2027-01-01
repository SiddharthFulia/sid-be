// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['bits'],
  call: {
    name: 'canMirror',
    takes: {
      text: { type: 'string', label: 'Colours of the beads', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 100000, most: 10 },
      questions: { type: 'int[][]', label: 'Start, end, replacements', min: 0, max: 100000, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'bool[]',
    valid: ({ text, questions }) => {
      if (questions.some((q) => q.length !== 3)) return 'Each question needs three numbers: start, end and replacements.'
      return questions.some(([start, end]) => start > end || end >= text.length) ? 'Each piece has to lie inside the text, and its start not behind its end.' : undefined
    },
  },
  examples: [
    { in: { text: 'coconuts', questions: [[0, 6, 1], [0, 7, 1], [1, 4, 1]] }, out: [true, false, true], why: 'In “coconut” only n, u and t have no partner. With a second n for the t, “conunoc” comes out. “coconuts” would need two replacements. “ocon” becomes “occo” with a c for the n.' },
    { in: { text: 'pizza', questions: [[2, 3, 0], [0, 4, 0], [0, 4, 1]] }, out: [true, false, true], why: '“zz” is fine as it is. In “pizza” the letters p, i and a stand alone: one may go to the middle, and one replacement makes the other two equal.' },
    { in: { text: 'moss', questions: [[0, 3, 0], [0, 3, 1], [1, 1, 0]] }, out: [false, true, true], why: 'With m and o left over, one replacement is needed. A piece of one bead always reads the same from both ends.' },
  ],
  hidden: [
    { name: 'One bead', in: { text: 'q', questions: [[0, 0, 0]] }, breaks: 'Rounding half a replacement up. A single bead has no partner and needs none, because it is the middle itself.', catches: ['Forgets that one letter may stay in the middle', 'Needs a replacement for each letter left over'] },
    { name: 'Two beads', in: { text: 'xy', questions: [[0, 1, 0], [0, 1, 1]] }, breaks: 'A count that stops before the last bead. Then only the x is seen, and one bead alone needs nothing.', catches: ['Leaves out the last bead of the piece'] },
    { name: 'Partners side by side', in: { text: 'aabb', questions: [[0, 3, 0]] }, breaks: 'Comparing the beads in the order they hang in. As abba this piece needs no replacement.', catches: ['Leaves the beads in their order', 'Counts the different colours'] },
    { name: 'Beads in front of the piece', in: { text: 'abcabc', questions: [[3, 5, 0], [0, 5, 0]] }, breaks: 'Counting from the first bead of the string. Up to place 5 each colour comes twice, but the first piece holds each only once.', catches: ['Counts from the first bead of the string'] },
    { name: 'The same piece asked twice', in: { text: 'abca', questions: [[0, 1, 0], [0, 1, 0]] }, breaks: 'Counts that are not set back to 0. The second time a and b seem to occur twice, and the answer turns into true.', catches: ['Keeps the counts of the question before'] },
    { name: 'More replacements than beads', in: { text: 'abcdef', questions: [[0, 5, 100000], [0, 5, 3], [0, 5, 2]] }, breaks: 'Asking for exactly as many replacements as are needed. Three are enough here, and 100,000 are allowed.', catches: ['Wants exactly the number that is needed'] },
    { name: 'All 26 colours', in: { text: 'abcdefghijklmnopqrstuvwxyz', questions: [[0, 25, 12], [0, 25, 13], [0, 24, 12]] }, breaks: 'Room for 25 letters only. Without the z, 12 replacements would look like enough for the whole alphabet.', catches: ['Needs a replacement for each letter left over'] },
    { name: 'Largest size, one colour', size: 100000, make: (r, n) => ({ text: 'z'.repeat(n), questions: Array.from({ length: n }, (_, i) => [Math.min(i % 7, n - 1 - (i % 5)), n - 1 - (i % 5), 0]) }), want: ({ questions }) => questions.map(() => true), breaks: 'Counting nearly the whole text 100,000 times. And an odd number of z needs no replacement either.', catches: ['count-each-time', 'Needs a replacement for each letter left over', 'Forgets that one letter may stay in the middle'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Walking through each piece: 100,000 pieces of every length, a third of the text on average.', catches: ['count-each-time', 'Counts from the first bead of the string'] },
    { name: 'Largest size, just enough or not', size: 100000, make: 'worst', breaks: 'An error by one anywhere. These pieces have 24 to 26 letters left over, and 11, 12 or 13 replacements are just enough or just too few.', catches: ['count-each-time', 'Leaves out the last bead of the piece'] },
  ],
  random: (r, n = r.int(1, 8)) => ({
    text: r.word(n, r.pick(n > 8 ? ['abcdefghijklmnopqrstuvwxyz'] : ['ab', 'abc', 'abcdef', 'abcdefghij'])),
    questions: r.list(n > 8 ? n : r.int(1, 4), () => { const [a, b] = [r.int(0, n - 1), r.int(0, n - 1)]; return [Math.min(a, b), Math.max(a, b), r.int(0, n > 8 ? 13 : 3)] }),
  }),
  worst: (n) => ({
    text: Array.from({ length: n }, (_, i) => String.fromCharCode(97 + (i < n / 2 ? i % 26 : (n - 1 - i) % 26))).join(''),
    questions: Array.from({ length: n }, (_, i) => { const here = Math.min((i * 3) % 29, n >> 3), cut = Math.min(here + 24 + (i % 5), n >> 1); return [cut, n - 1 - here, 11 + ((i >> 2) % 3)] }),
  }),
  approaches: [{ code: { js: `
function canMirror(text, questions) {
  const lamps = [0];                                            //@ begin
  for (let i = 0; i < text.length; i++) {
    lamps.push(lamps[i] ^ (1 << (text.charCodeAt(i) - 97)));    //@ flip
  }
  const answers = [];
  for (const [start, end, changes] of questions) {
    let odd = 0;                                                //@ differ
    for (let rest = lamps[start] ^ lamps[end + 1]; rest; rest &= rest - 1) odd++;   //@ differ
    answers.push(Math.floor(odd / 2) <= changes);               //@ answer
  }
  return answers;                                               //@ end
}
` } }],
}
