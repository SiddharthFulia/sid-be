// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'exactPayments',
    takes: {
      vouchers: { type: 'int[]', label: 'Vouchers', min: 1, max: 50, least: 1, upTo: 16, most: 6 },
      price: { type: 'int', label: 'Price', min: 1, max: 400 },
    },
    gives: 'int[][]',
  },
  examples: [
    { in: { vouchers: [8, 4, 9, 6, 4], price: 14 }, out: [[4, 4, 6], [6, 8]], why: '4 + 4 + 6 and 6 + 8 make 14. Beginning with the 9 leads nowhere: with a 4 it is 13, and there is no voucher of 1.' },
    { in: { vouchers: [3, 5, 3], price: 8 }, out: [[3, 5]], why: 'Either of the two 3s goes with the 5. That is one way, not two.' },
    { in: { vouchers: [7, 2, 10, 5], price: 24 }, out: [[2, 5, 7, 10]], why: 'All four together are worth exactly 24.' },
    { in: { vouchers: [6, 11, 6], price: 18 }, out: [], why: '6 + 6 is 12 and 6 + 11 is 17. A third 6 would do, but there are only two.' },
  ],
  hidden: [
    { name: 'One voucher, exactly the price', in: { vouchers: [9], price: 9 }, breaks: 'Code that stops although the rest is just enough.', catches: ['Stops although the rest is just enough'] },
    { name: 'One voucher, too small', in: { vouchers: [9], price: 10 }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Every voucher is too large', in: { vouchers: [20, 15, 30], price: 12 }, breaks: 'Code that takes a voucher before it looks whether it still fits.' },
    { name: 'All together are needed', in: { vouchers: [6, 1, 2], price: 9 }, breaks: 'Code that hands the same voucher over several times.', catches: ['Hands the same voucher over several times', 'Stops although the rest is just enough'] },
    { name: 'All together are not enough', in: { vouchers: [5, 5, 4], price: 15 }, breaks: 'Code that hands the same voucher over several times.', catches: ['Hands the same voucher over several times'] },
    { name: 'Four alike, three needed', in: { vouchers: [7, 7, 7, 7], price: 21 }, breaks: 'Code that never puts two equal vouchers together.', catches: ['Lists a way again for each equal voucher', 'Never puts two equal vouchers together'] },
    { name: 'Two pairs', in: { vouchers: [1, 2, 1, 2], price: 3 }, breaks: 'Code that lists a way again for each equal voucher.', catches: ['Lists a way again for each equal voucher', 'Hands the same voucher over several times'] },
    { name: 'Values with one and two digits', in: { vouchers: [12, 3, 9, 10, 2], price: 12 }, breaks: 'Code that stops although the rest is just enough, or that hands the same voucher over several times.', catches: ['Hands the same voucher over several times', 'Stops although the rest is just enough'] },
    { name: 'Large values, high price', in: { vouchers: [50, 50, 50, 50, 50, 50, 50, 50, 50, 49], price: 400 }, breaks: 'Code that never puts two equal vouchers together, or that lists a way again for each equal voucher.', catches: ['Lists a way again for each equal voucher', 'Never puts two equal vouchers together'] },
    { name: 'The smallest price', in: { vouchers: [1, 1, 2], price: 1 }, breaks: 'Code that lists the same way twice, once for each of the two equal vouchers.', catches: ['Lists a way again for each equal voucher'] },
    { name: 'Random, size 16', size: 16, make: 'random', breaks: 'Code that never puts two equal vouchers together, or that lists a way again for each equal voucher.', catches: ['Lists a way again for each equal voucher', 'Hands the same voucher over several times', 'Never puts two equal vouchers together', 'Stops although the rest is just enough'] },
    { name: 'Hardest, size 16', size: 16, make: 'worst', breaks: 'Code that stops although the rest is just enough.', catches: ['Stops although the rest is just enough'] },
  ],
  same: 'any order inside too',
  random: (r, n = r.int(1, 6)) => {
    const vouchers = r.ints(n, 1, n > 8 ? 30 : r.pick([4, 9])), sum = vouchers.reduce((a, b) => a + b)
    return { vouchers, price: r.chance(0.2) ? sum : r.int(1, Math.max(1, sum - 1)) }
  },
  worst: (n) => ({ vouchers: Array.from({ length: n }, (_, i) => i + 1), price: Math.max(1, Math.floor((n * (n + 1)) / 4)) }),
  approaches: [{ code: { js: `
function exactPayments(vouchers, price) {
  const sorted = [...vouchers].sort((a, b) => a - b);    //@ sort
  const n = sorted.length, rest = Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    rest[i] = rest[i + 1] + sorted[i];                   //@ rest
  }
  const ways = [], hand = [];

  function choose(from, missing) {
    if (missing === 0) {
      ways.push([...hand]);                              //@ found
      return;
    }
    for (let i = from; i < n; i++) {
      if (sorted[i] > missing) break;                    //@ much
      if (rest[i] < missing) break;                      //@ little
      if (i > from && sorted[i] === sorted[i - 1]) continue;   //@ twin
      hand.push(sorted[i]);                              //@ take
      choose(i + 1, missing - sorted[i]);
      hand.pop();                                        //@ back
    }
  }

  choose(0, price);
  return ways;                                           //@ end
}
` } }],
}
