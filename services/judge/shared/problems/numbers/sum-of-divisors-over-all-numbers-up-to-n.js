// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['number-theory', 'arrays'],
  call: {
    name: 'lastSevenDigits',
    takes: { n: { type: 'long', label: 'Number of cards', min: 1, max: 1000000000000, most: 14 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 8 }, out: 56, why: 'The cards 1 to 8 have the sums 1, 3, 4, 7, 6, 12, 8 and 15. Together that is 56.' },
    { in: { n: 14 }, out: 165, why: 'To the 56 come 13, 18, 12, 28, 14 and 24 for the cards 9 to 14. These are 109 more.' },
    { in: { n: 1 }, out: 1, why: 'There is one card, and only the 1 stands on its back.' },
  ],
  hidden: [
    { name: 'Three cards', in: { n: 3 }, breaks: 'Going only up to the root of n. The root of 3 is rounded down to 1, and the 2 and the 3 on their own cards are lost.', catches: ['Stops at the root of n'] },
    { name: 'A square number of cards', in: { n: 9 }, breaks: 'Counting the 3 with the small divisors and again with the large ones. At 9 the two halves meet in the same number.', catches: ['Counts the middle stretch twice', 'Stops at the root of n'] },
    { name: 'One less than a square', in: { n: 35 }, breaks: 'Adding how many divisors there are, not the divisors. The 35 cards carry 131 numbers, and their sum is 1,007.', catches: ['Counts the divisors, does not add them'] },
    { name: 'The middle is used once', in: { n: 29 }, breaks: 'Going through small divisors and small counts up to 5 each. 29 / 5 is 5 as well, so the 5 belongs to both lists.', catches: ['Counts the middle stretch twice'] },
    { name: 'The middle is a gap', in: { n: 30 }, breaks: 'Leaving the divisor at the root out to be safe. 30 / 5 is 6, so here 5 is in one list only.', catches: ['Leaves the middle stretch out'] },
    { name: 'More than seven digits', in: { n: 6000 }, breaks: 'Returning the whole sum. It is 29,615,145, and only the last seven digits are asked for.', catches: ['Stops at the root of n'] },
    { name: 'More than 32 bits', in: { n: 60000 }, breaks: 'Adding up with 32 bits and taking the last digits at the end. The sum is almost three billion.', catches: ['Adds up with 32 bits'] },
    { name: 'Three million cards', size: 3000000, make: 'worst', breaks: 'Looking for the divisors of each card. Even if each search ends at the root, that is more than three billion steps.', catches: ['card-by-card', 'Adds up with 32 bits'] },
    { name: 'A trillion cards', size: 1000000000000, make: 'worst', breaks: 'One step for each divisor, a trillion in all. And both factors cut to seven digits before their product is halved.', catches: ['card-by-card', 'divisor-by-divisor', 'Halves a remainder'] },
    { name: 'One card less than a trillion', size: 999999999999, make: 'worst', breaks: 'Two lists, one for the small divisors and one for the large ones, with a gap between them at the root.', catches: ['card-by-card', 'divisor-by-divisor', 'Leaves the middle stretch out'] },
    { name: 'A square with twelve digits', size: 999998000001, make: (r, n) => ({ n: Math.max(1, Math.round(Math.sqrt(n))) ** 2 }), breaks: 'A root from a decimal that is off by one, or a middle that is counted twice. Here n is 999,999 times 999,999.', catches: ['card-by-card', 'divisor-by-divisor', 'Counts the middle stretch twice'] },
    { name: 'Very many cards, by chance', size: 1000000000000, make: 'random', breaks: 'Products with up to 24 digits. They need 64 bits, and a remainder after each step.', catches: ['card-by-card', 'divisor-by-divisor', 'Halves a remainder'] },
  ],
  random: (r, size) => ({ n: size ? r.int(Math.ceil(size / 2), size) : r.int(1, 14) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function lastSevenDigits(n) {
  const M = 10000000;
  let total = 0, d = 1;                  //@ begin
  while (d <= n) {
    const cards = Math.floor(n / d);     //@ cards
    const last = Math.floor(n / cards);  //@ last
    let ends = d + last, count = last - d + 1;   //@ add
    if (ends % 2 === 0) ends /= 2;       //@ add
    else count /= 2;
    const stretch = (ends % M) * (count % M) % M;   //@ add
    total = (total + (cards % M) * stretch) % M;   //@ add
    d = last + 1;
  }
  return total;                          //@ end
}
` } }],
}
