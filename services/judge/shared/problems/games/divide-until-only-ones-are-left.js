// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function primesOf(n) { const out = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { out.push(p); n /= p } if (n > 1) out.push(n); return out }
const times = (list) => list.reduce((a, b) => a * b, 1)
function byTrying({ pencils }) {
  const all = pencils.map(primesOf), x = all.reduce((a, p) => a ^ p.length, 0), i = x ? all.findIndex((p) => (p.length ^ x) < p.length) : -1
  return x ? [i, times(all[i].slice(0, all[i].length ^ x))] : []
}
export default {
  level: 'hard',
  sections: ['numbers', 'bits'],
  call: {
    name: 'firstSplit',
    takes: { pencils: { type: 'int[]', label: 'Pencils in each bundle', least: 1, upTo: 100000, min: 1, max: 10000000, most: 6 } },
    gives: 'int[]',
  },
  examples: [
    { in: { pencils: [21, 50] }, out: [1, 10], why: 'Split the 50 into five tens. Now each bundle can be split twice at most, as 21 is 3 · 7 and 10 is 2 · 5. What your niece does on one side you do on the other. 25 would win as well, but 10 is less.' },
    { in: { pencils: [35, 45, 13] }, out: [], why: 'The bundles are made of 2, 3 and 1 prime numbers. Whatever you do, your niece has an answer that wins.' },
    { in: { pencils: [36, 28, 5] }, out: [0, 4], why: 'They are made of 4, 3 and 1 primes. If you put back 4 of the 36, it is 2, 3 and 1, and your niece has lost.' },
  ],
  hidden: [
    { name: 'Only single pencils', in: { pencils: [1, 1, 1] }, breaks: 'Taking for granted that there is a move. Nothing can be split here, so you have lost at once.' },
    { name: 'A large prime number', in: { pencils: [23] }, breaks: 'Stopping when no small divisor is left. 23 itself is a prime, and you win by putting back one pencil.', catches: ['Forgets a prime that is left over'] },
    { name: 'The same prime three times', in: { pencils: [8, 10] }, breaks: 'Counting each prime only once. 8 is 2 · 2 · 2 and can be split three times, 10 only twice.', catches: ['Counts different primes only'] },
    { name: 'Many pencils, few primes', in: { pencils: [32, 57] }, breaks: 'Taking the number of pencils for the pile. 57 is only 3 · 19, and 32 is made of five primes.', catches: ['Plays with the numbers of pencils'] },
    { name: 'The smallest of several rests', in: { pencils: [60, 42] }, breaks: 'Putting back any rest that wins. Three primes of 2, 2, 3 and 5 give 12, 20 or 30, and 12 is the smallest.', catches: ['Puts back the largest bundle that wins'] },
    { name: 'One, two and three primes', in: { pencils: [11, 26, 27] }, breaks: 'Looking only for equal pairs. 1, 2 and 3 cancel out as well, and you have lost.', catches: ['Counts different primes only'] },
    { name: 'The first bundle is no help', in: { pencils: [9, 16, 5] }, breaks: 'Playing in the first bundle in any case. It would have to be worth 5, and it has only two primes.', catches: ['Asks only whether all primes together are even'] },
    { name: 'All three bundles win', in: { pencils: [15, 12, 45] }, breaks: 'Going to the largest bundle first, or to the last one. Each of the three has a move that wins, and bundle 0 is the smallest number.' },
    { name: 'An even number of primes, and still won', in: { pencils: [6, 24] }, breaks: 'Asking only whether the number of all primes is even. 2 and 4 do not cancel out.', catches: ['Asks only whether all primes together are even'] },
    { name: 'A prime times itself', in: { pencils: [9840769, 7] }, breaks: 'Ending the search for primes a little too early. 9,840,769 is 3137 · 3137. Whoever takes it for a prime sees two bundles that are worth the same.' },
    { name: 'The largest numbers, all different', size: 100000, make: (r, n) => ({ pencils: r.shuffle(upTo(n).map((i) => 10000000 - i)) }), want: byTrying, breaks: 'Walking through all smaller numbers for each bundle. That makes five million divisions, a hundred thousand times.', catches: ['worth-by-the-rule'] },
    { name: 'Everything twice, largest size', size: 100000, make: (r, n) => { const half = upTo(n >> 1).map(() => r.int(5000000, 10000000)); return { pencils: r.shuffle([...half, ...half, ...(n % 2 ? [1] : [])]) } }, want: () => [], breaks: 'Looking up the worth of each bundle by the rule. All of them cancel out, so every single one has to be known.', catches: ['worth-by-the-rule'] },
    { name: 'Large primes and a power of two', size: 100000, make: (r, n) => { const large = [9999991, 9999973, 9999971, 9999943, 9999937]; return { pencils: [...upTo(n - 1).map((i) => (i % 2 ? r.pick(large) : 9999990 - i)), 8388608] } }, want: byTrying, breaks: 'Trying divisors one by one. For a prime of ten million none fits until the end.', catches: ['worth-by-the-rule'] },
  ],
  random: (r, n) => ({ pencils: n ? upTo(n).map(() => r.int(1, 10000000)) : upTo(r.int(1, 4)).map(() => r.int(1, 60)) }),
  worst: (n) => ({ pencils: upTo(n).map((i) => 10000000 - (i >> 1) * 2) }),
  approaches: [{ code: { js: `
function firstSplit(pencils) {
  let top = 1;
  for (const n of pencils) top = Math.max(top, n);
  const small = new Uint16Array(top + 1);             // smallest prime factor, 0 for a prime
  for (let p = Math.floor(Math.sqrt(top)); p > 1; p--) {
    let prime = true;
    for (let d = 2; d * d <= p; d++) if (p % d === 0) prime = false;
    for (let m = p * p; prime && m <= top; m += p) small[m] = p;   //@ sieve
  }
  const worth = pencils.map((n) => {
    let primes = 0;
    for (; n > 1; n /= small[n] || n) primes++;       //@ count
    return primes;
  });
  let x = 0;
  for (const w of worth) x ^= w;                      //@ join
  for (let i = 0; x !== 0 && i < worth.length; i++) {
    const wish = worth[i] ^ x;                        //@ wish
    if (wish > worth[i]) continue;
    let n = pencils[i], back = 1;
    for (let k = 0; k < wish; k++) {
      const p = small[n] || n;
      back *= p;                                      //@ back
      n /= p;
    }
    return [i, back];                                 //@ move
  }
  return [];                                          //@ lost
}
` } }],
}
