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
  cases: [
    { name: 'The first number', in: { n: 1 } },
    { name: 'The first one with two digits', in: { n: 10 } },
    { name: 'The first one that falls out', in: { n: 11 } },
    { name: 'All numbers with two digits', in: { n: 99 } },
    { name: 'Up, down and up again', in: { n: 3524 } },
    { name: 'Only nines', in: { n: 9999 } },
    { name: 'Two zeros inside', in: { n: 5003 } },
    { name: 'Equal digits at the very end', in: { n: 8766 } },
    { name: 'A larger digit after equal ones', in: { n: 33908 } },
    { name: 'Six digits', in: { n: 909090 } },
  ],
  large: [2000000, 1000000000000000],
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
