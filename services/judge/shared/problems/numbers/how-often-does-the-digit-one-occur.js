// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'countOnes',
    takes: { n: { type: 'long', label: 'Last page, n', min: 1, max: 1000000000000000, most: 400 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 113 }, out: 40, why: 'The last place is a 1 in 12 numbers, the one before it in 14, and the first of three places in 14. Together that is 40.' },
    { in: { n: 13 }, out: 6, why: 'They are in 1, 10, 11, 12 and 13, and the 11 has two of them.' },
    { in: { n: 99 }, out: 20, why: 'Ten in the last place, in 1, 11, 21 and so on, and ten in front, from 10 to 19.' },
    { in: { n: 9 }, out: 1, why: 'Only the 1 itself, all other digits are larger.' },
  ],
  cases: [
    { name: 'Only one page', in: { n: 1 } },
    { name: 'The first number with two digits', in: { n: 10 } },
    { name: 'All ones', in: { n: 111 } },
    { name: 'The ones are over', in: { n: 200 } },
    { name: 'Right before the two', in: { n: 199 } },
    { name: 'A zero in the middle', in: { n: 305 } },
    { name: 'Four digits', in: { n: 1000 } },
    { name: 'As many ones as pages', in: { n: 199981 } },
  ],
  large: [1000000, 1000000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.pick([r.int(10, 60), r.int(100, 400), r.int(100, 400)]) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function countOnes(n) {
  let total = 0;                             //@ begin
  for (let p = 1; p <= n; p *= 10) {
    const rest = n % (10 * p);               //@ turn
    total += Math.floor(n / (10 * p)) * p;   //@ full
    total += Math.min(Math.max(rest - p + 1, 0), p);   //@ last
  }
  return total;                              //@ end
}
` } }],
}
