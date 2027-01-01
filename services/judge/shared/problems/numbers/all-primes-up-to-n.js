// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'primesUpTo',
    takes: { n: { type: 'int', label: 'Last number', min: 0, max: 1000000, most: 60 } },
    gives: 'int[]',
  },
  examples: [
    { in: { n: 49 }, out: [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], why: '15 of the numbers up to 49 are prime. 49 is not one of them: it is 7 · 7.' },
    { in: { n: 13 }, out: [2, 3, 5, 7, 11, 13], why: '13 is prime, so the last number is part of the answer.' },
    { in: { n: 1 }, out: [], why: '1 is not a prime number, and nothing smaller is one either.' },
  ],
  cases: [
    { name: 'Zero', in: { n: 0 } },
    { name: 'The first prime itself', in: { n: 2 } },
    { name: 'Two primes side by side', in: { n: 3 } },
    { name: 'The first square', in: { n: 4 } },
    { name: 'Square of 5', in: { n: 25 } },
    { name: 'One more than a square', in: { n: 26 } },
    { name: 'The last number is prime', in: { n: 97 } },
    { name: 'Square of 31', in: { n: 961 } },
  ],
  large: [1000, 1000000],
  random: (r, n) => ({ n: n ? r.int(n >> 1, n) : r.int(0, 60) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function primesUpTo(n) {
  const crossed = new Uint8Array(n + 1);   //@ begin
  for (let p = 2; p * p <= n; p++) {       //@ walk
    if (crossed[p]) continue;              //@ walk
    for (let m = p * p; m <= n; m += p) {  //@ cross
      crossed[m] = 1;                      //@ cross
    }
  }
  const primes = [];
  for (let x = 2; x <= n; x++) {
    if (!crossed[x]) primes.push(x);       //@ end
  }
  return primes;
}
` } }],
}
