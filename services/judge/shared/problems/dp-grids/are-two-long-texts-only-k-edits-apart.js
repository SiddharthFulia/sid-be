// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const spaced = (n, gap) => upTo(n).map((i) => (i % gap ? 'a' : 'b')).join('')
export default {
  level: 'very hard',
  sections: ['strings', 'advanced-strings'],
  call: {
    name: 'countCorrections',
    takes: {
      first: { type: 'string', label: 'First copy', least: 0, upTo: 200000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      second: { type: 'string', label: 'Second copy', least: 0, upTo: 200000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'int', label: 'Corrections allowed', min: 0, max: 500, most: 4 },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: 'planter', second: 'panthers', k: 3 }, out: 3, why: 'Leave out the l, put in an h after the t, and an s at the end.' },
    { in: { first: 'abbot', second: 'robot', k: 2 }, out: 2, why: 'The a becomes an r, and the first b becomes an o.' },
    { in: { first: 'candle', second: 'can', k: 2 }, out: -1, why: 'Three letters have to go, and only two corrections are allowed.' },
    { in: { first: 'ink', second: 'ink', k: 0 }, out: 0, why: 'Both copies are the same.' },
  ],
  hidden: [
    { name: 'Two empty copies', in: { first: '', second: '', k: 0 }, breaks: 'Reading a first letter that is not there. Nothing has to be corrected.' },
    { name: 'One letter, none allowed', in: { first: 'a', second: 'b', k: 0 }, breaks: 'Returning the number of corrections without a look at k.', catches: ['Returns the number although it is above k'] },
    { name: 'One wrong letter', in: { first: 'copy', second: 'cozy', k: 1 }, breaks: 'Leaving out the p and putting in a z. That makes two corrections, but changing the letter is one.', catches: ['Counts a changed letter as two', 'Stops one short of k'] },
    { name: 'The first letter at the end', in: { first: 'abcde', second: 'bcdea', k: 2 }, breaks: 'Staying on the diagonal because both are equally long. The way leaves it after one step and comes back at the end.', catches: ['Strays only as far as the lengths differ', 'Compares place by place'] },
    { name: 'A tempting match', in: { first: 'abab', second: 'bbba', k: 4 }, breaks: 'Deciding at the first difference by looking one letter ahead. What fits next is not always what fits in the end.', catches: ['Looks one letter ahead'] },
    { name: 'Nothing left of it', in: { first: 'page', second: '', k: 4 }, breaks: 'Diagonals that lie outside the table. The second copy has no letters, so only one direction is possible.' },
    { name: 'One too many', in: { first: 'aabb', second: 'bbaa', k: 3 }, breaks: 'Returning k when the corner was not reached. Four corrections are needed and three allowed.', catches: ['Returns the number although it is above k'] },
    { name: 'Largest size, no difference', size: 200000, make: (r, n) => { const text = r.word(n, 'abcdefghijklmnopqrstuvwxyz'); return { first: text, second: text, k: 0 } }, want: () => 0, breaks: 'Filling the table. It has 40 billion cells, and only its diagonal is needed here.', catches: ['whole-table'] },
    { name: 'Largest size, one copy is empty', size: 200000, make: (r, n) => ({ first: '', second: 'a'.repeat(n), k: 500 }), want: () => -1, breaks: 'Searching at all. The lengths differ by 200,000, and one correction changes the length by one at most.' },
    { name: 'Largest size, a page is missing', size: 200000, make: (r, n) => { const text = r.word(n + 250, 'etaoinshrdlu'); return { first: text.slice(0, n), second: text.slice(250), k: 500 } }, want: () => 500, breaks: 'Keeping too near to the diagonal. 250 letters are missing in front and 250 follow at the end, so the way runs 250 places beside it.', catches: ['whole-table', 'Strays only as far as the lengths differ', 'Compares place by place', 'Stops one short of k'] },
    { name: 'Largest size, nearly all letters equal', size: 200000, make: 'worst', want: () => 125, breaks: 'Beginning in the corner again for each further correction. All diagonals have long equal stretches here, and each should be passed only once.', catches: ['whole-table', 'Counts a changed letter as two'] },
    { name: 'Largest size, two too many', size: 200000, make: (r, n) => { const text = r.word(n + 251, 'etaoinshrdlu'); return { first: text.slice(0, n), second: text.slice(251), k: 500 } }, want: () => -1, breaks: 'Returning 500 or 502 when the corner was not reached. 251 letters are missing in front and 251 follow at the end, so the answer is -1.', catches: ['whole-table', 'Returns the number although it is above k'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing place by place. After the first letter too many everything behind it stands in the wrong place.', catches: ['whole-table', 'Compares place by place'] },
  ],
  random: (r, n) => {
    const letters = r.pick(['ab', 'abc'])
    const first = r.word(n ?? r.int(0, 7), letters).split(''), second = [...first]
    const changes = n ? r.int(300, 450) : r.int(0, 4)
    for (let c = 0; c < changes; c++) {
      const at = r.int(0, second.length), how = second.length >= (n ?? 7) ? 0 : r.int(0, 2)
      if (how === 2) second.splice(at, 0, r.word(1, letters)); else if (at < second.length) second.splice(at, 1, ...(how && !n ? [r.word(1, letters)] : []))
    }
    return { first: first.join(''), second: second.join(''), k: n ? 500 : r.int(0, 4) }
  },
  worst: (n) => ({ first: spaced(n, 1600), second: 'a'.repeat(n), k: 500 }),
  approaches: [{ code: { js: `
const PRIMES = [67108859, 67108837], BASE = 1000003;

function sums(text, p) {
  const out = new Float64Array(text.length + 1);
  for (let i = 0; i < text.length; i++) {
    out[i + 1] = (out[i] * BASE + text.charCodeAt(i)) % p;
  }
  return out;
}

function powers(n, p) {
  const out = new Float64Array(n + 1).fill(1);
  for (let i = 1; i <= n; i++) out[i] = (out[i - 1] * BASE) % p;
  return out;
}

function countCorrections(first, second, k) {
  const n = first.length, m = second.length, goal = m - n;
  if (Math.abs(goal) > k) return -1;                       //@ short
  const size = Math.min(n, m);
  const hashes = PRIMES.map((p) => [sums(first, p), sums(second, p), powers(size, p), p]);

  function same(i, j, length) {
    for (const [x, y, power, p] of hashes) {
      const gap = ((x[i] - y[j]) * power[length]) % p;
      if ((x[i + length] - y[j + length] - gap) % p !== 0) return false;
    }
    return true;
  }

  function jump(i, j) {
    let room = Math.min(n - i, m - j), step = 1;
    while (step <= room && same(i, j, step)) {
      i += step; j += step; room -= step; step *= 2;
    }
    while (step > 1) {
      step /= 2;
      if (step <= room && same(i, j, step)) { i += step; j += step; room -= step; }
    }
    return i;
  }

  let reach = new Array(2 * k + 3).fill(-1e9);             //@ begin
  for (let e = 0; e <= k; e++) {
    const wave = new Array(2 * k + 3).fill(-1e9), left = k - e;
    for (let d = Math.max(-e, -n, goal - left); d <= Math.min(e, m, goal + left); d++) {
      const p = k + 1 + d;
      let i = e ? Math.max(reach[p] + 1, reach[p - 1], reach[p + 1] + 1) : 0;   //@ start
      i = Math.min(i, n, m - d);
      wave[p] = jump(i, i + d);                            //@ jump
    }
    reach = wave;
    if (reach[k + 1 + goal] === n) return e;               //@ corner
  }
  return -1;                                               //@ end
}
` } }],
}
