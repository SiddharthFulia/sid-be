// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ALL = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['strings', 'hashing'],
  call: {
    name: 'countPieces',
    takes: {
      beads: { type: 'string', label: 'Colours of the beads', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 12 },
      k: { type: 'int', label: 'Beads in a bracelet k', min: 1, max: 26, most: 26 },
    },
    gives: 'int',
  },
  examples: [
    { in: { beads: 'carpetrap', k: 5 }, out: 4, why: '“carpe”, “arpet”, “petra” and “etrap” have five different letters. “rpetr” has two r. What begins further right is shorter than five.' },
    { in: { beads: 'tomtom', k: 3 }, out: 4, why: '“tom”, “omt”, “mto” and “tom” once more. The last one looks like the first, but it hangs at another place.' },
    { in: { beads: 'pearl', k: 7 }, out: 0, why: 'Five beads are not enough for a bracelet of seven.' },
  ],
  hidden: [
    { name: 'One bead', in: { beads: 'x', k: 1 }, breaks: 'Code that compares neighbours and finds none. A single bead is a good piece.' },
    { name: 'Fewer beads than asked for', in: { beads: 'ab', k: 5 }, breaks: 'Taking what is left when the string ends. “ab” has no double, but it is no piece of five.', catches: ['Counts pieces that are too short'] },
    { name: 'The double leaves', in: { beads: 'aabc', k: 3 }, breaks: 'Noting a double when it comes and forgetting to cross it out when it goes. “abc” is good.', catches: ['Never forgets a double'] },
    { name: 'Equal beads far apart', in: { beads: 'abcadb', k: 4 }, breaks: 'Comparing each bead only with the next one. In “abca” the two a hang at the ends.', catches: ['Looks only at neighbours'] },
    { name: 'Good beads behind a double', in: { beads: 'abcadef', k: 4 }, breaks: 'Starting to count from 1 again at every double. Behind the first a, “bcad” is good already.', catches: ['Starts afresh at every double'] },
    { name: 'An old copy lies outside', in: { beads: 'cbbc', k: 3 }, breaks: 'Letting the left border jump back. At the last c the other c is long gone, and the border has to stay behind the first b.', catches: ['Lets the left border jump back'] },
    { name: 'Three times the same', in: { beads: 'cccb', k: 2 }, breaks: 'Raising the number of doubles at each further copy and lowering it only once. “cb” at the end is good.', catches: ['Counts a third copy as a new double'] },
    { name: 'The same piece again and again', in: { beads: 'xyxyxy', k: 2 }, breaks: 'Collecting the pieces in a set. There are only two different ones, but five places.', catches: ['Counts equal pieces once'] },
    { name: 'All different', in: { beads: 'planet', k: 3 }, breaks: 'Counting longer pieces as well. Only the four with exactly three beads are asked for.', catches: ['Counts longer pieces too'] },
    { name: 'The whole alphabet', in: { beads: ALL, k: 26 }, breaks: 'A list of counts without room for the last letter, or a loop that ends before the only place.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Any slip in the counts that shows only once in a while. All 26 colours come and go.', catches: ['Never forgets a double', 'Starts afresh at every double'] },
    { name: 'Largest size, the alphabet in turn', size: 200000, make: 'worst', want: ({ beads }) => beads.length - 25, breaks: 'Copying the rest of the string at every place. All 26 letters have to be read to know that a piece is good.', catches: ['Counts equal pieces once'] },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ beads: 'q'.repeat(n), k: 2 }), want: () => 0, breaks: 'Counting doubles without end. Every piece has the same colour twice, so the answer is 0.', catches: ['Counts pieces that are too short'] },
  ],
  random: (r, n = r.int(1, 10)) => (n > 12 ? { beads: r.word(n, ALL), k: 8 } : { beads: r.word(n, r.pick(['abc', 'abcdef', 'abcdefghij'])), k: r.int(1, 5) }),
  worst: (n) => ({ beads: Array.from({ length: n }, (_, i) => ALL[i % 26]).join(''), k: 26 }),
  approaches: [{ code: { js: `
function countPieces(beads, k) {
  const last = new Map();                            //@ begin
  let left = 0, pieces = 0;                          //@ begin
  for (let i = 0; i < beads.length; i++) {
    const before = last.get(beads[i]) ?? -1;         //@ look
    if (before >= left) left = before + 1;           //@ jump
    last.set(beads[i], i);                           //@ note
    if (i - left + 1 >= k) pieces++;                 //@ hit
  }
  return pieces;                                     //@ end
}
` } }],
}
