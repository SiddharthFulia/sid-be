// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'palindromeCuts',
    takes: { word: { type: 'string', label: 'Word', least: 1, upTo: 14, most: 5, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string[][]',
  },
  examples: [
    { in: { word: 'otto' }, out: [['o', 't', 't', 'o'], ['o', 'tt', 'o'], ['otto']], why: 'Four single beads, or the two t together, or no cut at all. “ot” or “tto” read differently backwards.' },
    { in: { word: 'pump' }, out: [['p', 'u', 'm', 'p']], why: 'It begins and ends with p, but backwards it is “pmup”. So only single beads are left.' },
    { in: { word: 'aaa' }, out: [['a', 'a', 'a'], ['a', 'aa'], ['aa', 'a'], ['aaa']], why: 'Every piece is a palindrome. “a, aa” and “aa, a” are cut at different places, so both count.' },
  ],
  hidden: [
    { name: 'One letter', in: { word: 'z' }, breaks: 'Code that forgets the way without a single cut.', catches: ['Forgets the way without a single cut'] },
    { name: 'Two different letters', in: { word: 'ab' }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Two palindromes that overlap', in: { word: 'abacab' }, breaks: 'Code that compares only the first and the last letter of a piece.', catches: ['Always cuts off the longest palindrome', 'Compares only the first and the last letter of a piece'] },
    { name: 'Equal ends, different inside', in: { word: 'abcaab' }, breaks: 'Code that always cuts off the longest palindrome, or that compares only the first and the last letter of a piece.', catches: ['Always cuts off the longest palindrome', 'Compares only the first and the last letter of a piece'] },
    { name: 'A palindrome of seven letters', in: { word: 'racecar' }, breaks: 'Code that forgets the way without a single cut, or that always cuts off the longest palindrome.', catches: ['Always cuts off the longest palindrome', 'Forgets the way without a single cut'] },
    { name: '14 different letters', in: { word: 'abcdefghijklmz' }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: '14 equal letters, 8,192 ways', in: { word: 'aaaaaaaaaaaaaa' }, breaks: 'Code that forgets the way without a single cut, or that always cuts off the longest palindrome.', catches: ['Always cuts off the longest palindrome', 'Forgets the way without a single cut'] },
  ],
  same: 'any order',
  random: (r) => ({ word: r.word(r.int(1, 5), r.pick(['ab', 'aab', 'abc'])) }),
  approaches: [{ code: { js: `
function palindromeCuts(word) {
  const n = word.length;
  const same = Array.from({ length: n }, (_, a) =>
    Array.from({ length: n }, (_, b) => a === b));           //@ single
  for (let length = 2; length <= n; length++) {
    for (let a = 0; a + length <= n; a++) {
      const b = a + length - 1;
      const inside = length < 4 || same[a + 1][b - 1];
      same[a][b] = word[a] === word[b] && inside;            //@ fill
    }
  }
  const ways = [], pieces = [];                              //@ begin

  function cut(from) {
    if (from === n) {
      ways.push([...pieces]);                                //@ full
      return;
    }
    for (let b = from; b < n; b++) {
      if (!same[from][b]) continue;
      pieces.push(word.slice(from, b + 1));                  //@ take
      cut(b + 1);
      pieces.pop();
    }
  }

  cut(0);
  return ways;                                               //@ end
}
` } }],
}
