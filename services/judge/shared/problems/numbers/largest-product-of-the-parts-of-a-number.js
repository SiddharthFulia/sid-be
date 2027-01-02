// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LIMIT = 9000000000000000
export default {
  level: 'medium',
  sections: ['greedy', 'dp-sequences'],
  call: {
    name: 'mostDinners',
    takes: { n: { type: 'long', label: 'Dishes', min: 2, max: LIMIT, most: 20 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 13 }, out: 108, why: 'Four courses with 3, 3, 3 and 4 dishes give 3 · 3 · 3 · 4 = 108 dinners.' },
    { in: { n: 11 }, out: 54, why: '3 · 3 · 3 · 2 is 54. With 4, 4 and 3 dishes there are only 48.' },
    { in: { n: 3 }, out: 2, why: 'There have to be two courses, so one gets 2 dishes and the other 1.' },
  ],
  hidden: [
    { name: 'Two dishes', in: { n: 2 }, breaks: 'Leaving both dishes in one course. Two courses are asked for, and 1 · 1 is 1.', catches: ['Allows a single course'] },
    { name: 'One more than three', in: { n: 4 }, breaks: 'Taking a 3 and leaving a 1. 3 · 1 is 3, but 2 · 2 is 4.', catches: ['Leaves a course with one dish'] },
    { name: 'Only threes', in: { n: 21 }, breaks: 'Dividing into twos, or into two courses of about equal size. Seven threes give 2,187.', catches: ['Uses twos only', 'Makes two equal courses'] },
    { name: 'The first product beyond the remainder', in: { n: 61 }, breaks: 'Comparing remainders. The best product is 4,649,045,868 and leaves 649,045,840, so smaller products look better.', catches: ['Compares remainders', 'Leaves a course with one dish'] },
    { name: 'Exact in 64 bits only', in: { n: 109 }, breaks: 'Working out the whole product as a decimal number. It has 18 digits, and only about 16 are exact.', catches: ['Works with decimal numbers', 'Compares remainders'] },
    { name: 'A few hundred dishes', in: { n: 500 }, breaks: 'Every way that needs the whole product. It has 80 digits, so the remainder has to be taken on the way.', catches: ['Works with decimal numbers', 'Compares remainders', 'Uses twos only'] },
    { name: 'Two million dishes', size: 2000000, make: (r, n) => ({ n }), breaks: 'A table in which each entry looks at all smaller ones. That makes two million million steps.', catches: ['table-of-all-menus', 'Works with decimal numbers'] },
    { name: 'The largest n', size: LIMIT, make: 'worst', breaks: 'Handing out one course after the other. That would be 3,000,000,000,000,000 courses.', catches: ['table-of-all-menus', 'threes-one-by-one', 'Keeps the exponent in 32 bits'] },
    { name: 'One less than the largest n', size: LIMIT, make: (r, n) => ({ n: n - 1 }), breaks: 'Forgetting the 2 that is left over, or a power with an exponent that was cut to 32 bits.', catches: ['table-of-all-menus', 'threes-one-by-one', 'Keeps the exponent in 32 bits'] },
    { name: 'Two less than the largest n', size: LIMIT, make: (r, n) => ({ n: n - 2 }), breaks: 'Leaving a course with one dish at the end. A 3 and the 1 have to become a 4.', catches: ['table-of-all-menus', 'threes-one-by-one', 'Leaves a course with one dish'] },
    { name: 'A large n, by chance', size: LIMIT, make: 'random', breaks: 'Every way whose steps grow with n.', catches: ['table-of-all-menus', 'threes-one-by-one', 'Keeps the exponent in 32 bits'] },
  ],
  random: (r, size) => ({ n: size ? r.int(Math.max(2, Math.floor(size * 0.8)), size) : r.chance(0.3) ? r.int(2, 4) : r.int(5, 20) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function mostDinners(n) {
  const M = 1000000007n;
  if (n <= 3) return n - 1;              //@ small
  let count = Math.floor(n / 3);         //@ divide
  let product = 1n, base = 3n;           //@ divide
  if (n % 3 === 1) {
    count--;                             //@ four
    product = 4n;                        //@ four
  }
  if (n % 3 === 2) {
    product = 2n;                        //@ two
  }
  while (count > 0) {
    if (count % 2 === 1) {
      product = product * base % M;      //@ take
    }
    base = base * base % M;              //@ square
    count = Math.floor(count / 2);       //@ square
  }
  return Number(product);                //@ end
}
` } }],
}
