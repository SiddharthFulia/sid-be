// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  call: {
    name: 'allSpellings',
    takes: { note: { type: 'string', label: 'Code on the slip', least: 1, upTo: 12, most: 4, letters: 'a-zA-Z0-9', lettersSay: 'only letters and digits' } },
    gives: 'string[]',
  },
  examples: [
    { in: { note: 'b7Rt' }, out: ['b7Rt', 'b7RT', 'b7rt', 'b7rT', 'B7Rt', 'B7RT', 'B7rt', 'B7rT'], why: 'Three letters with two forms each make 2 · 2 · 2 = 8 versions. The 7 is a 7 in all of them.' },
    { in: { note: 'Zoo' }, out: ['Zoo', 'ZoO', 'ZOo', 'ZOO', 'zoo', 'zoO', 'zOo', 'zOO'], why: 'The capital Z on the slip is no safer than the rest. And the two letters o are chosen one by one.' },
    { in: { note: '404' }, out: ['404'], why: 'No letters, no doubt.' },
  ],
  hidden: [
    { name: 'One small letter', in: { note: 'a' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One digit', in: { note: '5' }, breaks: 'Code that forks at digits as well.', catches: ['Forks at digits as well'] },
    { name: 'All capitals', in: { note: 'QZ' }, breaks: 'Code that trusts the capitals on the slip.', catches: ['Trusts the capitals on the slip', 'Changes only one letter at a time'] },
    { name: 'Digits at both ends', in: { note: '1m2' }, breaks: 'Code that forks at digits as well.', catches: ['Forks at digits as well'] },
    { name: 'The same letter twice', in: { note: 'aA' }, breaks: 'Code that changes equal letters together.', catches: ['Trusts the capitals on the slip', 'Changes only one letter at a time', 'Changes equal letters together'] },
    { name: 'Digits between letters', in: { note: 'x10y' }, breaks: 'Code that changes only one letter at a time.', catches: ['Forks at digits as well', 'Changes only one letter at a time'] },
    { name: 'First and last letter of the alphabet', in: { note: 'azAZ09' }, breaks: 'Code that changes equal letters together, or that trusts the capitals on the slip.', catches: ['Forks at digits as well', 'Trusts the capitals on the slip', 'Changes only one letter at a time', 'Changes equal letters together'] },
    { name: 'Random, size 12', size: 12, make: 'random', breaks: 'Code that changes only one letter at a time, or that changes equal letters together.', catches: ['Forks at digits as well', 'Trusts the capitals on the slip', 'Changes only one letter at a time', 'Changes equal letters together'] },
    { name: 'Hardest, size 12', size: 12, make: 'worst', breaks: 'Code that trusts the capitals on the slip, or that changes only one letter at a time.', catches: ['Trusts the capitals on the slip', 'Changes only one letter at a time'] },
  ],
  same: 'any order',
  random: (r, n = r.int(1, 4)) => ({ note: r.word(n, n > 4 ? 'abcdefgABCDEFGxyzXYZ27' : 'abkmzABKMZ379') }),
  worst: (n) => ({ note: range(0, n).map((i) => 'aBcDeFgHiJkL'[i % 12]).join('') }),
  approaches: [{ code: { js: `
function allSpellings(note) {
  const text = [...note], found = [];           //@ begin

  function go(i) {
    if (i === text.length) {
      found.push(text.join(''));                //@ write
      return;
    }
    go(i + 1);
    if (text[i] >= 'A') {
      text[i] = String.fromCharCode(text[i].charCodeAt(0) ^ 32);   //@ flip
      go(i + 1);
    }
  }

  go(0);
  return found;                                 //@ end
}
` } }],
}
