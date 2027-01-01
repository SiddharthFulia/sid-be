// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const turned = (text) => [...text].reverse().join('')
const letters = (n) => (n === 1 ? '1 letter' : `${n} letters`)
export default {
  level: 'hard',
  sections: ['advanced-strings', 'two-pointers'],
  call: {
    name: 'longestMirror',
    takes: { text: { type: 'string', label: 'Letters on the strip', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 200000, most: 11 } },
    gives: 'string',
  },
  examples: [
    { in: { text: 'notlevelon' }, out: 'nolevelon', why: 'Cutting out the t is enough. What remains begins with “no”, ends with “on” and has “level” between them.' },
    { in: { text: 'partytotrap' }, out: 'partytrap', why: 'Two letters have to go. Without “to” it is “partytrap”, and without “yt” it would be “partotrap”, just as long. The first one keeps more of the beginning.' },
    { in: { text: 'redder' }, out: 'redder', why: 'The strip reads the same from both sides already. Nothing is cut out.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Pairs that run past each other. The first letter is also the last one, and it must not be kept twice.', catches: ['Lets beginning and ending overlap'] },
    { name: 'Two different letters', in: { text: 'xy' }, breaks: 'The rule for two results of the same length. Both “x” and “y” have one letter, and x stands at the beginning.', catches: ['Takes the ending when both are equally long'] },
    { name: 'A palindrome of even length', in: { text: 'abccba' }, breaks: 'Keeping pairs beyond the middle. Nothing is left there, so the whole strip is the answer, once.', catches: ['Lets beginning and ending overlap'] },
    { name: 'Nothing fits outside', in: { text: 'abacd' }, breaks: 'Keeping one letter between the equal ends. Here no ends are equal, and “aba” at the front is the answer.', catches: ['Keeps only one letter of the rest'] },
    { name: 'The ending is better', in: { text: 'hexkayakh' }, breaks: 'Looking only at the beginning of the rest “exkayak”. There is just an e, and “kayak” stands at the end.', catches: ['Looks only at the beginning of the rest'] },
    { name: 'The best one lies in the middle', in: { text: 'wabcdcbxw' }, breaks: 'Taking the longest palindrome of the rest, “bcdcb”. It touches neither end, so two pieces would have to be cut out.', catches: ['Takes the longest palindrome anywhere in the rest', 'Keeps a part from one end only'] },
    { name: 'A longer one behind the beginning', in: { text: 'aabcbcbd' }, breaks: 'Preferring “bcbcb”, because it is longer than “aa”. It stands between the a and the d, and both sides would have to be cut off.', catches: ['Takes the longest palindrome anywhere in the rest'] },
    { name: 'Two letters at the end', in: { text: 'xcdcyy' }, breaks: 'Two mistakes at once. “cdc” is the longest palindrome but touches no end, and at the beginning there is only an x. The answer is “yy”.', catches: ['Takes the longest palindrome anywhere in the rest', 'Looks only at the beginning of the rest'] },
    { name: 'The mirror goes on behind the end', in: { text: 'abbaab' }, breaks: 'Gluing text and mirror without a sign between them. “abbaabbaabba” begins and ends with 8 equal letters, but the text has only 6.', catches: ['Glues text and mirror without a sign'] },
    { name: 'The same with equal ends', in: { text: 'zabbaabz' }, breaks: 'The same mistake inside two equal ends. The rest is “abbaab”, and only “abba” of it may be kept.', catches: ['Glues text and mirror without a sign'] },
    { name: 'Largest size, one letter only', size: 200000, make: (r, n) => ({ text: 'q'.repeat(n) }), want: ({ text }) => text, breaks: 'Keeping pairs up to the end and not only to the middle. Then the answer has 400,000 letters.', catches: ['Lets beginning and ending overlap'] },
    { name: 'Largest size, nearly a palindrome', size: 200000, make: (r, n) => ({ text: `${'a'.repeat(n >> 1)}b${'a'.repeat(n - (n >> 1) - 2)}c` }), want: ({ text }) => text.slice(0, text.indexOf('b')), breaks: 'Testing each beginning letter by letter. Most of them agree for thousands of letters before the b spoils it.', catches: ['every-cut', 'every-length'] },
    { name: 'Largest size, the same backwards', size: 200000, make: (r, n) => ({ text: `c${'a'.repeat(n - (n >> 1) - 2)}b${'a'.repeat(n >> 1)}` }), want: ({ text }) => text.slice(text.indexOf('b') + 1), breaks: 'Testing each ending letter by letter. And only the c is a palindrome at the beginning.', catches: ['every-cut', 'every-length', 'Looks only at the beginning of the rest'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Trying the pieces that can be cut out. 12,500 letters have to go, and more than two billion pieces are shorter than that.', catches: ['every-cut'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n < 11 && r.chance(0.3)) return { text: r.word(n, r.pick(['ab', 'aab', 'abc'])) }
    const k = n > 10 ? (n * 3) >> 3 : r.int(0, n >> 1), ends = r.word(k, 'abcd'), size = n - 2 * k, half = r.word((size * 3) >> 3, 'ab')
    const front = r.chance(0.3) ? r.word(Math.min(2, size), 'cd') : ''
    const middle = `${front}${half}${turned(half)}${r.word(size, 'abc')}`.slice(0, size)
    return { text: ends + (r.chance(0.5) ? middle : turned(middle)) + turned(ends) }
  },
  worst(n) {
    const ends = 'z'.repeat(Math.floor(n / 6)), size = n - 2 * ends.length
    return { text: size < 4 ? 'z'.repeat(n) : `${ends}${'a'.repeat(size >> 1)}b${'a'.repeat(size - (size >> 1) - 2)}c${ends}` }
  },
  approaches: [{ code: { js: `
function mirrorAtFront(rest, mirror) {
  const glued = rest + '#' + mirror;                 //@ glue
  const border = new Array(glued.length).fill(0);    //@ glue
  for (let i = 1; i < glued.length; i++) {
    let k = border[i - 1];                           //@ look
    while (k > 0 && glued[i] !== glued[k]) {         //@ look
      k = border[k - 1];                             //@ fall
    }
    if (glued[i] === glued[k]) {                     //@ look
      k++;                                           //@ grow
    }
    border[i] = k;                                   //@ look
  }
  return border[glued.length - 1];                   //@ length
}

function longestMirror(text) {
  const n = text.length;
  let left = 0;
  while (left < n - 1 - left && text[left] === text[n - 1 - left]) {   //@ pair
    left++;                                          //@ keep
  }
  const rest = text.slice(left, n - left);           //@ rest
  const mirror = [...rest].reverse().join('');
  const front = mirrorAtFront(rest, mirror), back = mirrorAtFront(mirror, rest);
  const middle = front >= back ? rest.slice(0, front) : rest.slice(rest.length - back);   //@ choose
  return text.slice(0, left) + middle + text.slice(n - left);   //@ end
}
` } }],
}
