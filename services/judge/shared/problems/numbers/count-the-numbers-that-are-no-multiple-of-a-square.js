// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LIMIT = 10000000000000
export default {
  level: 'very hard',
  sections: ['number-theory'],
  call: {
    name: 'looseOrders',
    takes: { n: { type: 'long', label: 'Largest order', min: 1, max: LIMIT, most: 60 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 40 }, out: 26, why: '4 · 4 cakes need no box of their own, as 16 is a multiple of 4. Ten orders are multiples of 4, four of 9, one of 25, and 36 is among the first two. So 10 + 4 + 1 - 1 = 14 can be packed.' },
    { in: { n: 9 }, out: 6, why: '4, 8 and 9 cakes can be packed. 1, 2, 3, 5, 6 and 7 cannot.' },
  ],
  hidden: [
    { name: 'A single cake', in: { n: 1 }, breaks: 'Taking away the squares themselves. 1 is a square, but there is no box for a single cake, so the answer is 1.', catches: ['Counts what is no square'] },
    { name: 'The first full box', in: { n: 4 }, breaks: 'Ending just before the root of n. 2 · 2 is exactly 4, so 4 cakes can be packed.', catches: ['Stops before the root', 'Counts what is no square'] },
    { name: 'A box in a box', in: { n: 17 }, breaks: 'Treating 16 like a product of two different primes. Its multiples have already gone with the 4.', catches: ['Counts equal primes too'] },
    { name: 'The first double', in: { n: 36 }, breaks: 'Taking 36 away with the 4 and once more with the 9. It has to come back once.', catches: ['Takes common multiples away twice', 'Stops before the root'] },
    { name: 'The first triple', in: { n: 900 }, breaks: 'A plus for every box made of several primes. 900 has gone three times and come back three times, so it must go once more.', catches: ['Adds again for three primes', 'Takes common multiples away twice'] },
    { name: 'Some thousand orders', in: { n: 52901 }, breaks: 'Signs that are right for small boxes only. 210 · 210 is 44,100, and with its four primes it gets a plus.', catches: ['Adds again for three primes', 'Counts equal primes too'] },
    { name: 'Five billion orders', size: 5000000000, make: (r, n) => ({ n }), breaks: 'Squares in 32 bits. From 46,341 on the square of the box size does not fit any more.', catches: ['Squares in 32 bits', 'cross-out-every-multiple'] },
    { name: 'The largest n', size: LIMIT, make: 'worst', want: ({ n }) => (n === LIMIT ? 6079271018294 : undefined), breaks: 'Crossing out on a wall with ten trillion fields. It fits into no memory.', catches: ['cross-out-every-multiple', 'Squares in 32 bits'] },
    { name: 'The square of a large prime', size: 3162277 ** 2, make: (r, n) => ({ n }), breaks: 'Leaving out the last box size. Its square is n itself, and no other square divides n.', catches: ['cross-out-every-multiple', 'Stops before the root'] },
    { name: 'One less than this square', size: 3162277 ** 2 - 1, make: (r, n) => ({ n }), breaks: 'A root that was rounded up. Then the box size 3,162,277 takes part, though its square is too large by 1.', catches: ['cross-out-every-multiple'] },
    { name: 'A large n, by chance', size: LIMIT, make: 'random', breaks: 'Every way whose steps grow with n itself.', catches: ['cross-out-every-multiple', 'Squares in 32 bits', 'Adds again for three primes'] },
  ],
  random: (r, size) => ({ n: size ? r.int(Math.max(1, Math.floor(size / 2)), size) : r.int(1, 60) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function looseOrders(n) {
  const size = Math.floor(n ** (3 / 7)), small = new Float64Array(size + 1), loose = [];
  const crossed = new Uint8Array(size + 1);
  for (let k = 2; k * k <= size; k++) {
    for (let x = k * k; x <= size; x += k * k) crossed[x] = 1;
  }
  for (let v = 1; v <= size; v++) {
    if (!crossed[v]) loose.push(v);
    small[v] = loose.length;             //@ small
  }
  const far = Math.floor(Math.sqrt(Math.floor(n / (size + 1))));
  const large = new Float64Array(far + 1);
  for (let j = far; j > 0; j--) {
    const m = Math.floor(n / (j * j));
    let count = m, k = 2;                //@ begin
    for (; k * k * k <= m; k++) {
      const i = j * k;
      count -= i <= far ? large[i] : small[Math.floor(n / (i * i))];   //@ row
    }
    const columns = small[Math.floor(m / (k * k))];
    for (let c = 0; c < columns; c++) {
      const top = Math.floor(Math.sqrt(Math.floor(m / loose[c])));
      count -= top - (k - 1);            //@ column
    }
    large[j] = count;                    //@ note
  }
  return far ? large[1] : small[n];      //@ end
}
` } }],
}
