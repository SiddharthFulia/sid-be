// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'
export default {
  level: 'very hard',
  sections: ['strings', 'backtracking'],
  call: {
    name: 'wordNumber',
    takes: {
      sign: { type: 'string', label: 'Letters of the sign', least: 1, upTo: 100000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'long', label: 'Number of the word', min: 1, max: 1000000000000000 },
    },
    gives: 'string',
  },
  examples: [
    { in: { sign: 'noon', k: 8 }, out: 'on', why: 'The ten words in order: n, nn, no, non, noo, noon, o, on, oo, oon. Number 8 is on.' },
    { in: { sign: 'aha', k: 4 }, out: 'aha', why: 'The words are a, aa, ah, aha, h, ha. The a can be lit in two places, but it is in the list once.' },
    { in: { sign: 'bar', k: 8 }, out: '', why: 'Three different letters give seven words, a, ar, b, ba, bar, br and r. There is no number 8.' },
  ],
  hidden: [
    { name: 'A single letter', in: { sign: 'z', k: 1 }, breaks: 'Code that gives a place to the word without letters. The first word is z.', catches: ['Gives the empty word a number'] },
    { name: 'One more than there are', in: { sign: 'ab', k: 4 }, breaks: 'Counting the empty word as well. Only a, ab and b exist, so number 4 is an empty text.', catches: ['Gives the empty word a number'] },
    { name: 'The same letter three times', in: { sign: 'aaa', k: 2 }, breaks: 'Counting ways and not words. One letter can be lit in three ways, but a is one word and aa is the second.', catches: ['Counts equal words several times'] },
    { name: 'The short word first', in: { sign: 'ab', k: 1 }, breaks: 'Putting a word behind the longer ones that begin with it. a comes before ab.', catches: ['Puts a word behind its longer ones'] },
    { name: 'Not by length', in: { sign: 'abc', k: 2 }, breaks: 'Sorting by length first. In a dictionary ab comes before b.', catches: ['Sorts by length first'] },
    { name: 'A letter that comes again', in: { sign: 'abca', k: 3 }, breaks: 'Going on from the last a. Nothing follows there, but from the first a you still get aa, ab and aba.', catches: ['Goes on from the last copy'] },
    { name: 'Twice through the alphabet', make: () => ({ sign: LETTERS + LETTERS, k: 5000000000 }), want: () => 'abcdefghijklmnopqrstwzbcdefgioprstuxy', breaks: 'Counts that overflow. This sign has over 4 million billion words, far beyond 32 bits.', catches: ['make-and-sort', 'word-by-word', 'Counts in 32 bits'] },
    { name: 'Twelve letters, sixty times', make: () => ({ sign: LETTERS.slice(0, 12).repeat(60), k: 1000 }), breaks: 'Cutting off only after the sum. Twelve counts of 10 to the power of 18 each are too much for 64 bits, and the total turns negative.', catches: ['make-and-sort', 'Counts in 32 bits'] },
    { name: 'A hundred thousand letters by chance', make: (r) => ({ sign: r.word(100000, LETTERS), k: 50000 }), breaks: 'Making the whole list although word number 50,000 is near the front. The number of all words has thousands of digits here.', catches: ['make-and-sort'] },
    { name: 'The same letter everywhere', make: () => ({ sign: 'a'.repeat(100000), k: 100000 }), want: () => 'a'.repeat(100000), breaks: 'Searching for the next a from the beginning each time. The word has 100,000 letters, and each one needs its next place.', catches: ['make-and-sort'] },
    { name: 'Largest size, largest number', make: () => ({ sign: 'a'.repeat(99950) + 'bc'.repeat(25), k: 1000000000000000 }), want: () => `${'a'.repeat(81195)}cccccbbcbcccbcbccbcbcbcbbbcccbcbcbbc`, breaks: 'Counts that are cut off too low. Behind most places there are more than a million billion endings, and the last 50 letters need exact numbers.', catches: ['make-and-sort', 'word-by-word', 'Counts in 32 bits'] },
    { name: 'Fewer than a million billion', make: () => ({ sign: 'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvw', k: 1000000000000000 }), want: () => '', breaks: 'Walking on without a look at the total. The 49 letters give about half a million billion words, so this number does not exist.', catches: ['make-and-sort', 'word-by-word'] },
  ],
  random: (r, n = null) => (n ? { sign: r.word(n, LETTERS), k: r.int(1, 1000) } : { sign: r.word(r.int(1, 6), r.pick(['ab', 'abc', 'eno'])), k: r.int(1, r.pick([4, 12, 30])) }),
  worst: (n) => ({ sign: range(0, n).map((i) => 'az'[(i * i + i * 3) % 7 & 1]).join(''), k: 1000000000000000 }),
  approaches: [{ code: { js: `
function wordNumber(sign, k) {
  const n = sign.length, limit = 1e15 + 1;
  const letters = Array.from(sign, (letter) => letter.charCodeAt(0) - 97);
  const later = new Array(n).fill(n), nearest = new Array(26).fill(n);
  const opens = new Array(26).fill(0);
  const count = new Array(n + 1).fill(1);              //@ begin
  for (let i = n - 1; i >= 0; i--) {
    const c = letters[i];
    later[i] = nearest[c];
    nearest[c] = i;
    opens[c] = count[i + 1];                           //@ count
    let sum = 1;                                       //@ count
    for (const ways of opens) sum = Math.min(limit, sum + ways);  //@ count
    count[i] = sum;                                    //@ count
  }
  if (k >= count[0]) return '';                        //@ check

  const word = [];
  let place = 0;
  while (k > 0) {
    let c = 0;
    while (nearest[c] === n || k > count[nearest[c] + 1]) {
      if (nearest[c] < n) k -= count[nearest[c] + 1];  //@ skip
      c++;
    }
    const j = nearest[c];
    word.push(sign[j]);                                //@ take
    k--;                                               //@ take
    for (; place <= j; place++) nearest[letters[place]] = later[place];
  }
  return word.join('');                                //@ end
}
` } }],
}
