// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 9000000000000000
const FITS = [2, 3, 4, 5, 6, 7, 8, 9]
const power = (base, n) => { let p = 1; while (p * base <= n) p *= base; return p }
export default {
  level: 'medium',
  sections: ['greedy'],
  call: {
    name: 'houseNumber',
    takes: { product: { type: 'long', label: 'Product of the digits', min: 0, max: MOST, most: 10000 } },
    gives: 'string',
  },
  examples: [
    { in: { product: 168 }, out: '378', why: '3 · 7 · 8 = 168. 873 and 2347 fit as well, but they are larger, and no smaller number does it.' },
    { in: { product: 286 }, out: '', why: '286 is 2 · 11 · 13. No digit has an 11 or a 13 inside, so no number fits.' },
    { in: { product: 1260 }, out: '4579', why: '4 · 5 · 7 · 9 = 1260. Three digits cannot be enough, because 9 · 9 · 9 is only 729.' },
  ],
  hidden: [
    { name: 'The product is one', in: { product: 1 }, breaks: 'Starting with no digit at all. 1 has nothing to split, but the house still needs the number 1.', catches: ['Forgets 0 and 1'] },
    { name: 'One digit is enough', in: { product: 8 }, breaks: 'Splitting as far as it goes. 222 fits as well, but 8 is a number already.', catches: ['Splits into primes'] },
    { name: 'A two is left beside a three', in: { product: 108 }, breaks: 'Forgetting the 6. 349 fits, but 269 is smaller.', catches: ['Never thinks of the 6'] },
    { name: 'Four different digits', in: { product: 420 }, breaks: 'The same with other digits around it: 2567 is smaller than 3457.', catches: ['Never thinks of the 6'] },
    { name: 'Four times the same digit', in: { product: 2401 }, breaks: 'Taking every digit only once. 7 goes into 2401 four times.', catches: ['Takes each digit once'] },
    { name: 'The product is zero', in: { product: 0 }, breaks: 'Splitting 0, which never comes to an end, or returning 0. One digit has to be 0, and 10 is the first such house number.', catches: ['Forgets 0 and 1'] },
    { name: 'The square of eleven', in: { product: 847 }, breaks: 'Looking for 11 and 13 only up to the first hit. After the 7 there is 121 left, and nothing fits.', catches: ['Ignores what is left over'] },
    { name: 'Twos and fives', in: { product: 10000 }, breaks: 'Taking 5 · 2 as a digit, or sorting the digits in falling order.', catches: ['Writes the digits as they are found', 'Takes each digit once'] },
    { name: 'As many fives as possible', size: MOST, make: (r, n) => ({ product: power(5, n) }), want: () => '5'.repeat(22), breaks: 'Counting up, or keeping the answer in a number. 22 fives do not fit into 64 bits.', catches: ['count-up', 'Keeps the answer as a number'] },
    { name: 'As many sevens as possible', size: MOST, make: (r, n) => ({ product: power(7, n) }), want: () => '7'.repeat(18), breaks: 'A usual number in JavaScript. It rounds after about 16 digits, and the last sevens get lost.', catches: ['count-up', 'Keeps the answer as a number'] },
    { name: 'Only twos', size: MOST, make: (r, n) => ({ product: power(2, n) }), want: () => `2${'8'.repeat(17)}`, breaks: 'Leaving fours or twos that could become an eight. 52 twos are 17 eights and one 2.', catches: ['Splits into primes', 'count-up'] },
    { name: 'The largest product', size: MOST, make: (r, n) => ({ product: n < 9 ? n : 9 * power(10, Math.floor(n / 9)) }), want: () => '555555555555555888889', breaks: 'Every way whose work grows with the answer. This one has 21 digits.', catches: ['count-up', 'Keeps the answer as a number'] },
    { name: 'A product with very many divisors', size: MOST, make: 'worst', breaks: 'Trying all ways to split the product without remembering anything. There are billions of orders.', catches: ['count-up'] },
    { name: 'Large products, by chance', size: MOST, make: 'random', breaks: 'Calculating in 32 bits. Then another product is split, and it may even fit.', catches: ['count-up', 'Takes each digit once'] },
    { name: 'Large, with an eleven inside', size: MOST, make: (r, n) => ({ product: n < 11 ? n : 11 * power(3, Math.floor(n / 11)) }), want: () => '', breaks: 'Returning the digits that were found. 30 threes make 15 nines, but the 11 is left over.', catches: ['Ignores what is left over'] },
  ],
  random: (r, size) => {
    if (!size && r.chance(0.35)) return { product: r.pick([0, 1, r.int(2, 60), r.int(2, 10000)]) }
    const top = size ?? 10000, stop = size ? 9 : r.int(9, 2000)
    let product = r.int(1, 9)
    while (product * 9 <= top && product * stop <= top) product *= r.pick(FITS)
    return { product }
  },
  worst: (n) => { let p = 1; for (const q of [2, 3, 5, 7, 2, 3, 2, 5, 7, 2, 3, 2, 3, 5, 7, 2, 2, 3, 2, 5, 3, 2, 7, 2, 3, 2, 5, 3, 2, 7, 3, 2]) { if (p * q > n) break; p *= q } return { product: p } },
  approaches: [{ code: { js: `
function houseNumber(product) {
  if (product < 2) return product ? '1' : '10';   //@ small
  let left = product;                    //@ begin
  const digits = [];
  for (let digit = 9; digit > 1; digit--) {
    while (left % digit === 0) {         //@ try
      digits.push(digit);                //@ take
      left /= digit;                     //@ take
    }
  }
  if (left > 1) return '';               //@ none
  return digits.reverse().join('');      //@ end
}
` } }],
}
