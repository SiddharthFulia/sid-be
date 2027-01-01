// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['hashing', 'strings'],
  call: {
    name: 'longestStretch',
    takes: { text: { type: 'string', label: 'Text', least: 0, upTo: 100000, most: 14 } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'twilight' }, out: 5, why: 'The piece “light” has 5 letters and none of them twice. The 6 different letters of the word never stand together.' },
    { in: { text: 'aaaa' }, out: 1, why: 'Any piece of two letters already holds an a twice.' },
    { in: { text: 'tomato' }, out: 4, why: 'Both “toma” and “mato” have 4 letters. Only the length is asked for.' },
  ],
  hidden: [
    { name: 'Empty text', in: { text: '' }, breaks: 'Code that starts its answer at 1, or reads the first letter without looking whether there is one.', catches: ['Starts its answer at one letter'] },
    { name: 'One letter', in: { text: 'x' }, breaks: 'Code that only compares neighbours and never counts a letter that has none.', catches: ['Measures the window one too short'] },
    { name: 'All different', in: { text: 'planet' }, breaks: 'Code that writes down a length only when a repeat comes. Here none ever does.', catches: ['Writes the length down only at a repeat'] },
    { name: 'The repeat lies outside', in: { text: 'abba' }, breaks: 'A left end that jumps back to an old copy of the letter, which the window has left long ago.', catches: ['Lets the left end move backwards'] },
    { name: 'One letter again and again', in: { text: 'abacada' }, breaks: 'Throwing the whole window away at a repeat, although the letters after the first copy may stay.', catches: ['Starts afresh at every repeat'] },
    { name: 'Upper and lower case', in: { text: 'aAbBaA' }, breaks: 'Taking a and A for the same letter.', catches: ['Takes large and small letters for the same'] },
    { name: 'The same word, large and small', in: { text: 'planetPLANET' }, breaks: 'The same once more: twelve different letters stand here in one piece.', catches: ['Takes large and small letters for the same'] },
    { name: 'Spaces and signs', in: { text: 'a b, c d' }, breaks: 'Counting how many different signs there are, and a list with room for the letters a to z only.', catches: ['Counts the different letters'] },
    { name: 'The best piece stands at the very end', size: 2000, make: (r, n) => ({ text: `${r.word(n - 20, 'abc')}abcdefghijklmnopqrst` }), breaks: 'Code that stops before the last window is measured, or only measures it when a repeat ends it.', catches: ['Writes the length down only at a repeat'] },
    { name: 'Largest size, few letters', size: 100000, make: (r, n) => ({ text: r.word(n, 'abcdefghijkl') }), breaks: 'Code that copies or searches the rest of the text for every letter.' },
    { name: 'Largest size, all 95 signs in turn', size: 100000, make: 'worst', breaks: 'Starting again at every letter and reading up to 95 letters each time, which is right but reads 9 million of them.' },
  ],
  random: (r, n = r.int(0, 14)) => ({ text: r.word(n, r.pick(['abc', 'abcdefgh', 'abcdefghijkl'])) }),
  worst: (n) => ({ text: Array.from({ length: n }, (_, i) => String.fromCharCode(32 + (i % 95))).join('') }),
  approaches: [{ code: { js: `
function longestStretch(text) {
  const last = new Map();                                  //@ begin
  let left = 0, best = 0;                                  //@ begin
  for (let right = 0; right < text.length; right++) {
    const before = last.get(text[right]) ?? -1;
    if (before >= left) left = before + 1;                 //@ jump
    last.set(text[right], right);                          //@ grow
    best = Math.max(best, right - left + 1);               //@ grow
  }
  return best;                                             //@ end
}
` } }],
}
