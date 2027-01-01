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
  cases: [
    { name: 'Both empty', in: { a: '', b: '' } },
    { name: 'One word is empty', in: { a: '', b: 'moon' } },
    { name: 'The same word twice', in: { a: 'garden', b: 'garden' } },
    { name: 'One word inside the other', in: { a: 'sea', b: 'oversea' } },
    { name: 'The other way round', in: { a: 'abcd', b: 'dcba' } },
    { name: 'One letter many times', in: { a: 'aaaaa', b: 'aa' } },
    { name: 'A double letter in only one word', in: { a: 'lab', b: 'llama' } },
    { name: 'The first equal letter is a trap', in: { a: 'zabc', b: 'abcz' } },
    { name: 'Only the last letter fits', in: { a: 'road', b: 'mild' } },
    { name: 'Long gaps in between', in: { a: 'axbxxcxd', b: 'yaybycyd' } },
  ],
  large: [200, 1000],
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
