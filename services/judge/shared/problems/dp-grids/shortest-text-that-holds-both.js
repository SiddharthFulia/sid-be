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
  cases: [
    { name: 'One letter each, the same', in: { day: 'o', night: 'o' } },
    { name: 'One letter each, different', in: { day: 'o', night: 'x' } },
    { name: 'One word is hidden in the other', in: { day: 'cat', night: 'cart' } },
    { name: 'Nothing in common', in: { day: 'fig', night: 'plum' } },
    { name: 'Read backwards', in: { day: 'abc', night: 'cba' } },
    { name: 'Repeated letters', in: { day: 'aab', night: 'aba' } },
    { name: 'The end of one begins the other', in: { day: 'oats', night: 'atsu' } },
    { name: 'The first shared letter is a trap', in: { day: 'xabc', night: 'abcx' } },
    { name: 'Only the last letter is shared', in: { day: 'soup', night: 'chip' } },
    { name: 'Letters are left at the end', in: { day: 'pea', night: 'peas' } },
  ],
  large: [8, 500],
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
