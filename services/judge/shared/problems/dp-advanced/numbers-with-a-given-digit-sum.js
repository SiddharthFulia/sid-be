// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countWinners',
    takes: {
      n: { type: 'long', label: 'Last ticket n', min: 1, max: 1000000000000000, most: 9999 },
      lucky: { type: 'int', label: 'Lucky number', min: 1, max: 135, most: 12 },
    },
    gives: 'long',
  },
  examples: [
    { in: { n: 352, lucky: 8 }, out: 30, why: '9 tickets below 100 win, 8 from 100 to 199, 7 from 200 to 299, and then 305, 314, 323, 332, 341 and 350.' },
    { in: { n: 60, lucky: 12 }, out: 3, why: '39, 48 and 57. One digit alone cannot make 12, so at least 3 has to come from the first one.' },
    { in: { n: 38, lucky: 12 }, out: 0, why: 'The first ticket with the sum 12 would be 39, and it was not sold.' },
    { in: { n: 71, lucky: 8 }, out: 8, why: '8, 17, 26, 35, 44, 53, 62 and the last ticket, 71.' },
  ],
  hidden: [
    { name: 'The first ticket wins', in: { n: 1, lucky: 1 }, breaks: 'Code that leaves out the last ticket.', catches: ['Leaves out the last ticket'] },
    { name: 'Only powers of ten', in: { n: 1000, lucky: 1 }, breaks: 'Code that adds the digits up again until one digit is left.', catches: ['Adds the digits up again until one digit is left', 'Leaves out the last ticket'] },
    { name: 'The last ticket wins', in: { n: 4305, lucky: 12 }, breaks: 'Code that lets a digit be larger than 9.', catches: ['Lets a digit be larger than 9', 'Adds the digits up again until one digit is left', 'Leaves out the last ticket'] },
    { name: 'One digit is too small', in: { n: 9, lucky: 10 }, breaks: 'Code that counts the last ticket without looking at its sum.', catches: ['Counts the last ticket without looking at its sum'] },
    { name: 'The largest sum of three digits', in: { n: 999, lucky: 27 }, breaks: 'Code that leaves out the last ticket, or that lets a digit be larger than 9.', catches: ['Lets a digit be larger than 9', 'Adds the digits up again until one digit is left', 'Leaves out the last ticket'] },
    { name: 'Two digits, more than nine', in: { n: 99, lucky: 11 }, breaks: 'Code that counts the last ticket without looking at its sum, or that adds the digits up again until one digit is left.', catches: ['Lets a digit be larger than 9', 'Adds the digits up again until one digit is left', 'Counts the last ticket without looking at its sum'] },
    { name: 'The first digit is already too much', in: { n: 9100, lucky: 6 }, breaks: 'Code that counts the last ticket without looking at its sum, or that adds the digits up again until one digit is left.', catches: ['Adds the digits up again until one digit is left', 'Counts the last ticket without looking at its sum'] },
    { name: 'Zeros inside n', in: { n: 3004, lucky: 7 }, breaks: 'Code that leaves out the last ticket, or that adds the digits up again until one digit is left.', catches: ['Adds the digits up again until one digit is left', 'Leaves out the last ticket'] },
    { name: 'Six digits, a sum in the middle', in: { n: 654321, lucky: 25 }, breaks: 'Code that lets a digit be larger than 9, or that counts the last ticket without looking at its sum.', catches: ['Lets a digit be larger than 9', 'Adds the digits up again until one digit is left', 'Counts the last ticket without looking at its sum'] },
    { name: 'Random, size 1,000,000,000,000,000', size: 1000000000000000, make: 'random', breaks: 'Ways that are right but too slow. “Test every ticket” runs out of time here.', catches: ['test-every-ticket', 'Lets a digit be larger than 9', 'Adds the digits up again until one digit is left', 'Leaves out the last ticket', 'Counts the last ticket without looking at its sum'] },
    { name: 'Hardest, size 1,000,000,000,000,000', size: 1000000000000000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Test every ticket” runs out of time here.', catches: ['test-every-ticket', 'Lets a digit be larger than 9', 'Leaves out the last ticket'] },
  ],
  random: (r, n) => {
    if (n) { const last = r.int(Math.ceil(n * 0.7), n); return { n: last, lucky: r.int(4, 5) * String(last).length } }
    return { n: r.int(1, r.pick([99, 999, 9999])), lucky: r.int(1, 12) }
  },
  worst: (n) => ({ n, lucky: 9 * (String(n).length - 1) }),
  approaches: [{ code: { js: `
function countWinners(n, lucky) {
  const digits = [...String(n)].map(Number);
  const upTo = [new Array(lucky + 1).fill(1)];   //@ none
  for (let k = 1; k < digits.length; k++) {
    const above = upTo[k - 1], row = [];
    let total = 0;
    for (let t = 0; t <= lucky; t++) {
      total += above[t] - (t >= 10 ? above[t - 10] : 0);   //@ cell
      row.push(total);
    }
    upTo.push(row);
  }
  let count = 0, missing = lucky;
  for (let place = 0; place < digits.length; place++) {
    const free = upTo[digits.length - 1 - place], low = missing - digits[place];
    count += free[missing] - (low >= 0 ? free[low] : 0);   //@ read
    missing = low;
    if (missing < 0) return count;               //@ over
  }
  return missing === 0 ? count + 1 : count;      //@ last
}
` } }],
}
