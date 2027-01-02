// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countBadges',
    takes: { n: { type: 'long', label: 'Last number n', min: 1, max: 1000000000000000, most: 9999 } },
    gives: 'long',
  },
  examples: [
    { in: { n: 213 }, out: 183, why: '9 numbers with one digit, 81 with two, 81 from 100 to 199, and 12 from 200 to 213. 211 is not among them.' },
    { in: { n: 100 }, out: 90, why: '11, 22 and so on up to 99 fall out, and so does 100 with its two zeros.' },
    { in: { n: 9 }, out: 9, why: 'A single digit has no neighbour.' },
    { in: { n: 2447 }, out: 1827, why: 'The numbers from 2,440 to 2,447 all begin with 244, so none of them can be stamped.' },
  ],
  hidden: [
    { name: 'The first number', in: { n: 1 }, breaks: 'Code that leaves out n itself.', catches: ['Leaves out n itself'] },
    { name: 'The first one with two digits', in: { n: 10 }, breaks: 'Code that counts only the numbers with as many digits as n.', catches: ['Leaves out n itself', 'Counts only the numbers with as many digits as n'] },
    { name: 'The first one that falls out', in: { n: 11 }, breaks: 'Code that counts only the numbers with as many digits as n.', catches: ['Counts only the numbers with as many digits as n'] },
    { name: 'All numbers with two digits', in: { n: 99 }, breaks: 'Code that counts only the numbers with as many digits as n.', catches: ['Counts only the numbers with as many digits as n'] },
    { name: 'Up, down and up again', in: { n: 3524 }, breaks: 'Code that allows no digit twice, wherever it stands.', catches: ['Allows no digit twice, wherever it stands', 'Leaves out n itself', 'Counts only the numbers with as many digits as n'] },
    { name: 'Only nines', in: { n: 9999 }, breaks: 'Code that allows no digit twice, wherever it stands.', catches: ['Allows no digit twice, wherever it stands', 'Counts only the numbers with as many digits as n'] },
    { name: 'Two zeros inside', in: { n: 5003 }, breaks: 'Code that goes on along n behind two equal digits.', catches: ['Allows no digit twice, wherever it stands', 'Goes on along n behind two equal digits', 'Counts only the numbers with as many digits as n'] },
    { name: 'Equal digits at the very end', in: { n: 8766 }, breaks: 'Code that allows no digit twice, wherever it stands.', catches: ['Allows no digit twice, wherever it stands', 'Counts only the numbers with as many digits as n'] },
    { name: 'A larger digit after equal ones', in: { n: 33908 }, breaks: 'Code that goes on along n behind two equal digits.', catches: ['Allows no digit twice, wherever it stands', 'Goes on along n behind two equal digits', 'Counts only the numbers with as many digits as n'] },
    { name: 'Six digits', in: { n: 909090 }, breaks: 'Code that leaves out n itself.', catches: ['Allows no digit twice, wherever it stands', 'Leaves out n itself', 'Counts only the numbers with as many digits as n'] },
    { name: 'Random, size 1,000,000,000,000,000', size: 1000000000000000, make: 'random', breaks: 'Ways that are right but too slow. “Test every number” runs out of time here.', catches: ['test-every-number', 'Allows no digit twice, wherever it stands', 'Goes on along n behind two equal digits', 'Leaves out n itself', 'Counts only the numbers with as many digits as n'] },
    { name: 'Hardest, size 1,000,000,000,000,000', size: 1000000000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Test every number” runs out of time here.', catches: ['test-every-number', 'Allows no digit twice, wherever it stands', 'Goes on along n behind two equal digits', 'Leaves out n itself', 'Counts only the numbers with as many digits as n'] },
  ],
  random: (r, n) => ({ n: n ? r.int(Math.ceil(n * 0.9), n) : r.int(1, r.pick([60, 999, 9999])) }),
  worst: (n) => ({ n }),
  approaches: [{ code: { js: `
function countBadges(n) {
  let count = 0, last = 0, stopped = false;      //@ begin
  for (const digit of [...String(n)].map(Number)) {
    let sign;
    if (stopped) {
      sign = 9;                                  //@ full
    } else if (digit < last) {
      sign = digit + 1;                          //@ below
    } else {
      sign = digit;                              //@ above
      stopped = digit === last;
    }
    count = count * 9 + sign;                    //@ count
    last = digit;
  }
  return count;                                  //@ end
}
` } }],
}
