// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'waysToPay',
    takes: {
      stamps: { type: 'int[]', label: 'Stamp values', min: 2, max: 24, least: 1, upTo: 6, most: 5 },
      target: { type: 'int', label: 'Postage', min: 1, max: 24, most: 10 },
    },
    gives: 'int[][]',
    valid: ({ stamps }) => (new Set(stamps).size < stamps.length ? 'Stamp values: each value may come only once.' : undefined),
  },
  examples: [
    { in: { stamps: [5, 2, 3], target: 8 }, out: [[2, 2, 2, 2], [2, 3, 3], [3, 5]], why: '2 + 2 + 2 + 2, 2 + 3 + 3 and 3 + 5 all make 8. With two stamps of 5 it would already be 10.' },
    { in: { stamps: [3], target: 9 }, out: [[3, 3, 3]], why: 'There is only one value, but you may use it three times.' },
    { in: { stamps: [6, 4], target: 7 }, out: [], why: 'Sums of 4 and 6 are always even, so 7 cannot be reached.' },
  ],
  hidden: [
    { name: 'Every stamp is too large', in: { stamps: [5, 7], target: 4 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'The smallest postage', in: { stamps: [2], target: 1 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A single stamp is enough', in: { stamps: [9, 4, 5], target: 9 }, breaks: 'Code that lists the same stamps once for each order.', catches: ['Lists the same stamps once for each order', 'Always takes the largest stamp that fits'] },
    { name: 'The largest stamp', in: { stamps: [24, 4, 12], target: 24 }, breaks: 'Code that sorts the values as text and stops too early.', catches: ['Lists the same stamps once for each order', 'Uses each value only once', 'Always takes the largest stamp that fits', 'Sorts the values as text and stops too early'] },
    { name: 'Values with one and two digits', in: { stamps: [12, 5, 3], target: 11 }, breaks: 'Code that uses each value only once.', catches: ['Lists the same stamps once for each order', 'Uses each value only once', 'Always takes the largest stamp that fits', 'Sorts the values as text and stops too early'] },
    { name: 'One value is larger than the postage', in: { stamps: [11, 2, 4], target: 10 }, breaks: 'Code that always takes the largest stamp that fits.', catches: ['Lists the same stamps once for each order', 'Uses each value only once', 'Always takes the largest stamp that fits', 'Sorts the values as text and stops too early'] },
    { name: 'Odd postage, even stamps', in: { stamps: [8, 2, 6, 4], target: 23 }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'Six values and the largest postage', in: { stamps: [7, 6, 5, 4, 3, 2], target: 24 }, breaks: 'Code that uses each value only once, or that lists the same stamps once for each order.', catches: ['Lists the same stamps once for each order', 'Uses each value only once', 'Always takes the largest stamp that fits'] },
  ],
  same: 'any order inside too',
  random: (r) => ({ stamps: r.shuffle(range(2, r.pick([6, 7, 13]))).slice(0, r.int(1, 4)), target: r.int(r.pick([1, 6]), 10) }),
  approaches: [{ code: { js: `
function waysToPay(stamps, target) {
  const sorted = [...stamps].sort((a, b) => a - b);   //@ sort
  const ways = [], row = [];

  function add(from, left) {
    if (left === 0) {
      ways.push([...row]);                      //@ found
      return;
    }
    for (let i = from; i < sorted.length; i++) {
      if (sorted[i] > left) break;              //@ stop
      row.push(sorted[i]);                      //@ add
      add(i, left - sorted[i]);                 //@ add
      row.pop();
    }
  }

  add(0, target);                               //@ begin
  return ways;                                  //@ end
}
` } }],
}
