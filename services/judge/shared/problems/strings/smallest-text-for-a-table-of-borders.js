// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const bordersOf = (text) => { const out = []; let k = 0; for (let i = 0; i < text.length; i++) { while (k && text[i] !== text[k]) k = out[k - 1]; if (i && text[i] === text[k]) k++; out.push(k) } return out }
const doubled = (n) => { let text = ''; for (let k = 0; text.length < n; k++) text += ABC[k] + text; return text.slice(0, n) }
export default {
  level: 'very hard',
  sections: ['greedy'],
  call: {
    name: 'textFromBorders',
    takes: { borders: { type: 'int[]', label: 'Border lengths', min: 0, max: 200000, least: 1, upTo: 200000, most: 10 } },
    gives: 'string',
  },
  examples: [
    { in: { borders: [0, 0, 1, 1, 2, 3, 0] }, out: 'abaabac', why: 'The last number is 0. An a there would make the border “abaa”, and a b the border “ab”. So c is the first letter that is possible.' },
    { in: { borders: [0, 1, 0, 1, 2, 2] }, out: 'aabaaa', why: 'The second number is 1, so the text begins with two equal letters. The last number makes the last two letters an “aa” again.' },
    { in: { borders: [0, 1, 1] }, out: '', why: 'The text begins with “aa”. For a border of 1 the third letter would have to be an a, but then “aa” is a border, and the number would be 2.' },
  ],
  hidden: [
    { name: 'One letter', in: { borders: [0] }, breaks: 'Beginning with the second letter and returning nothing. One letter has no border, and the smallest is a.' },
    { name: 'A border as long as its text', in: { borders: [1, 0] }, breaks: 'Skipping the first number because it always is 0. A single letter cannot have a border, so no text fits.' },
    { name: 'A number far too large', in: { borders: [0, 200000, 1] }, breaks: 'Reading the letter at place 200,000 of a text that has one letter so far.' },
    { name: 'Nothing but zeros', in: { borders: [0, 0, 0, 0] }, breaks: 'Taking a new letter at each 0. Only the a is forbidden here, so b may come again and again.', catches: ['A new letter at each 0', 'Only different from the letter before'] },
    { name: 'The third letter of the alphabet', in: { borders: [0, 0, 1, 0] }, breaks: 'Believing that two letters are enough. After “aba” an a makes a border, and so does a b.', catches: ['Always b at a 0'] },
    { name: 'Forbidden further down the chain', in: { borders: [0, 0, 1, 0, 1, 2, 3, 0] }, breaks: 'Forbidding only the letter behind the longest border. Behind “aba” stands a c, but behind the shorter border “a” stands a b.', catches: ['Looks only behind the longest border', 'Always b at a 0'] },
    { name: 'Up by two', in: { borders: [0, 0, 2] }, breaks: 'Copying the second letter without a look at the number before. From one place to the next a border grows by one letter at most.' },
    { name: 'A longer border is there as well', in: { borders: [0, 0, 1, 2, 1] }, breaks: 'Being content that the number is the length of some border. “ababa” has a border of 1, but also one of 3.', catches: ['Accepts a border that is not the longest', 'Trusts the list'] },
    { name: 'A run that stops growing', in: { borders: [0, 1, 2, 2] }, breaks: 'Copying the second letter after “aaa” and being content with a border of 2. “aaaa” has one of 3.', catches: ['Accepts a border that is not the longest', 'Trusts the list'] },
    { name: 'No border of this length', in: { borders: [0, 0, 1, 1, 2, 3, 3] }, breaks: 'Copying the letter and trusting the number. The third letter at the end gives “abaabaa”, and its longest border has 4 letters.', catches: ['Trusts the list'] },
    { name: 'Largest size, two letters in turn', size: 200000, make: 'worst', want: ({ borders }) => 'ab'.repeat(borders.length).slice(0, borders.length), breaks: 'Trying an a first at every place. At every second one it walks through up to 100,000 borders before it fails.', catches: ['every-letter-every-length', 'every-letter-along-the-chain'] },
    { name: 'Largest size, letters up to r', size: 200000, make: (r, n) => ({ borders: bordersOf(doubled(n)) }), want: ({ borders }) => doubled(borders.length), breaks: 'Keeping room for a few letters only. 18 of them are needed here, and the last one first at place 131,072.', catches: ['every-letter-every-length', 'Always b at a 0'] },
    { name: 'Largest size, up and down', size: 200000, make: (r, n) => { const q = Math.max(1, n >> 2), borders = bordersOf(`${'a'.repeat(q)}b${'a'.repeat(q)}`); while (borders.length < n) borders.push(borders.at(-1) ? 0 : q); return { borders } }, want: () => '', breaks: 'Leaving impossible jumps to the check at the end. Then nearly 50,000 zeros walk down the same chain of 50,000 borders.', catches: ['every-letter-every-length'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ borders: bordersOf(r.word(n, 'abc')) }), breaks: 'Writing the lost text as it was. It can have a c where a b is allowed, and then another text comes first.', catches: ['every-letter-every-length'] },
    { name: 'Largest size, last number wrong', size: 200000, make: (r, n) => { const piece = `ab${r.word(n >> 2, 'ab')}`, borders = bordersOf(piece.repeat(5).slice(0, n)); borders[n - 1] -= borders[n - 1] > 0 ? 1 : -n; return { borders } }, want: () => '', breaks: 'Stopping the check before the last number. All numbers but this one belong to a real text.', catches: ['every-letter-every-length', 'Trusts the list'] },
  ],
  random(r, n = r.int(1, 10)) {
    const abc = r.pick(['ab', 'ab', 'abc']), piece = r.word(r.int(1, Math.max(1, n >> 1)), abc)
    const text = [...(r.chance(0.4) ? r.word(n, abc) : piece.repeat(n).slice(0, n))]
    if (r.chance(0.5)) text[r.int(0, n - 1)] = r.pick(['a', 'b', 'c'])
    const borders = bordersOf(text)
    if (r.chance(0.25)) { const i = r.int(0, n - 1); borders[i] = r.int(0, Math.max(1, i)) }
    return { borders }
  },
  worst: (n) => ({ borders: range(0, n).map((i) => Math.max(0, i - 1)) }),
  approaches: [{ code: { js: `
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function longestBorders(text) {
  const out = [];
  let k = 0;
  for (let i = 0; i < text.length; i++) {
    while (k > 0 && text[i] !== text[k]) k = out[k - 1];
    if (i > 0 && text[i] === text[k]) k++;
    out.push(k);
  }
  return out;
}

function textFromBorders(borders) {
  const border = [0, ...borders], text = [];
  for (let i = 1; i < border.length; i++) {              //@ read
    const size = border[i];                              //@ read
    if (size > 0) {                                      //@ read
      if (size >= i || size > border[i - 1] + 1) {       //@ copy
        return '';                                       //@ jump
      }
      text.push(text[size - 1]);                         //@ copy
      continue;                                          //@ copy
    }
    const forbidden = new Set(text.slice(0, 1));         //@ board
    for (let k = border[i - 1]; k > 0; k = border[k]) {  //@ board
      forbidden.add(text[k]);                            //@ down
    }
    let letter = 0;                                      //@ choose
    while (forbidden.has(LETTERS[letter])) letter++;     //@ choose next
    text.push(LETTERS[letter]);                          //@ choose
  }
  const real = longestBorders(text);                     //@ check
  return real.every((size, i) => size === borders[i]) ? text.join('') : '';   //@ check
}
` } }],
}
