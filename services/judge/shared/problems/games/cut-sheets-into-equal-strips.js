// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'sheetsToBegin',
    takes: { sheets: { type: 'int[][]', label: 'Sheets (width, height)', min: 1, max: 1000000000, least: 1, upTo: 100, most: 4 } },
    gives: 'int',
    valid: ({ sheets }) => (sheets.some((s) => s.length !== 2) ? 'Each sheet has a width and a height.' : undefined),
  },
  examples: [
    { in: { sheets: [[6, 3], [5, 5]] }, out: 2, why: 'He can cut the first sheet into 2 pieces of 3×3. Whatever happens to one of them he repeats on the other, and on 5×5 he has the last word too. Or he cuts 5×5 into 5 strips. They cancel in pairs, and the one that remains balances the first sheet.' },
    { in: { sheets: [[1, 7], [8, 1]] }, out: 0, why: 'If he cuts 1×7, the other one makes 8 strips of 8×1, and nothing is left to cut. If he cuts 8×1, he gets an even number of strips, which cancel, and the other one cuts 1×7.' },
    { in: { sheets: [[9, 5], [2, 7], [1, 1]] }, out: 1, why: 'Only the first sheet will do. He cuts it into 5 strips of 9×1. Four of them cancel, and the last one is worth as much as 2×7.' },
  ],
  hidden: [
    { name: 'Nothing to cut', in: { sheets: [[1, 1]] }, breaks: 'Counting a sheet although it cannot be cut. The first apprentice loses at once.', catches: ['Counts all sheets when he can win'] },
    { name: 'One sheet with equal sides', in: { sheets: [[7, 7]] }, breaks: 'Adding the primes of both sides. They are two piles of one each, so the other one answers with the same cut in the other direction.', catches: ['Adds the primes of both sides'] },
    { name: 'Many factors of 2', in: { sheets: [[64, 1], [2, 1]] }, breaks: 'Counting each factor 2. Any even number of strips cancels, so 64 is worth no more than 2, and these two sheets balance.', catches: ['Counts every factor 2'] },
    { name: 'Both sides even', in: { sheets: [[4, 6], [1, 10]] }, breaks: 'Adding 1 for each even side. Two even sides give no more than one, because both only offer the cut that leaves nothing.', catches: ['Counts an even side twice'] },
    { name: 'The same prime three times', in: { sheets: [[27, 1], [1, 5]] }, breaks: 'Counting different primes only. 27 can be cut into 3, 9 or 27 strips, so it is worth 3 and not 1.', catches: ['Counts each prime only once'] },
    { name: 'A sheet that is worth nothing', in: { sheets: [[3, 3], [11, 1]] }, breaks: 'Beginning only where a worth gets smaller. 3×3 is worth 0, but cut into 3 strips it is worth 1 and balances the other sheet.', catches: ['Only looks for a smaller worth'] },
    { name: 'A sheet that fits nowhere', in: { sheets: [[9, 1], [1, 15], [3, 25], [1, 1]] }, breaks: 'Calling every sheet good once the first one can win. Here only one cut on one sheet leads to a balance.', catches: ['Counts all sheets when he can win'] },
    { name: 'Most sheets, sides by chance', size: 100, make: 'random', breaks: 'Trying every number of strips up to the side. One side alone can mean a billion of them.', catches: ['try-every-cut'] },
    { name: 'Most sheets, largest primes', size: 100, make: 'worst', breaks: 'Stopping only at the side itself when looking for factors. These sides are primes, so the search has to end at the root.', catches: ['try-every-cut', 'Forgets the last prime'] },
    { name: 'As many factors as possible', size: 100, make: (r, n) => ({ sheets: upTo(Math.min(100, n)).map((i) => [[3 ** r.int(9, 18), 3 ** r.int(0, 18)], [2 * 3 ** r.int(0, 18), 5 ** r.int(0, 12)], [5 ** r.int(6, 12), 3 ** r.int(6, 18)]][i % 3]) }), breaks: 'Following each cut with all that comes after it. A side of 387,420,489 is 3 eighteen times.', catches: ['try-every-cut', 'Adds the primes of both sides', 'Counts each prime only once'] },
    { name: 'A large prime', size: 999999937, make: (r, n) => ({ sheets: [[n, n], [2, 1]] }), want: () => 2, breaks: 'Forgetting what is left of a side after the search for factors. Here it is the whole side, a prime, and the only cut that it allows wins.', catches: ['Forgets the last prime', 'try-every-cut'] },
    { name: 'A large prime times itself', size: 999002449, make: (r, n) => ({ sheets: [[n, 1], [9, 1], [1, n], [n, 1]] }), want: () => 0, breaks: 'Ending the search for factors too early, at a round number such as 31,000. This side is 31,607 times 31,607, two primes, just like 9 is 3 times 3.', catches: ['try-every-cut'] },
    { name: 'The largest sheet of all', size: 1000000000, make: (r, n) => ({ sheets: [[n, n], [2, 1]] }), want: () => 0, breaks: 'Calling a huge sheet a win. Both sides have nine primes 5, which cancel, and the many factors 2 add no more than 1.', catches: ['Counts an even side twice', 'try-every-cut'] },
  ],
  random: (r, n) => ({ sheets: n ? r.list(Math.min(100, n), () => [r.int(1, 1000000000), r.chance(0.2) ? 1 : r.int(1, 1000000000)]) : r.list(r.int(1, 4), () => [r.int(1, r.pick([9, 30])), r.int(1, r.pick([3, 16]))]) }),
  worst: (n) => ({ sheets: upTo(Math.min(100, n)).map((i) => [999999937, i ? 999999929 : 1]) }),
  approaches: [{ code: { js: `
function oddPrimes(x) {
  while (x % 2 === 0) x /= 2;
  let count = 0;
  for (let p = 3; p * p <= x; p += 2) {
    while (x % p === 0) { x /= p; count++; }
  }
  return x > 1 ? count + 1 : count;
}

function sheetsToBegin(sheets) {
  const facts = [];
  let total = 0, good = 0;
  for (const [w, h] of sheets) {
    const a = oddPrimes(w), b = oddPrimes(h);
    const even = w % 2 === 0 || h % 2 === 0 ? 1 : 0;
    facts.push([a, b, even, (a ^ b) + even]);        //@ worth
    total ^= (a ^ b) + even;                         //@ total
  }
  for (const [a, b, even, worth] of facts) {
    const want = total ^ worth;                      //@ want
    const rest = want - even;
    if ((want === 0 && even === 1) || (rest >= 0 && ((rest ^ b) < a || (rest ^ a) < b))) {
      good++;                                        //@ count
    }
  }
  return good;                                       //@ end
}
` } }],
}
