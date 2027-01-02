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
  hidden: [
    { name: 'The first number', in: { n: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The zero is used for the first time', in: { n: 10 }, breaks: 'Code that forgets that the 0 may stand at the second place.', catches: ['Forgets that the 0 may stand at the second place'] },
    { name: 'All numbers with two digits', in: { n: 99 }, breaks: 'Code that goes on along n behind a digit that is gone.', catches: ['Goes on along n behind a digit that is gone', 'Forgets that the 0 may stand at the second place'] },
    { name: 'Two digits equal, not side by side', in: { n: 363 }, breaks: 'Code that counts used digits among the smaller ones.', catches: ['Compares only digits that stand side by side', 'Counts used digits among the smaller ones', 'Goes on along n behind a digit that is gone', 'Forgets that the 0 may stand at the second place'] },
    { name: 'A used digit is smaller than the next', in: { n: 1905 }, breaks: 'Code that compares only digits that stand side by side.', catches: ['Compares only digits that stand side by side', 'Counts used digits among the smaller ones', 'Forgets that the 0 may stand at the second place'] },
    { name: 'Falling digits', in: { n: 9876 }, breaks: 'Code that compares only digits that stand side by side, or that forgets that the 0 may stand at the second place.', catches: ['Compares only digits that stand side by side', 'Forgets that the 0 may stand at the second place'] },
    { name: 'Zeros at the end', in: { n: 7000 }, breaks: 'Code that goes on along n behind a digit that is gone, or that compares only digits that stand side by side.', catches: ['Compares only digits that stand side by side', 'Goes on along n behind a digit that is gone', 'Forgets that the 0 may stand at the second place'] },
    { name: 'Six digits, all different', in: { n: 583014 }, breaks: 'Code that counts used digits among the smaller ones, or that forgets that the 0 may stand at the second place.', catches: ['Compares only digits that stand side by side', 'Counts used digits among the smaller ones', 'Forgets that the 0 may stand at the second place'] },
    { name: 'The third digit comes back', in: { n: 48484 }, breaks: 'Code that counts used digits among the smaller ones, or that goes on along n behind a digit that is gone.', catches: ['Compares only digits that stand side by side', 'Counts used digits among the smaller ones', 'Goes on along n behind a digit that is gone', 'Forgets that the 0 may stand at the second place'] },
    { name: 'Random, size 1,000,000,000,000,000', size: 1000000000000000, make: 'random', breaks: 'Ways that are right but too slow. “Test every number” and “Grow only the numbers that work” run out of time here in some languages.', catches: ['test-every-number', 'grow-only-what-works: python', 'Compares only digits that stand side by side', 'Goes on along n behind a digit that is gone', 'Forgets that the 0 may stand at the second place'] },
    { name: 'Hardest, size 1,000,000,000,000,000', size: 1000000000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Test every number” and “Grow only the numbers that work” run out of time here in some languages.', catches: ['test-every-number', 'grow-only-what-works: python', 'Compares only digits that stand side by side', 'Goes on along n behind a digit that is gone', 'Forgets that the 0 may stand at the second place'] },
  ],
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
