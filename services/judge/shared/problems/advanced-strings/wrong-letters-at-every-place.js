// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const letters = (n) => `${n} ${n === 1 ? 'letter' : 'letters'}`
const SMALL = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'easy',
  sections: ['strings', 'sliding-window'],
  call: {
    name: 'lettersToChange',
    takes: {
      rail: { type: 'string', label: 'Letters on the rail', least: 1, upTo: 5000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      word: { type: 'string', label: 'New word', least: 1, upTo: 200, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { rail: 'cabaret', word: 'tea' }, out: [3, 2, 3, 3, 2], why: 'At the second place, “aba”, the last a can stay. At the last one, “ret”, it is the e in the middle. At the others no letter agrees.' },
    { in: { rail: 'popcorn', word: 'corn' }, out: [3, 4, 4, 0], why: 'The word stands at the end of the rail already, so nothing has to be changed there. At the first place the o can stay.' },
    { in: { rail: 'gala', word: 'premiere' }, out: [], why: 'The word has 8 letters and the rail only 4. It fits nowhere.' },
  ],
  hidden: [
    { name: 'One letter, one letter', in: { rail: 'k', word: 'k' }, breaks: 'Running over the places with `<` where `<=` is needed. The only place is the first and the last one at once.', catches: ['Forgets the last place'] },
    { name: 'The word is longer', in: { rail: 'do', word: 'door' }, breaks: 'Trying the first place without asking whether the word fits. There is no place, so the list is empty.', catches: ['Tries the first place in any case'] },
    { name: 'As long as the rail', in: { rail: 'opera', word: 'ocean' }, breaks: 'Forgetting the one place there is. o and e agree, and three letters have to be changed.', catches: ['Forgets the last place', 'Stops at the first wrong letter'] },
    { name: 'The word hangs over', in: { rail: 'abcab', word: 'abc' }, breaks: 'Going on to the last letters of the rail. There are three places here, not five.', catches: ['Lets the word hang over the end'] },
    { name: 'Nothing agrees', in: { rail: 'lemon', word: 'up' }, breaks: 'Counting the letters that may stay. That gives 0 everywhere, but both letters have to be changed.', catches: ['Counts the letters that can stay'] },
    { name: 'The same letters in another order', in: { rail: 'teatea', word: 'eat' }, breaks: 'Asking only whether a letter is there at all. “tea” has all letters of “eat”, and none at its place.', catches: ['Looks only at which letters are there'] },
    { name: 'Equal letters all the way', in: { rail: 'aaaaaa', word: 'aaaa' }, breaks: 'Moving on by the length of the word. The places overlap, and there are three of them.', catches: ['Jumps on by the whole word'] },
    { name: 'Largest size, letters by chance', size: 5000, make: 'random', breaks: 'Stopping at the first wrong letter. Nearly every place has some letters that agree and many that do not.', catches: ['Stops at the first wrong letter', 'Counts the letters that can stay', 'Looks only at which letters are there'] },
    { name: 'Largest size, one letter all through', size: 5000, make: (r, n) => ({ rail: 'a'.repeat(n), word: 'a'.repeat(Math.min(200, n)) }), breaks: 'Letting the word hang over the end, or leaving out the last place. Every letter agrees, so only the number of zeros can be wrong.', catches: ['Lets the word hang over the end', 'Forgets the last place'] },
    { name: 'Largest size, two letters in turns', size: 5000, make: (r, n) => ({ rail: 'ab'.repeat(n).slice(0, n), word: 'ab'.repeat(n).slice(0, Math.min(200, n)) }), breaks: 'Stopping at the first wrong letter. The numbers go up and down between 0 and the whole length of the word.', catches: ['Stops at the first wrong letter'] },
    { name: 'Largest size, a word of one letter', size: 5000, make: (r, n) => ({ rail: r.word(n, 'xyz'), word: 'z' }), breaks: 'Forgetting the last place, which is the last letter of the rail here.', catches: ['Forgets the last place'] },
  ],
  random(r, n = r.int(1, 8)) {
    if (n <= 8) return { rail: r.word(n, r.pick(['ab', 'abc'])), word: r.word(r.chance(0.15) ? n + r.int(1, 2) : r.int(1, n), r.pick(['ab', 'abc'])) }
    return { rail: r.word(n, SMALL), word: r.word(Math.min(200, Math.max(1, n >> 1)), SMALL) }
  },
  worst: (n) => ({ rail: 'a'.repeat(n), word: 'a'.repeat(Math.max(1, n >> 1)) }),
  approaches: [{ code: { js: `
function lettersToChange(rail, word) {
  const places = rail.length - word.length + 1;
  if (places < 1) return [];                              //@ none
  const spots = new Map();                                //@ begin
  for (let j = 0; j < word.length; j++) {                 //@ begin
    if (!spots.has(word[j])) spots.set(word[j], []);      //@ begin
    spots.get(word[j]).push(j);                           //@ begin
  }
  const stay = Array(places).fill(0);                     //@ begin
  for (let i = 0; i < rail.length; i++) {                 //@ report
    for (const j of spots.get(rail[i]) || []) {           //@ report
      if (i - j >= 0 && i - j < places) stay[i - j]++;    //@ add
    }
  }
  return stay.map((count) => word.length - count);        //@ end
}
` } }],
}
