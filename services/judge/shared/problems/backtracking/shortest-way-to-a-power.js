// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'fewestMultiplications',
    takes: { n: { type: 'int', label: 'Exponent', min: 1, max: 500, most: 160 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 27 }, out: 6, why: 'x², x³, x⁶, x⁹, x¹⁸ and x²⁷. Halving the exponent again and again takes seven: x², x³, x⁶, x¹², x¹³, x²⁶, x²⁷.' },
    { in: { n: 32 }, out: 5, why: 'Multiply each result by itself: x², x⁴, x⁸, x¹⁶, x³². Nothing grows faster than that.' },
    { in: { n: 14 }, out: 5, why: 'For example x², x³, x⁶, x⁷ and x¹⁴. Here halving finds a shortest way as well: it is not always wrong.' },
  ],
  hidden: [
    { name: 'Nothing to do', in: { n: 1 }, breaks: 'Beginning to count at 1. The power x is there already, so no multiplication is needed.' },
    { name: 'One multiplication', in: { n: 2 }, breaks: 'Allowing one multiplication more than needed. x times x is x² already, and one doubling gets exactly there.', catches: ['Gives up when doubling just gets there'] },
    { name: 'One doubling after the other', in: { n: 64 }, breaks: 'Giving up when doubling ends exactly at n. That is no reason to stop: 64 is reached with 6 doublings, just in time.', catches: ['Gives up when doubling just gets there'] },
    { name: 'One less than a power of two', in: { n: 31 }, breaks: 'Halving the exponent. For 31 that takes 8 multiplications, and 7 are enough.', catches: ['Halves the exponent'] },
    { name: 'A prime number', in: { n: 23 }, breaks: 'Building 23 from its factors, or from 22 and one more. That takes 7. The way 1, 2, 3, 5, 10, 20, 23 takes 6.', catches: ['Uses the best numbers for the factors', 'Halves the exponent'] },
    { name: 'Two rows for one number', in: { n: 154 }, breaks: 'Keeping a single row of powers for each exponent. The one that is best for a part is not always the one that 154 needs: 9 are enough, and it seems to take 10.', catches: ['Keeps one row for each exponent'] },
    { name: 'Two rows for a prime number', make: () => ({ n: 233 }), want: () => 10, breaks: 'The same with a number that has no factors. 10 are enough, and with one kept row for each exponent it seems to take 11.', catches: ['Keeps one row for each exponent'], near: ['every-row: python'] },
    { name: 'Not more than its half', make: () => ({ n: 382 }), want: () => 11, breaks: 'Believing that an even exponent takes one more than its half. 191 takes 11, and 382 takes 11 as well.', catches: ['Takes the half and one more', 'Keeps one row for each exponent', 'every-row: python'], near: ['every-row: js, java, cpp'] },
    { name: 'The first one with twelve', make: () => ({ n: 379 }), want: () => 12, breaks: 'Following every row to its end. Of all exponents that take 12 multiplications this is the smallest.', catches: ['every-row', 'Halves the exponent'] },
    { name: 'The most work', make: () => ({ n: 383 }), want: () => 12, breaks: 'Going on with rows that come too late even if they only double from there. Without that look ahead there are 1.76 billion calls.', catches: ['every-row', 'Halves the exponent'] },
    { name: 'The largest exponent', make: () => ({ n: 500 }), breaks: 'Doubling as long as it fits, and then adding what is missing. 500 is 256 + 128 + 64 + 32 + 16 + 4, which takes 13 in all.', catches: ['Halves the exponent', 'every-row: python'], near: ['every-row: js, java, cpp'] },
  ],
  random: (r) => ({ n: r.chance(0.3) ? r.pick([15, 23, 27, 30, 31, 43, 46, 47, 59, 60]) : r.int(1, 64) }),
  approaches: [{ code: { js: `
function fewestMultiplications(n) {
  const powers = [1];                                     //@ begin

  function reach(left) {
    const last = powers[powers.length - 1];
    if (last === n) return true;                          //@ there
    if (left === 0) return false;
    const growth = 2 ** (left - 1);                       //@ least
    const least = Math.max(last + 1, Math.ceil(n / growth));   //@ least
    for (let i = powers.length - 1; i >= 0; i--) {
      for (let j = i; j >= 0; j--) {
        const product = powers[i] + powers[j];
        if (product < least) break;
        if (product > n) continue;
        powers.push(product);                             //@ make
        if (reach(left - 1)) return true;
        powers.pop();                                     //@ back
      }
    }
    return false;
  }

  let limit = 0;
  while (!reach(limit)) limit++;                          //@ limit
  return limit;                                           //@ end
}
` } }],
}
