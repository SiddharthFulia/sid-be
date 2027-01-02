// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const holds = (text, word) => { let i = 0; for (const c of text) if (c === word[i]) i++; return i === word.length }
export default {
  level: 'hard',
  call: {
    name: 'shortestSign',
    takes: {
      day: { type: 'string', label: 'Word by day', least: 1, upTo: 500, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      night: { type: 'string', label: 'Word by night', least: 1, upTo: 500, most: 4, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'string',
  },
  examples: [
    { in: { day: 'tea', night: 'meat' }, out: 'tmeat', why: 'By day the lamps t, e, a are on, by night m, e, a, t. The letters e and a do both jobs. “mteat” is as short, and right too.' },
    { in: { day: 'rice', night: 'ribs' }, out: 'ricebs', why: 'Only r and i can be shared. All letters after them need a lamp of their own.' },
    { in: { day: 'pie', night: 'pie' }, out: 'pie', why: 'The same word by day and by night, so all lamps are always on.' },
  ],
  same: (got, want, { day, night }) => typeof got === 'string' && got.length === want.length && holds(got, day) && holds(got, night),
  hidden: [
    { name: 'One letter each, the same', in: { day: 'o', night: 'o' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'One letter each, different', in: { day: 'o', night: 'x' }, breaks: 'Code that forgets the letters that are left when one word is finished.', catches: ['Forgets the letters that are left when one word is finished'] },
    { name: 'One word is hidden in the other', in: { day: 'cat', night: 'cart' }, breaks: 'Code that lets only the end of one word overlap with the beginning of the other.', catches: ['Lets only the end of one word overlap with the beginning of the other', 'Adds the letters that are missing, wherever they stand'] },
    { name: 'Nothing in common', in: { day: 'fig', night: 'plum' }, breaks: 'Code that forgets the letters that are left when one word is finished.', catches: ['Forgets the letters that are left when one word is finished'] },
    { name: 'Read backwards', in: { day: 'abc', night: 'cba' }, breaks: 'Code that adds the letters that are missing, wherever they stand.', catches: ['Adds the letters that are missing, wherever they stand', 'Forgets the letters that are left when one word is finished'] },
    { name: 'Repeated letters', in: { day: 'aab', night: 'aba' }, breaks: 'Code that adds the letters that are missing, wherever they stand.', catches: ['Adds the letters that are missing, wherever they stand'] },
    { name: 'The end of one begins the other', in: { day: 'oats', night: 'atsu' }, breaks: 'Code that forgets the letters that are left when one word is finished.', catches: ['Forgets the letters that are left when one word is finished'] },
    { name: 'The first shared letter is a trap', in: { day: 'xabc', night: 'abcx' }, breaks: 'Code that shares every letter as soon as it comes up in the other word.', catches: ['Adds the letters that are missing, wherever they stand', 'Shares every letter as soon as it comes up in the other word', 'Forgets the letters that are left when one word is finished'] },
    { name: 'Only the last letter is shared', in: { day: 'soup', night: 'chip' }, breaks: 'Code that lets only the end of one word overlap with the beginning of the other.', catches: ['Lets only the end of one word overlap with the beginning of the other', 'Adds the letters that are missing, wherever they stand', 'Forgets the letters that are left when one word is finished'] },
    { name: 'Letters are left at the end', in: { day: 'pea', night: 'peas' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 500', size: 500, make: 'random', breaks: 'Ways that are right but too slow. “Try both letters for the next lamp” runs out of time here.', catches: ['try-both-next-lamps', 'Lets only the end of one word overlap with the beginning of the other', 'Adds the letters that are missing, wherever they stand', 'Shares every letter as soon as it comes up in the other word', 'Forgets the letters that are left when one word is finished'] },
    { name: 'Hardest, size 500', size: 500, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try both letters for the next lamp” runs out of time here.', catches: ['try-both-next-lamps', 'Adds the letters that are missing, wherever they stand', 'Forgets the letters that are left when one word is finished'] },
  ],
  random: (r, n) => { const pool = n ? 'abcdefgh' : r.pick(['ab', 'abc', 'abcd']); return { day: r.word(n ?? r.int(1, 4), pool), night: r.word(n ?? r.int(1, 4), pool) } },
  worst: (n) => ({ day: 'ab'.repeat(n).slice(0, n), night: 'cd'.repeat(n).slice(0, n) }),
  approaches: [{ code: { js: `
function shortestSign(day, night) {
  const n = day.length, m = night.length;
  const lamps = [];
  for (let i = 0; i <= n; i++) lamps.push(Array.from({ length: m + 1 }, (_, j) => i + j));   //@ begin
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (day[i - 1] === night[j - 1]) lamps[i][j] = lamps[i - 1][j - 1] + 1;   //@ same
      else lamps[i][j] = Math.min(lamps[i - 1][j], lamps[i][j - 1]) + 1;        //@ differ
    }
  }
  const row = [];
  let i = n, j = m;
  while (i > 0 && j > 0) {
    if (day[i - 1] === night[j - 1]) {
      row.push(day[--i]);                            //@ both
      j--;
    } else if (lamps[i - 1][j] <= lamps[i][j - 1]) {
      row.push(day[--i]);                            //@ day
    } else {
      row.push(night[--j]);                          //@ night
    }
  }
  return day.slice(0, i) + night.slice(0, j) + row.reverse().join('');   //@ rest
}
` } }],
}
