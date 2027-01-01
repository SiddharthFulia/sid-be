// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'mostPieces',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'cocoacoco' }, out: 5, why: 'Cut it into co, co, a, co and co. With “coco” as the first piece there would be only three.' },
    { in: { text: 'entente' }, out: 5, why: 'The pieces are e, nt, e, nt and e. The one in the middle has no partner.' },
    { in: { text: 'hotshot' }, out: 3, why: 'The pieces are hot, s and hot. No shorter piece stands at both ends.' },
    { in: { text: 'tomtom' }, out: 2, why: '“tom” twice, and nothing is left in the middle.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Code that counts the piece in the middle as a pair.', catches: ['Counts the piece in the middle as a pair'] },
    { name: 'Nothing fits', in: { text: 'garden' }, breaks: 'Code that counts the piece in the middle as a pair.', catches: ['Counts the piece in the middle as a pair'] },
    { name: 'All letters equal, odd', in: { text: 'eeeee' }, breaks: 'Code that takes the longest pair first.', catches: ['Takes the longest pair first', 'Forgets the piece in the middle', 'Counts the piece in the middle as a pair'] },
    { name: 'All letters equal, even', in: { text: 'zzzzzz' }, breaks: 'Code that takes the longest pair first.', catches: ['Takes the longest pair first'] },
    { name: 'The same backwards', in: { text: 'level' }, breaks: 'Code that forgets the piece in the middle.', catches: ['Forgets the piece in the middle', 'Counts the piece in the middle as a pair'] },
    { name: 'A longer pair can be cut into three', in: { text: 'onionsonion' }, breaks: 'Code that reads the piece at the end backwards.', catches: ['Takes the longest pair first', 'Forgets the piece in the middle', 'Reads the piece at the end backwards', 'Counts the piece in the middle as a pair'] },
    { name: 'The two pieces would overlap', in: { text: 'ababa' }, breaks: 'Code that forgets the piece in the middle, or that counts the piece in the middle as a pair.', catches: ['Forgets the piece in the middle', 'Counts the piece in the middle as a pair'] },
    { name: 'Only the first and last letter agree', in: { text: 'stress' }, breaks: 'Code that forgets the piece in the middle, or that counts the piece in the middle as a pair.', catches: ['Forgets the piece in the middle', 'Counts the piece in the middle as a pair'] },
    { name: 'Pieces of several lengths', in: { text: 'thedogandacatadogandthe' }, breaks: 'Code that reads the piece at the end backwards, or that takes the longest pair first.', catches: ['Takes the longest pair first', 'Forgets the piece in the middle', 'Reads the piece at the end backwards', 'Counts the piece in the middle as a pair'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Try every pair, from the middle outwards” runs out of time here.', catches: ['try-every-pair', 'Takes the longest pair first', 'Forgets the piece in the middle', 'Reads the piece at the end backwards', 'Counts the piece in the middle as a pair'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every pair, from the middle outwards” runs out of time here.', catches: ['try-every-pair', 'Counts the piece in the middle as a pair'] },
  ],
  random(r, n = r.int(1, 9)) {
    const small = n <= 20, letters = small ? 'ab' : r.pick(['ab', 'abc', 'abcdefgh']), pieces = []
    let used = 0
    for (let size = r.int(1, small ? 3 : 40); 2 * (used + size) <= n; size = r.int(1, small ? 3 : 40)) { pieces.push(r.word(size, letters)); used += size }
    return { text: pieces.join('') + r.word(n - 2 * used, letters) + pieces.reverse().join('') }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b` }),
  approaches: [{ code: { js: `
const P = 100000000000031;

function mostPieces(text) {
  const code = (i) => text.charCodeAt(i) - 96;
  let left = 0, right = text.length, pieces = 0;
  let size = 1, a = 0, b = 0, power = 1;                  //@ begin
  while (left + 2 * size <= right) {
    a = (a * 31 + code(left + size - 1)) % P;             //@ grow
    b = (code(right - size) * power + b) % P;             //@ grow
    if (a === b && text.slice(left, left + size) === text.slice(right - size, right)) {   //@ alike
      pieces += 2;                                        //@ cut
      left += size;                                       //@ cut
      right -= size;                                      //@ cut
      size = 1; a = 0; b = 0; power = 1;                  //@ cut
    } else {
      size++;                                             //@ longer
      power = (power * 31) % P;                           //@ longer
    }
  }
  return left < right ? pieces + 1 : pieces;              //@ middle
}
` } }],
}
