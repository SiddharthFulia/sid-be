// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['two-pointers', 'backtracking'],
  call: {
    name: 'canBeSum',
    takes: {
      invoices: { type: 'long[]', label: 'Invoices', min: 1, max: 100000000000000, least: 1, upTo: 40, most: 6 },
      paid: { type: 'long', label: 'Payment', min: 1, max: 4000000000000000 },
    },
    gives: 'bool',
  },
  examples: [
    { in: { invoices: [7, 22, 9, 31, 18, 15], paid: 44 }, out: true, why: '7 + 22 + 15 = 44. Beginning with the largest one that fits does not find it: 31 leaves 13, then 9 leaves 4, and nothing is that small.' },
    { in: { invoices: [4, 10, 6, 12], paid: 15 }, out: false, why: 'All four amounts are even, so an odd payment cannot be made of them.' },
    { in: { invoices: [5, 8, 20], paid: 10 }, out: false, why: 'Two times 5 would be 10, but there is only one invoice for 5.' },
    { in: { invoices: [9, 14, 3, 6], paid: 23 }, out: true, why: '9 + 14 = 23. The other two invoices are not needed.' },
  ],
  cases: [
    { name: 'One invoice, paid exactly', in: { invoices: [250], paid: 250 } },
    { name: 'One invoice, one cent short', in: { invoices: [250], paid: 249 } },
    { name: 'All invoices at once', in: { invoices: [3, 5, 8], paid: 16 } },
    { name: 'More than all invoices together', in: { invoices: [3, 5, 8], paid: 17 } },
    { name: 'Equal amounts', in: { invoices: [6, 6, 6, 6], paid: 18 } },
    { name: 'Equal amounts that miss it', in: { invoices: [6, 6, 6], paid: 15 } },
    { name: 'Only the right half is needed', in: { invoices: [1, 1, 40, 50], paid: 90 } },
    { name: 'Only the first invoice', in: { invoices: [17, 30, 45, 60], paid: 17 } },
    { name: 'Every one twice as large', in: { invoices: [1, 2, 4, 8, 16, 32], paid: 45 } },
    { name: 'Huge amounts, exact to the cent', in: { invoices: [100000000000000, 99999999999999, 1, 50000000000000], paid: 200000000000000 } },
    { name: 'The smallest invoice', in: { invoices: [1, 5], paid: 1 } },
    { name: 'All forty, as large as they can be', in: { invoices: Array(40).fill(100000000000000), paid: 4000000000000000 } },
  ],
  large: [20, 40],
  random(r, size) {
    const n = size ?? r.int(1, 6), top = size === undefined ? r.pick([9, 30, 200]) : 100000000000000
    const invoices = r.ints(n, 1, top), some = invoices.filter(() => r.chance(0.5)), sum = some.reduce((s, x) => s + x, 0)
    return { invoices, paid: Math.max(1, sum + (size === undefined && r.chance(0.5) ? r.pick([-1, 1, 2]) : 0)) }
  },
  worst: (n) => ({ invoices: range(0, n).map((i) => 2 * (20000000000000 + i * 611953000007)), paid: 2 * Math.floor(n / 2) * 25000000000000 + 1 }),
  approaches: [{ code: { js: `
function canBeSum(invoices, paid) {
  const half = invoices.length >> 1;             //@ cut
  const left = sumsOf(invoices.slice(0, half)), right = sumsOf(invoices.slice(half));
  let i = 0, j = right.length - 1;
  while (i < left.length && j >= 0) {
    const sum = left[i] + right[j];              //@ add
    if (sum === paid) return true;               //@ found
    if (sum < paid) i++;                         //@ more
    else j--;                                    //@ less
  }
  return false;                                  //@ end
}

function sumsOf(invoices) {
  let sums = [0];
  for (const x of invoices) {
    const next = [];
    let a = 0, b = 0;
    while (b < sums.length) {
      if (a < sums.length && sums[a] <= sums[b] + x) next.push(sums[a++]);   //@ merge
      else next.push(sums[b++] + x);             //@ merge
    }
    sums = next;
  }
  return sums;
}
` } }],
}
