// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['sliding-window', 'strings'],
  call: {
    name: 'shortestPiece',
    takes: {
      text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 14 },
      word: { type: 'string', label: 'Hidden word', least: 1, upTo: 50, most: 5 },
    },
    gives: 'string',
  },
  examples: [
    { in: { text: 'papa can plan', word: 'pan' }, out: 'plan', why: 'Cross out the l, and “pan” is left. “pa can” hides it too, but has 6 signs. “an p” holds all three letters, only in the wrong order.' },
    { in: { text: 'abbaba', word: 'aba' }, out: 'aba', why: '“abba” at the beginning hides the word as well. The better piece begins with the a at which that one ends.' },
    { in: { text: 'coat or cart', word: 'cat' }, out: 'coat', why: 'Both “coat” and “cart” have 4 letters. The first one counts.' },
    { in: { text: 'pea', word: 'ape' }, out: '', why: 'The letters are there, but no e comes behind the p that follows the a.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'k', word: 'k' }, breaks: 'Code that wants at least two places for a beginning and an end. Here both are the same place.' },
    { name: 'The word is longer', in: { text: 'ab', word: 'abc' }, breaks: 'Code that reads on behind the end of the text while it waits for the c.', catches: ['Gives the whole text when nothing is hidden'] },
    { name: 'All letters, wrong order', in: { text: 'stop', word: 'pots' }, breaks: 'Counting letters. All four are in the text, but the word cannot be read from left to right.', catches: ['Takes any piece with all the letters', 'Gives the whole text when nothing is hidden'] },
    { name: 'The same letter twice', in: { text: 'abca', word: 'aa' }, breaks: 'Looking for the second a from the place of the first one on. That finds the same letter again.', catches: ['Uses one letter twice'] },
    { name: 'Many beginnings, one end', in: { text: 'aaab', word: 'ab' }, breaks: 'Keeping the first a that was met. The end stays at the b, but the last a is the better beginning.', catches: ['Keeps the beginning it met first'] },
    { name: 'Two pieces share letters', in: { text: 'tootot', word: 'tot' }, breaks: 'Searching on behind the end of a found piece. The better one begins inside the first.', catches: ['Goes on behind the end'] },
    { name: 'Three equally short pieces', in: { text: 'a1b a2b a3b', word: 'ab' }, breaks: 'Comparing with “not longer” in place of “shorter”. Then the last of the three wins.', catches: ['Takes the last of equally short pieces'] },
    { name: 'The text is the word', in: { text: 'level', word: 'level' }, breaks: 'Code that gives up one letter too early and never looks at the last one.' },
    { name: 'Equal pieces at both ends', size: 2000, make: (r, n) => ({ text: `a1b${'x'.repeat(Math.max(0, n - 6))}a2b`, word: 'ab' }), breaks: 'Letting a later piece win when it is just as short. Here 1,994 other signs lie between the two.', catches: ['Takes the last of equally short pieces'] },
    { name: 'Largest size, hidden nowhere', size: 100000, make: (r, n) => ({ text: r.word(n, 'abcde'), word: `${r.word(49, 'abcde')}z` }), want: () => '', breaks: 'Trying all beginnings although the first one has shown already that no z will come.', catches: ['Gives the whole text when nothing is hidden'] },
    { name: 'Largest size, the end comes last', size: 100000, make: 'worst', breaks: 'Walking to the end of the text from every beginning. The only b is the last sign, so that makes 5 billion looks.', catches: ['every-start'] },
    { name: 'Largest size, one letter only', size: 100000, make: (r, n) => ({ text: 'a'.repeat(n), word: 'a'.repeat(Math.min(50, n)) }), want: ({ word }) => word, breaks: 'Cutting out all 99,951 pieces to compare them. Each one is as long as the first, so none of them has to be copied.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Keeping the first beginning of every piece, which is nearly always too early here. Counting letters fails too: many shorter pieces have them all.', catches: ['Takes any piece with all the letters', 'Keeps the beginning it met first'] },
  ],
  random(r, n = r.int(1, 12)) {
    if (n > 12) return { text: r.word(n, 'abcdefgh'), word: r.word(10, 'abcdefgh') }
    const letters = r.pick(['ab', 'abc'])
    return { text: r.word(n, letters), word: r.word(r.int(1, 4), letters) }
  },
  worst: (n) => ({ text: `${'a'.repeat(n - 1)}b`, word: 'ab' }),
  approaches: [{ code: { js: `
function shortestPiece(text, word) {
  const n = text.length, m = word.length;
  let first = 0, size = n + 1, i = 0;           //@ begin
  while (true) {
    let k = 0;
    while (i < n && k < m) {                    //@ ahead
      if (text[i] === word[k]) k++;             //@ ahead
      i++;                                      //@ ahead
    }
    if (k < m) break;                           //@ stop
    const end = i;
    while (k > 0) {                             //@ back
      i--;                                      //@ back
      if (text[i] === word[k - 1]) k--;         //@ back
    }
    if (end - i < size) {
      first = i;                                //@ best
      size = end - i;                           //@ best
    }
    i++;                                        //@ next
  }
  return size > n ? '' : text.slice(first, first + size);  //@ end
}
` } }],
}
