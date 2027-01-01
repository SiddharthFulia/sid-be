// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'numbers'],
  call: {
    name: 'fewestStores',
    takes: { stock: { type: 'long[]', label: 'Bottles in each store', min: 1, max: 1000000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'int',
  },
  examples: [
    { in: { stock: [24, 36, 18, 10, 30, 45, 21, 14] }, out: 3, why: 'Any two neighbours can share larger boxes: 45 and 21 those for 3, 21 and 14 those for 7. But 45, 21 and 14 together have only 1 in common.' },
    { in: { stock: [14, 1, 6] }, out: 1, why: 'A store with a single bottle needs the smallest box on its own.' },
    { in: { stock: [6, 10, 4, 22] }, out: -1, why: 'Every stock is even, so boxes for 2 always work.' },
  ],
  hidden: [
    { name: 'One store, one bottle', in: { stock: [1] }, breaks: 'Asking for two stores. A single 1 is a stretch already.', catches: ['Forgets a single 1'] },
    { name: 'One large store', in: { stock: [1000000000000] }, breaks: 'Taking a store alone for a stretch without a common factor. Its own number divides it.' },
    { name: 'A single bottle at the end', in: { stock: [9, 12, 8, 1] }, breaks: 'Stopping at 9, 12, 8 or at the pair 8, 1. The last store alone is enough.', catches: ['Forgets a single 1', 'Takes the first stretch it finds'] },
    { name: 'Each pair shares something', in: { stock: [14, 21, 6] }, breaks: 'Looking at neighbours two by two. 14 and 21 share 7, 21 and 6 share 3, all three share nothing.', catches: ['Looks at pairs only'] },
    { name: 'A shorter one comes later', in: { stock: [30, 12, 20, 45, 9, 8] }, breaks: 'Keeping the first stretch. 12, 20 and 45 are three stores, 9 and 8 only two.', catches: ['Takes the first stretch it finds'] },
    { name: 'The stretch begins inside the last one', in: { stock: [4, 6, 10, 15, 3, 9] }, breaks: 'Beginning again behind a stretch that was found. 6, 10 and 15 lie inside 4, 6, 10 and 15.', catches: ['Begins again after each find'] },
    { name: 'The seam moves', in: { stock: [6, 4, 9, 27, 18, 3] }, breaks: 'Not clearing the new side when all of it moves over. The divisor of stores that went out long ago would still be in it.', catches: ['Does not clear the new side'] },
    { name: 'No stretch at all', in: { stock: [35, 14, 49, 7, 21] }, breaks: 'Returning 0 or the number of stores. All stocks are multiples of 7.', catches: ['Returns 0 if there is none'] },
    { name: 'More than 32 bits', in: { stock: [6442450941, 2147483647, 4294967294] }, breaks: 'Stocks in 32 bits. All three are multiples of 2,147,483,647.', catches: ['Cuts the stocks to 32 bits'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Small slips: with numbers by chance the window turns over very often.', catches: ['Does not clear the new side'] },
    { name: 'Largest size, one large factor', size: 100000, make: (r, n) => ({ stock: r.list(n, () => 999983 * r.int(1, 1000000)) }), want: () => -1, breaks: 'Stocks in 32 bits. All of them are multiples of 999,983, which 32 bits do not keep, and no walk from a store ends early.', catches: ['from-every-store', 'Cuts the stocks to 32 bits'] },
    { name: 'Largest size, all even', size: 100000, make: (r, n) => ({ stock: r.list(n, () => 2 * r.int(1, 500000000000)) }), want: () => -1, breaks: 'Going on from every store. The divisor soon falls to 2, but never to 1, so no walk ends early.', catches: ['from-every-store', 'Returns 0 if there is none'] },
    { name: 'Largest size, two ends far apart', size: 100000, make: (r, n, q = n >> 2) => ({ stock: Array.from({ length: n }, (_, i) => (i === q ? 2 : i === n - 1 - q ? 3 : 6 * r.int(1, 150000000000))) }), want: ({ stock: { length: n } }) => n - 2 * (n >> 2), breaks: 'Going on from every store. Only a stretch with both the 2 and the 3 will do, and they lie 50,000 stores apart.', catches: ['from-every-store', 'Looks at pairs only'] },
    { name: 'Largest size, a long chain', size: 100000, make: (r, n) => ({ stock: Array.from({ length: n }, (_, i) => 2 ** Math.min(39, i + 1)) }), want: () => -1, breaks: 'Keeping one entry for each first store. Here 39 different divisors stay for every end, and no more.', catches: ['from-every-store'] },
  ],
  random: (r, n = r.int(1, 8)) => {
    if (n > 10) return { stock: r.list(n, () => r.int(2, 1000000000000)) }
    const parts = r.pick([[2, 3, 5], [2, 3, 5, 7], [2, 2, 3]])
    return { stock: r.list(n, () => r.list(r.int(r.chance(0.1) ? 0 : 1, 3), () => r.pick(parts)).reduce((a, p) => a * p, 1)) }
  },
  worst: (n) => ({ stock: Array.from({ length: n }, (_, i) => 6 * (1 + ((i * 7919) % 100003)) + 6 * (i % 7)) }),
  approaches: [{ code: { js: `
function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

function fewestStores(stock) {
  const n = stock.length, stack = [];                //@ begin
  let best = n + 1, first = 0, fresh = 0;            //@ begin
  for (let end = 0; end < n; end++) {
    fresh = gcd(stock[end], fresh);                  //@ come
    while (first <= end) {
      if (stack.length === 0) {
        let divisor = 0;                             //@ turn
        for (let i = end; i >= first; i--) {         //@ turn
          divisor = gcd(stock[i], divisor);          //@ turn
          stack.push(divisor);                       //@ turn
        }
        fresh = 0;                                   //@ turn
      }
      if (gcd(stack[stack.length - 1], fresh) !== 1) break;
      best = Math.min(best, end - first + 1);        //@ found
      stack.pop();                                   //@ found
      first++;                                       //@ found
    }
  }
  return best <= n ? best : -1;                      //@ end
}
` } }],
}
