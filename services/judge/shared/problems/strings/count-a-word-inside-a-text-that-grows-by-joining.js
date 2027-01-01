// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const written = (line) => { const all = ['', 'a', 'b']; while (all.length <= line) all.push(all.at(-1) + all.at(-2)); return all[line] }
const piece = (r, n) => { let line = 9; while (written(line).length < 3 * n) line++; const text = written(line), from = r.int(0, text.length - n); return text.slice(from, from + n) }
export default {
  level: 'hard',
  sections: ['dp-sequences', 'number-theory'],
  call: {
    name: 'countInLine',
    takes: {
      word: { type: 'string', label: 'Word', letters: 'ab', lettersSay: 'only the letters a and b', least: 1, upTo: 10000, most: 9 },
      line: { type: 'int', label: 'Number of the line', min: 1, max: 500000, most: 14 },
    },
    gives: 'int',
  },
  examples: [
    { in: { word: 'abb', line: 7 }, out: 3, why: 'Line 7 is babba|bab|babba, written down from lines 5, 4 and 5. The word begins at the letters 2, 7 and 10, counted from 1.' },
    { in: { word: 'babba', line: 8 }, out: 4, why: 'Line 8 is babbababbabbababbabab. The word begins at the letters 1, 6, 9 and 14, counted from 1. The second and the third occurrence share two letters.' },
    { in: { word: 'aa', line: 6 }, out: 0, why: 'A line begins with b from line 2 on. So an a at the end of one copy never meets another a.' },
  ],
  hidden: [
    { name: 'The first line', in: { word: 'a', line: 1 }, breaks: 'Starting with line 2 in any case. Line 1 is a text of its own, and its only letter is the a.' },
    { name: 'Word longer than the line', in: { word: 'babbab', line: 5 }, breaks: 'Searching past the end. Line 5 has five letters, so a word of six cannot be in there.' },
    { name: 'The first line begins differently', in: { word: 'bb', line: 5 }, breaks: 'Taking line 1 for the beginning of all lines. It begins with a, all others begin with b, and only so do two b meet.', catches: ['Takes the beginning from line 1', 'Adds up the two lines and no more'] },
    { name: 'A single letter', in: { word: 'b', line: 8 }, breaks: 'Looking for new occurrences at the bar. One letter never lies across it.', catches: ['Counts again what lies beside the bar'] },
    { name: 'Occurrences that share letters', in: { word: 'bab', line: 8 }, breaks: 'Going on behind the word after each occurrence. In babab it stands twice.', catches: ['Jumps over the whole word'] },
    { name: 'The bar looks different in turns', in: { word: 'abab', line: 8 }, breaks: 'Looking at one bar and using it for all. This word lies across every second bar only.', catches: ['Every bar like the first one'] },
    { name: 'Not the same backwards', in: { word: 'bbaba', line: 6 }, breaks: 'Putting the older line in front. Then each line is the mirror image of the right one, and only ababb is in it.', catches: ['Joins the lines the other way round'] },
    { name: 'The word is the whole line', size: 2584, make: (r, n) => { let line = 2; while (written(line + 1).length <= n) line++; return { word: written(line), line } }, want: () => 1, breaks: 'Keeping only pieces that are one letter shorter than the word, and then looking for the word in them. It is there exactly once.' },
    { name: 'Line 60', size: 60, make: (r, n) => ({ word: 'ab', line: n }), breaks: 'Reading the whole line. Line 60 has more than a million times a million letters.', catches: ['read-the-whole-line'] },
    { name: 'Line 90, more than 15 digits', size: 90, make: (r, n) => ({ word: 'babba', line: n }), breaks: 'Dividing only at the end. The count has 18 digits here, and a decimal number in JavaScript keeps no more than 15 of them for certain.', catches: ['read-the-whole-line', 'Divides only at the end'] },
    { name: 'Line 30,000, a word of 12 letters', size: 30000, make: (r, n) => ({ word: piece(r, 12), line: n }), breaks: 'Dividing only at the end. The number of occurrences has more than 6,000 digits.', catches: ['read-the-whole-line', 'Divides only at the end'] },
    { name: 'Largest line, one letter', size: 500000, make: (r, n) => ({ word: 'a', line: n }), want: ({ line }) => { let a = 1, b = 0; for (let i = 2; i < line + 1; i++) [a, b] = [b, (a + b) % 1000000007]; return a }, breaks: 'Calling a function inside itself for each line. Half a million calls are then open at once.', catches: ['read-the-whole-line'] },
    { name: 'Largest line, longest word', size: 500000, make: (r, n) => ({ word: piece(r, Math.min(10000, n)), line: n }), breaks: 'Searching at the bar of every line. That is 20,000 letters, half a million times.', catches: ['read-the-whole-line', 'a-look-at-every-bar'] },
    { name: 'Largest line, one wrong letter', size: 500000, make: (r, n) => { const size = Math.min(10000, n), word = piece(r, size), at = size - 2; return { word: `${word.slice(0, at)}aa`, line: n } }, want: () => 0, breaks: 'Trusting the first 9,998 letters. The word ends with two a, and these never stand side by side.', catches: ['read-the-whole-line', 'a-look-at-every-bar'] },
  ],
  random(r, n = r.int(1, 14)) {
    const size = r.int(1, 9), word = [...piece(r, size)]
    if (r.chance(0.25)) word[r.int(0, size - 1)] = r.pick(['a', 'b'])
    return { word: word.join(''), line: n }
  },
  approaches: [{ code: { js: `
function hits(text, word) {
  const back = new Array(word.length).fill(0);
  let k = 0, count = 0;
  for (let i = 1; i < word.length; i++) {
    while (k > 0 && word[i] !== word[k]) k = back[k - 1];
    if (word[i] === word[k]) k++;
    back[i] = k;
  }
  k = 0;
  for (let i = 0; i < text.length; i++) {
    while (k > 0 && (k === word.length || text[i] !== word[k])) k = back[k - 1];
    if (text[i] === word[k]) k++;
    if (k === word.length) count++;
  }
  return count;
}

function countInLine(word, line) {
  const reach = word.length - 1, lines = ['', 'a', 'b', 'ba'];             //@ write
  while (lines[lines.length - 2].length < reach) {       //@ write
    lines.push(lines[lines.length - 1] + lines[lines.length - 2]);         //@ write
  }
  if (line < lines.length) return hits(lines[line], word);                 //@ write short
  const [older, newer] = lines.slice(-2);                //@ two
  let before = hits(older, word), last = hits(newer, word);                //@ two
  const start = newer.slice(0, reach);                   //@ bars
  const bars = [newer, older].map((text) => text.slice(text.length - reach) + start);   //@ bars
  const more = bars.map((text) => hits(text, word));     //@ bars
  for (let k = lines.length; k <= line; k++) {           //@ sum
    const total = (last + before + more[(k - lines.length) % 2]) % 1000000007;          //@ sum
    before = last;                                       //@ sum
    last = total;                                        //@ sum
  }
  return last;                                           //@ end
}
` } }],
}
