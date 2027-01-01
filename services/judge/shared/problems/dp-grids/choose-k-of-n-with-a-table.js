// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'countPizzas',
    takes: {
      n: { type: 'int', label: 'Toppings there are', min: 0, max: 1000, most: 6 },
      k: { type: 'int', label: 'Toppings on the pizza', min: 0, max: 1000, most: 6 },
      m: { type: 'int', label: 'Divide by', min: 2, max: 1000000000, most: 99 },
    },
    gives: 'int',
  },
  examples: [
    { in: { n: 5, k: 3, m: 7 }, out: 3, why: 'There are 10 pizzas with three of five toppings, and 10 leaves 3 when it is divided by 7.' },
    { in: { n: 4, k: 2, m: 50 }, out: 6, why: 'AB, AC, AD, BC, BD and CD. The number is smaller than 50, so it stays as it is.' },
    { in: { n: 2, k: 3, m: 10 }, out: 0, why: 'Three different toppings are wanted, but there are only two.' },
    { in: { n: 3, k: 0, m: 10 }, out: 1, why: 'The pizza with nothing on it.' },
  ],
  hidden: [
    { name: 'No toppings, none wanted', in: { n: 0, k: 0, m: 2 }, breaks: 'Returning 0 for an empty list. The plain pizza is there all the same.' },
    { name: 'None wanted', in: { n: 6, k: 0, m: 5 }, breaks: 'A loop that only counts pizzas with something on them. There is one with nothing.' },
    { name: 'All of them', in: { n: 6, k: 6, m: 9 }, breaks: 'Counting orders. All toppings together can be put on in 720 orders, but it is one pizza.', catches: ['Counts every order'] },
    { name: 'One more than there are', in: { n: 4, k: 5, m: 10 }, breaks: 'Stopping as soon as all toppings are used. One is still missing then, so this is no pizza.', catches: ['Is content when the toppings run out'] },
    { name: 'One topping, two places', in: { n: 1, k: 2, m: 10 }, breaks: 'Filling the single row from the left. The one topping is found again in its own row and put on twice.', catches: ['Puts the same topping on twice'] },
    { name: 'The remainder is 0', in: { n: 6, k: 3, m: 4 }, breaks: 'Dividing after taking a remainder. 20 pizzas leave 0, but a product cut down on the way no longer fits the division.', catches: ['Divides the remainders'] },
    { name: 'Eighteen digits', size: 61, make: () => ({ n: 61, k: 30, m: 1000003 }), want: () => 195083, breaks: 'Taking the remainder at the end. The full number has 18 digits, and a number with a decimal point keeps only 16 of them.', catches: ['Takes the remainder only at the end', 'take-it-or-not'] },
    { name: 'Thirty digits', size: 100, make: () => ({ n: 100, k: 50, m: 999999937 }), want: () => 128406265, breaks: 'Keeping the full number in 64 bits. It has 30 digits, so take the remainder after every sum.', catches: ['Takes the remainder only at the end', 'take-it-or-not'] },
    { name: 'Largest size, half of them', size: 1000, make: (r, n) => ({ n, k: n >> 1, m: 1000000000 }), want: () => 821216320, breaks: 'Trying every pizza. Their number has 300 digits, and the same questions come back again and again.', catches: ['take-it-or-not', 'Takes the remainder only at the end'] },
    { name: 'Largest size, all but two', size: 1000, make: (r, n) => ({ n, k: n - 2, m: 999999999 }), want: () => 499500, breaks: 'Dividing remainders by numbers up to 998. To choose 998 to go on is to choose 2 to stay off: 499,500 pizzas.', catches: ['take-it-or-not', 'Puts the same topping on twice'] },
    { name: 'Largest size, every topping', size: 1000, make: (r, n) => ({ n, k: n, m: 2 }), want: () => 1, breaks: 'A table with one column too few. The answer stands in the very last column.', catches: ['take-it-or-not: python'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Every way that works with the full number. It has hundreds of digits here.', catches: ['take-it-or-not', 'Takes the remainder only at the end'] },
  ],
  random: (r, n) => (n ? { n, k: r.int(Math.floor(n / 4), Math.floor((3 * n) / 4)), m: r.int(900000000, 1000000000) } : { n: r.int(0, 6), k: r.int(0, 6), m: r.int(2, 30) }),
  approaches: [{ code: { js: `
function countPizzas(n, k, m) {
  const ways = new Array(k + 1).fill(0);
  ways[0] = 1;                                             //@ begin
  for (let i = 1; i <= n; i++) {                           //@ topping
    for (let j = Math.min(i, k); j > 0; j--) {
      ways[j] = (ways[j] + ways[j - 1]) % m;               //@ add
    }
  }
  return ways[k];                                          //@ end
}
` } }],
}
