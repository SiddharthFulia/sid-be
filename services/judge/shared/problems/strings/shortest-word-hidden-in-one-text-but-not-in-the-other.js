// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-sequences', 'graph-search'],
  call: {
    name: 'shortestWord',
    takes: {
      first: { type: 'string', label: 'First version', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 3000, most: 8 },
      second: { type: 'string', label: 'Second version', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 3000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: 'eteta', second: 'etatet' }, out: 3, why: '“tea” can be left over in the first text. In the second one no a comes behind t and e. All words of one or two letters from the first text are in the second one too.' },
    { in: { first: 'banana', second: 'bandana' }, out: -1, why: 'Cross out the d in the second text, and the whole first text is left. So every word from the first one is there as well.' },
    { in: { first: 'stream', second: 'steam' }, out: 1, why: 'The r alone is enough, as the second text has none.' },
  ],
  hidden: [
    { name: 'One equal letter each', in: { first: 'k', second: 'k' }, breaks: 'Giving the length of the first text when no word is found. The only word is “k”, and the second text has it.', catches: ['Gives the whole first text when there is none'] },
    { name: 'The same letters, another order', in: { first: 'ba', second: 'ab' }, breaks: 'Counting how often each letter occurs. The counts are equal, but “ba” is hidden only in the first text.', catches: ['Compares how often each letter occurs'] },
    { name: 'Three of a letter against two', in: { first: 'zzz', second: 'zaz' }, breaks: 'Looking for the next z from the place where the last one was found. Then one z serves for all three.', catches: ['Uses a letter of the second text twice'] },
    { name: 'The word has a gap', in: { first: 'cabb', second: 'abcab' }, breaks: 'Trying only letters that stand side by side. “cab” and “abb” are hidden in both texts, “cbb” only in the first.', catches: ['Takes only letters that stand side by side'] },
    { name: 'The furthest letter stands last', in: { first: 'ssi', second: 'si' }, breaks: 'Taking the letter that pushes furthest. That is the i, and behind it the first text is over. The answer is “ss”.', catches: ['Takes the letter that pushes furthest each time'] },
    { name: 'The second text is shorter', in: { first: 'aabab', second: 'abab' }, breaks: 'Answering with the difference in length. There is one letter more, but the shortest word has three.', catches: ['Takes the letter that pushes furthest each time', 'Takes only letters that stand side by side'] },
    { name: 'All of it is in the second text', in: { first: 'ace', second: 'dance' }, breaks: 'Searching a word that is new to the second text in any order. “ea” is missing there, but it is not hidden in the first text either.', catches: ['Forgets the order in the first text', 'Looks for a missing piece'] },
    { name: 'Largest size, one letter only', size: 3000, make: (r, n) => ({ first: 'e'.repeat(n), second: 'e'.repeat(n >> 1) }), want: ({ second }) => second.length + 1, breaks: 'Comparing which letters occur. Both texts have only the e, and the word needs one e more than the second text has.' },
    { name: 'Largest size, the same text twice', size: 3000, make: (r, n) => { const text = r.word(n, 'ab'); return { first: text, second: text } }, want: () => -1, breaks: 'Trying one word after the other. Two letters make over a million words of 20 letters, and none of them is the answer.', catches: ['every-word', 'Gives the whole first text when there is none'] },
    { name: 'Largest size, two letters by chance', size: 3000, make: (r, n) => ({ first: r.word(n, 'ab'), second: r.word(n, 'ab') }), breaks: 'Trying one word after the other. Here the shortest one has over a thousand letters.', catches: ['every-word'] },
    { name: 'Largest size, by chance', size: 3000, make: 'random', breaks: 'Trying one word after the other. With 26 letters there are over 11 million words of five letters, and the answer is much longer than that.', catches: ['every-word'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 8) return { first: r.word(n, 'abcdefghijklmnopqrstuvwxyz'), second: r.word(n, 'abcdefghijklmnopqrstuvwxyz') }
    const abc = r.pick(['ab', 'abc', 'abc', 'abcd']), first = r.word(n, abc), second = [...(r.chance(0.3) ? r.word(r.int(1, 8), abc) : first)]
    for (let t = r.int(0, 3); t > 0; t--) {
      const at = r.int(0, second.length - 1)
      if (r.chance(0.55) && second.length < 8) second.splice(at, 0, r.pick([...abc]))
      else if (at && r.chance(0.6)) [second[at - 1], second[at]] = [second[at], second[at - 1]]
      else if (second.length > 1) second.splice(at, 1)
    }
    return { first, second: second.join('') }
  },
  worst: (n) => ({ first: 'ab'.repeat(n).slice(0, n), second: 'ab'.repeat(n).slice(0, n) }),
  approaches: [{ code: { js: `
function nextCopies(first, second) {
  const m = second.length, after = {};
  for (const letter of new Set(first)) {                 //@ after
    const row = new Array(m + 1).fill(m + 1);            //@ after
    for (let j = m - 1; j >= 0; j--) {                   //@ after
      row[j] = second[j] === letter ? j + 1 : row[j + 1];      //@ after
    }
    after[letter] = row;                                 //@ after
  }
  return after;
}

function shortestWord(first, second) {
  const n = first.length, m = second.length;
  const after = nextCopies(first, second);
  let used = new Array(n + 1).fill(0);                   //@ begin
  for (let k = 1; k <= n; k++) {                         //@ round
    const longer = new Array(n + 1).fill(0);             //@ round
    for (let i = k; i <= n; i++) {                       //@ try
      const place = after[first[i - 1]][used[i - 1]];    //@ try
      longer[i] = longer[i - 1];                         //@ try
      if (place > longer[i]) {                           //@ try
        longer[i] = place;                               //@ better
      }
    }
    if (longer[n] > m) return k;                         //@ check found
    used = longer;
  }
  return -1;                                             //@ end
}
` } }],
}
