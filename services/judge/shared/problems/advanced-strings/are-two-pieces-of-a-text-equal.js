// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'samePieces',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 200000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      questions: { type: 'int[][]', label: 'Questions', min: 0, max: 200000, least: 0, upTo: 100000, most: 5 },
    },
    gives: 'bool[]',
    valid({ text, questions }) {
      if (questions.some((q) => q.length !== 3)) return 'Questions: each needs two places and a length, such as [0, 6, 3].'
      if (questions.some((q) => q[2] < 1)) return 'Questions: a piece has at least one letter.'
      const far = questions.find(([a, b, length]) => Math.max(a, b) + length > text.length)
      if (far) return `Questions: a piece of [${far.join(', ')}] goes beyond the end of the text.`
    },
  },
  examples: [
    { in: { text: 'tomatotom', questions: [[0, 6, 3], [0, 4, 3], [0, 5, 2], [4, 6, 2]] }, out: [true, false, false, true], why: '“tom” is “tom”. “tom” is not “tot”. “to” is not “ot”, although the letters are the same. “to” is “to”.' },
    { in: { text: 'lalala', questions: [[0, 2, 4], [1, 3, 3], [0, 1, 2]] }, out: [true, true, false], why: 'The pieces from 0 and from 2 overlap, and both read “lala”.' },
    { in: { text: 'kiwi', questions: [[1, 3, 1], [0, 0, 4]] }, out: [true, true], why: 'Both single letters are an i. And a piece is always equal to itself.' },
  ],
  hidden: [
    { name: 'One letter, asked against itself', in: { text: 'k', questions: [[0, 0, 1]] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'No question', in: { text: 'melon', questions: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Only the last letter differs', in: { text: 'plumsplumb', questions: [[0, 5, 5], [0, 5, 4]] }, breaks: 'Code that covers only the front of a piece with a known length.', catches: ['Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up', 'Covers only the front of a piece with a known length'] },
    { name: 'Only the first letter differs', in: { text: 'hatscats', questions: [[0, 4, 4], [1, 5, 3]] }, breaks: 'Code that takes the third number for the place where the piece ends.', catches: ['Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up'] },
    { name: 'The same letters in another order', in: { text: 'listensilent', questions: [[0, 6, 6]] }, breaks: 'Code that compares only which letters occur, not their order.', catches: ['Compares only which letters occur, not their order'] },
    { name: 'All letters equal', in: { text: 'aaaaaaaa', questions: [[0, 1, 7], [0, 5, 3], [2, 3, 1]] }, breaks: 'Code that subtracts the beginning without moving it up.', catches: ['Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up'] },
    { name: 'The second piece stands in front', in: { text: 'papaya', questions: [[2, 0, 2], [3, 1, 3], [5, 1, 1]] }, breaks: 'Code that takes the third number for the place where the piece ends, or that subtracts the beginning without moving it up.', catches: ['Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up'] },
    { name: 'A difference in the middle', in: { text: 'abcdefgabcxefg', questions: [[0, 7, 7], [0, 7, 3], [4, 11, 3]] }, breaks: 'Code that takes the third number for the place where the piece ends, or that subtracts the beginning without moving it up.', catches: ['Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up'] },
    { name: 'Random, size 200,000', size: 200000, make: 'random', breaks: 'Code that compares only which letters occur, not their order.', catches: ['Compares only which letters occur, not their order', 'Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up', 'Covers only the front of a piece with a known length'], near: ['letter-by-letter: js, python, java'] },
    { name: 'Hardest, size 200,000', size: 200000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Compare letter by letter” runs out of time here.', catches: ['letter-by-letter', 'Takes the third number for the place where the piece ends', 'Subtracts the beginning without moving it up', 'Covers only the front of a piece with a known length'] },
  ],
  random(r, n = r.int(2, 9)) {
    const big = n > 9, period = r.int(1, big ? 40 : 4), piece = r.word(period, 'abc')
    const letters = [...piece.repeat(Math.ceil(n / period))].slice(0, n)
    for (let k = 0; k < (big ? n / 5000 + 3 : 1); k++) letters[r.int(0, n - 1)] = r.pick(['a', 'b', 'z'])
    const one = () => { const a = r.int(0, n - 1), b = r.chance(0.7) ? (a + period * r.int(1, 3)) % n : r.int(0, n - 1); return [a, b, r.int(1, n - Math.max(a, b))] }
    return { text: letters.join(''), questions: r.list(big ? Math.floor(n / 2) : r.int(1, 4), one) }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b`, questions: Array.from({ length: Math.floor(n / 2) }, (_, i) => [i % (n >> 2), (n >> 1) - (i % 2), n - (n >> 1)]) }),
  approaches: [{ code: { js: `
const PRIME = 1000000007, BASE = 31;
// A product of two remainders has up to 60 bits. Two parts keep it exact.
const times = (a, b) => (((a * (b >>> 16)) % PRIME) * 65536 + a * (b & 65535)) % PRIME;

function samePieces(text, questions) {
  const prints = [0], power = [1];                        //@ begin
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 96;
    prints.push((prints[i] * BASE + digit) % PRIME);      //@ build
    power.push((power[i] * BASE) % PRIME);
  }

  function piece(start, length) {
    const before = times(prints[start], power[length]);   //@ piece
    return (prints[start + length] - before + PRIME) % PRIME;   //@ piece
  }

  const answer = [];
  for (const [a, b, length] of questions) {
    answer.push(piece(a, length) === piece(b, length));   //@ ask
  }
  return answer;                                          //@ end
}
` } }],
}
