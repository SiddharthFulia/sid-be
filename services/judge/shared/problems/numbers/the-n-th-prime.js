// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'seaViewRoom',
    takes: { n: { type: 'int', label: 'Guest', min: 1, max: 100000, most: 25 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 10 }, out: 29, why: 'The rooms are 2, 3, 5, 7, 11, 13, 17, 19, 23 and 29. The 25 is not one of them, it is 5 · 5.' },
    { in: { n: 1 }, out: 2, why: 'Room 1 has no view of the sea, because 1 is not a prime number.' },
    { in: { n: 5 }, out: 11, why: 'After 2, 3, 5 and 7 comes the 11.' },
    { in: { n: 25 }, out: 97, why: 'Up to 100 there are exactly 25 prime numbers, and 97 is the last one.' },
  ],
  cases: [
    { name: 'Second guest', in: { n: 2 } },
    { name: 'Third guest', in: { n: 3 } },
    { name: 'Fourth guest', in: { n: 4 } },
    { name: 'The first guest above five', in: { n: 6 } },
    { name: 'Just behind a square of a prime', in: { n: 31 } },
    { name: 'Guest 168, the last below 1,000', in: { n: 168 } },
    { name: 'Room above ten times the guest', in: { n: 7000 } },
  ],
  large: [1000, 100000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, 25) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function seaViewRoom(n) {
  const wide = Math.log(n) + Math.log(Math.log(n));
  const end = n < 6 ? 11 : Math.floor(n * wide);   //@ end
  const crossed = new Uint8Array(end + 1);
  let guest = 0;
  for (let p = 2; p <= end; p++) {
    if (crossed[p]) continue;
    guest++;                                 //@ count
    if (guest === n) return p;               //@ found
    for (let k = p * p; k <= end; k += p) crossed[k] = 1;   //@ cross
  }
}
` } }],
}
