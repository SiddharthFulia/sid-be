// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const sumOf = (xs) => xs.reduce((s, x) => s + x, 0)
export default {
  level: 'easy',
  call: {
    name: 'payableAmounts',
    takes: { coins: { type: 'int[]', label: 'Values of the coins', min: 1, max: 1000, least: 1, upTo: 100, most: 5 } },
    gives: 'int[]',
    valid: ({ coins }) => (sumOf(coins) <= 10000 ? undefined : 'All coins together may be worth at most 10,000.'),
  },
  examples: [
    { in: { coins: [3, 2, 3] }, out: [2, 3, 5, 6, 8], why: 'The two coins of 3 make 6, and with the 2 they make 8. There are two ways to pay 5, but 5 stands there once. 4 would need the 2 twice.' },
    { in: { coins: [1, 7, 2] }, out: [1, 2, 3, 7, 8, 9, 10], why: 'Here each of the seven selections has its own amount. 4, 5 and 6 are out of reach.' },
    { in: { coins: [5, 5] }, out: [5, 10], why: 'It does not matter which of the two coins you take for 5. Both together make 10.' },
  ],
  hidden: [
    { name: 'One small coin', in: { coins: [1] }, breaks: 'Listing 0 as well. Paying nothing is what the empty selection does, but at least one coin has to go in.' },
    { name: 'Two different coins', in: { coins: [2, 3] }, breaks: 'Going through the row from the small end. The coin of 2 then finds itself at 2 and pays 4 alone.', catches: ['Uses a coin more than once', 'Begins with the first coin instead of 0'] },
    { name: 'Three equal coins', in: { coins: [4, 4, 4] }, breaks: 'Throwing out equal coins at the start. They are three coins, and with all of them 12 can be paid.', catches: ['Equal coins count only once', 'Lists equal amounts again and again'] },
    { name: 'The first and the last one', in: { coins: [2, 9, 5] }, breaks: 'Adding up only coins that lie next to each other. 2 and 5 make 7, and the 9 between them stays in the pocket.', catches: ['Only coins that lie side by side'] },
    { name: 'One digit and two digits', in: { coins: [9, 8] }, breaks: 'Sorting the amounts as texts. Then 17 stands before 8 and 9, because its first digit is smaller.', catches: ['Sorts the amounts as texts'] },
    { name: 'Two ways to one amount', in: { coins: [1, 3, 2] }, breaks: 'Writing down every selection. 3 can be paid with one coin and with two, and so it would stand in the list twice.', catches: ['Lists equal amounts again and again'] },
    { name: 'The most valuable coins', size: 10, make: (r, n) => ({ coins: Array(Math.min(n, 10)).fill(1000) }), want: ({ coins }) => coins.map((_, i) => 1000 * (i + 1)), breaks: 'A row that ends at the largest coin. It has to reach up to the sum of all coins, and that is 10,000 here.', catches: ['Equal coins count only once'] },
    { name: 'Most coins, all alike', size: 100, make: (r, n) => ({ coins: Array(n).fill(100) }), want: ({ coins }) => coins.map((_, i) => 100 * (i + 1)), breaks: 'Trying every selection. 2¹⁰⁰ of them lead to only 100 amounts.', catches: ['every-selection', 'Equal coins count only once'] },
    { name: 'Most coins, every amount', size: 100, make: (r, n) => ({ coins: r.shuffle(upTo(n).map((i) => i + 1)) }), want: ({ coins }) => upTo(sumOf(coins)).map((i) => i + 1), breaks: 'Sorting as texts or going through the row from the front. Here every amount up to the total can be paid, and the list is long.', catches: ['every-selection', 'Sorts the amounts as texts'] },
    { name: 'Most coins, all small or all large', size: 100, make: (r, n) => ({ coins: r.list(n, (i) => (i % 2 ? 1 : 199)) }), breaks: 'Using a coin more than once. With 50 coins of 1 no amount from 51 to 198 can be paid, but one coin of 1 that is used again and again reaches all of them.', catches: ['every-selection', 'Uses a coin more than once'] },
    { name: 'Most coins, by chance', size: 100, make: 'random', breaks: 'Listing each amount as often as there are selections for it. Here almost every amount has a huge number of them.', catches: ['every-selection', 'Lists equal amounts again and again', 'Begins with the first coin instead of 0'] },
  ],
  random: (r, n) => ({ coins: n ? r.ints(n, 1, 100) : r.ints(r.int(1, 5), 1, r.pick([4, 9, 15])) }),
  approaches: [{ code: { js: `
function payableAmounts(coins) {
  const total = coins.reduce((sum, coin) => sum + coin, 0);
  const can = new Array(total + 1).fill(false);
  can[0] = true;                                           //@ begin
  for (const coin of coins) {                              //@ coin
    for (let a = total; a >= coin; a--) {
      if (can[a - coin]) can[a] = true;                    //@ look
    }
  }
  const amounts = [];
  for (let a = 1; a <= total; a++) if (can[a]) amounts.push(a);   //@ end
  return amounts;                                          //@ end
}
` } }],
}
