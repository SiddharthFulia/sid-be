// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'medium',
  call: {
    name: 'longestCommon',
    takes: {
      a: { type: 'string', label: 'First word', least: 0, upTo: 1000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      b: { type: 'string', label: 'Second word', least: 0, upTo: 1000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int',
  },
  examples: [
    { in: { a: 'meats', b: 'teams' }, out: 3, why: '“eas” is left if you cross out m and t in “meats”, and t and m in “teams”. Four letters are not possible.' },
    { in: { a: 'pepper', b: 'paper' }, out: 4, why: '“pper” is hidden in both. The second p of “paper” can be used only once.' },
    { in: { a: 'cup', b: 'milk' }, out: 0, why: 'They have no letter in common.' },
  ],
  hidden: [
    { name: 'Both empty', in: { a: '', b: '' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One word is empty', in: { a: '', b: 'moon' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'The same word twice', in: { a: 'garden', b: 'garden' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One word inside the other', in: { a: 'sea', b: 'oversea' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The other way round', in: { a: 'abcd', b: 'dcba' }, breaks: 'Code that counts the letters both words have, in any order.', catches: ['Counts the letters both words have, in any order'] },
    { name: 'One letter many times', in: { a: 'aaaaa', b: 'aa' }, breaks: 'Code that adds 1 to the larger neighbour and not to the diagonal one.', catches: ['Adds 1 to the larger neighbour and not to the diagonal one'] },
    { name: 'A double letter in only one word', in: { a: 'lab', b: 'llama' }, breaks: 'Code that adds 1 to the larger neighbour and not to the diagonal one.', catches: ['Adds 1 to the larger neighbour and not to the diagonal one'] },
    { name: 'The first equal letter is a trap', in: { a: 'zabc', b: 'abcz' }, breaks: 'Code that takes each letter at its next place, whenever there is one.', catches: ['Counts the letters both words have, in any order', 'Takes each letter at its next place, whenever there is one'] },
    { name: 'Only the last letter fits', in: { a: 'road', b: 'mild' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Long gaps in between', in: { a: 'axbxxcxd', b: 'yaybycyd' }, breaks: 'Code that looks for a common piece without gaps.', catches: ['Looks for a common piece without gaps'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Keep or cross out each letter” runs out of time here.', catches: ['keep-or-cross-out', 'Counts the letters both words have, in any order', 'Takes each letter at its next place, whenever there is one', 'Looks for a common piece without gaps', 'Adds 1 to the larger neighbour and not to the diagonal one'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Keep or cross out each letter” runs out of time here.', catches: ['keep-or-cross-out', 'Counts the letters both words have, in any order', 'Takes each letter at its next place, whenever there is one', 'Looks for a common piece without gaps'] },
  ],
  random: (r, n) => {
    const size = () => (n ? n - r.int(0, 5) : r.int(0, 8)), pool = n ? 'abcdefgh' : r.pick(['ab', 'abc', 'abcde'])
    return { a: r.word(size(), pool), b: r.word(size(), pool) }
  },
  worst: (n) => ({ a: upTo(n).map((i) => 'abc'[i % 3]).join(''), b: upTo(n).map((i) => 'cba'[i % 3]).join('') }),
  approaches: [{ code: { js: `
function longestCommon(a, b) {
  let above = new Array(b.length + 1).fill(0);       //@ begin
  for (const x of a) {
    const row = [0];                                 //@ row
    for (let j = 1; j <= b.length; j++) {
      if (x === b[j - 1]) {
        row.push(above[j - 1] + 1);                  //@ equal
      } else {
        row.push(Math.max(above[j], row[j - 1]));    //@ differ
      }
    }
    above = row;
  }
  return above[b.length];                            //@ end
}
` } }],
}
