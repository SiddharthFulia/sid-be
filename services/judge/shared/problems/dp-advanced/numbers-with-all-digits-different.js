// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['numbers'],
  call: {
    name: 'countPlates',
    takes: { n: { type: 'long', label: 'Last number n', min: 1, max: 1000000000000000, most: 9999 } },
    gives: 'int',
  },
  examples: [
    { in: { n: 524 }, out: 398, why: '9 numbers have one digit, 81 have two. 288 go from 100 to 499, and 20 from 500 to 524.' },
    { in: { n: 30 }, out: 28, why: 'Only 11 and 22 need a digit twice.' },
    { in: { n: 6 }, out: 6, why: 'A single digit is always in the box.' },
    { in: { n: 4417 }, out: 2474, why: 'From 4,400 on every number has two fours, so nothing is added after 4,398.' },
  ],
  cases: [
    { name: 'The first number', in: { n: 1 } },
    { name: 'The zero is used for the first time', in: { n: 10 } },
    { name: 'All numbers with two digits', in: { n: 99 } },
    { name: 'Two digits equal, not side by side', in: { n: 363 } },
    { name: 'A used digit is smaller than the next', in: { n: 1905 } },
    { name: 'Falling digits', in: { n: 9876 } },
    { name: 'Zeros at the end', in: { n: 7000 } },
    { name: 'Six digits, all different', in: { n: 583014 } },
    { name: 'The third digit comes back', in: { n: 48484 } },
  ],
  large: [1000000, 8000000000, 1000000000000000],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.7), n) : r.int(1, r.pick([60, 999, 9999])) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function ways(free, places) {
  let product = 1;
  for (let i = 0; i < places; i++) product *= free - i;
  return product;
}

function countPlates(n) {
  const digits = [...String(n)].map(Number), size = digits.length;
  let count = 0;
  for (let long = 1; long < size; long++) {
    count += 9 * ways(9, long - 1);              //@ shorter
  }
  const used = new Set();
  for (let place = 0; place < size; place++) {
    let smaller = 0;
    for (let digit = place ? 0 : 1; digit < digits[place]; digit++) {
      if (!used.has(digit)) smaller++;           //@ smaller
    }
    count += smaller * ways(9 - place, size - 1 - place);   //@ behind
    if (used.has(digits[place])) return count;   //@ twice
    used.add(digits[place]);                     //@ use
  }
  return count + 1;                              //@ last
}
` } }],
}
