// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['number-theory'],
  call: {
    name: 'primeSerials',
    takes: {
      first: { type: 'long', label: 'First number', min: 1, max: 1000000000000, most: 900 },
      many: { type: 'int', label: 'Size of the batch', min: 1, max: 10000, most: 30 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { first: 190, many: 20 }, out: [191, 193, 197, 199], why: 'The batch goes from 190 to 209. 203 is 7 · 29 and 209 is 11 · 19, so these two only look like primes.' },
    { in: { first: 1, many: 12 }, out: [2, 3, 5, 7, 11], why: '1 is not a prime number. The small primes 2 and 3 are in the batch themselves and have to stay.' },
    { in: { first: 114, many: 13 }, out: [], why: 'From 114 to 126 every number can be divided. A batch may well have no prime at all.' },
  ],
  cases: [
    { name: 'Only the number 1', in: { first: 1, many: 1 } },
    { name: 'Only the number 2', in: { first: 2, many: 1 } },
    { name: 'Ends with the square of a prime', in: { first: 160, many: 10 } },
    { name: 'Begins with the square of a prime', in: { first: 121, many: 8 } },
    { name: 'Small primes in the batch', in: { first: 3, many: 25 } },
    { name: 'Just above a million', in: { first: 1000000, many: 60 } },
    { name: 'Product of two large neighbours', in: { first: 999962000350, many: 12 } },
    { name: 'The square of 999,983', in: { first: 999966000280, many: 15 } },
    { name: 'The largest first number', in: { first: 1000000000000, many: 70 } },
  ],
  large: [1000, 10000],
  random: (r, n) => (n ? { first: r.int(900000000, 1000000000) * 1000 - n, many: n } : { first: r.int(1, r.pick([12, 60, 400, 900])), many: r.int(1, 30) }),
  worst: (n) => ({ first: 1000000000000 - n, many: n }),
  approaches: [{ code: { js: `
function primesUpTo(root) {
  const out = new Uint8Array(root + 1), found = [];
  for (let p = 2; p <= root; p++) {
    if (out[p]) continue;
    found.push(p);                           //@ small
    for (let k = p * p; k <= root; k += p) out[k] = 1;
  }
  return found;
}

function primeSerials(first, many) {
  const last = first + many - 1, out = new Uint8Array(many);
  for (const p of primesUpTo(Math.floor(Math.sqrt(last)) + 1)) {
    const start = Math.max(p * p, Math.ceil(first / p) * p);   //@ start
    for (let k = start; k <= last; k += p) {
      out[k - first] = 1;                    //@ cross
    }
  }
  const primes = [];
  for (let i = 0; i < many; i++) {
    if (!out[i] && first + i > 1) primes.push(first + i);   //@ end
  }
  return primes;
}
` } }],
}
