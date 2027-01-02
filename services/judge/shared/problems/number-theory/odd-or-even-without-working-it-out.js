// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const words = (formula) => formula.match(/\d+|[+*-]/g)
const partsOf = (formula) => {
  const parts = [[]]
  for (const [i, w] of words(formula).entries()) (w === '+' || w === '-' ? parts.push([]) : parts.at(-1).push(i))
  return parts
}
const odd = (word) => '13579'.includes(word.at(-1))
const name = (is) => (is ? 'odd' : 'even')
const long = (size, number, sign) => {
  const room = (left) => (left > 18 && left - 18 === 1 ? 17 : Math.min(18, left)), out = [number(room(size))]
  for (let left = size - out[0].length, i = 1; left >= 2; i++) { const next = sign(i) + number(room(left - 1)); out.push(next); left -= next.length }
  return out.join('')
}
const isOdd = (formula) => { const cells = words(formula); return partsOf(formula).filter((part) => part.every((i) => cells[i] === '*' || odd(cells[i]))).length % 2 === 1 }
const sign = (r) => () => r.pick(['+', '-', '*'])
const madeTo = (want, formula) => `${formula}+${isOdd(formula) === want ? 0 : 1}`
const digits = (r, n, last = '0123456789') => (n > 1 ? String(r.int(1, 9)) + range(2, n).map(() => r.int(0, 9)).join('') : '') + r.pick([...last])
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'isOdd',
    takes: { formula: { type: 'string', label: 'Calculation', letters: '0-9+*-', lettersSay: 'only digits and the signs + - *', least: 1, upTo: 200000, most: 14 } },
    gives: 'bool',
    valid: ({ formula }) => (/^(0|[1-9]\d{0,17})([+*-](0|[1-9]\d{0,17}))*$/.test(formula) ? undefined : 'Write numbers of up to 18 digits without a 0 in front, and one sign between each two.'),
  },
  examples: [
    { in: { formula: '5+3*4-8*7' }, out: true, why: 'Times goes first: 5 + 12 - 56 is -39, and that is odd.' },
    { in: { formula: '9*3+7-6' }, out: false, why: 'With the product first this is 27 + 7 - 6. That makes 28, an even number.' },
    { in: { formula: '11*5*13' }, out: true, why: 'The result is 715. All three numbers are odd.' },
  ],
  hidden: [
    { name: 'A single odd number', in: { formula: '7' }, breaks: 'Waiting for a sign before the number is counted. There is none here.' },
    { name: 'Nothing', in: { formula: '0' }, breaks: 'Taking 0 for odd, or for a missing number. It is even.' },
    { name: 'Odd and below 0', in: { formula: '4-3*3' }, breaks: 'Asking whether the rest by 2 is 1. For -5 it is -1 in most languages.', catches: ['Asks for a rest of 1'] },
    { name: 'Another one below 0', in: { formula: '2-20-1*3' }, breaks: 'The same trap: -21 is odd, but its rest by 2 is not 1.', catches: ['Asks for a rest of 1'] },
    { name: 'Times after plus', in: { formula: '1+1*2' }, breaks: 'Going from left to right. That gives 4, but the result is 3.', catches: ['Goes from left to right', 'Looks at the last number only'] },
    { name: 'A sum in front of a long product', in: { formula: '3+6*5*2-1' }, breaks: 'Multiplying the sum 3 + 6 by 5 and by 2. Only the 6 belongs to the product.', catches: ['Goes from left to right'] },
    { name: 'One even number in a product', in: { formula: '7*9*10*3' }, breaks: 'Counting the odd numbers. There are three, but the 10 makes the whole product even.', catches: ['Counts the odd numbers', 'One odd factor is enough'] },
    { name: 'Large odd numbers only', size: 200000, make: (r, n) => ({ formula: long(n, (d) => digits(r, d, '13579'), () => '*') }), want: () => true, breaks: 'Working it out in plain numbers. The product has more than 180,000 digits.', catches: ['Works in plain numbers'] },
    { name: 'One 0 at the end', size: 200000, make: (r, n) => ({ formula: `${long(n - 2, (d) => digits(r, d, '13579'), () => '*')}*0` }), want: () => false, breaks: 'Stopping before the last number. It makes everything even.', catches: ['One odd factor is enough'] },
    { name: 'A hundred thousand ones', size: 200000, make: (r, n) => ({ formula: long(n, () => '1', (i) => (i % 2 ? '-' : '+')) }), want: ({ formula }) => Math.ceil(formula.length / 2) % 2 === 1, breaks: 'A new text or list for each sign, copied again and again.' },
    { name: 'Long even numbers and a 1', size: 200000, make: (r, n) => ({ formula: `1+${long(n - 2, (d) => digits(r, d, '2468'), () => r.pick(['+', '-']))}` }), want: () => true, breaks: 'Adding in plain numbers. The sum has more than 16 digits, and the small 1 is lost.', catches: ['Works in plain numbers'] },
    { name: 'All signs, and the result is odd', size: 200000, make: (r, n) => ({ formula: madeTo(true, long(n - 2, (d) => digits(r, d, '1357902'), sign(r))) }), want: () => true, breaks: 'Results that are too large. After rounding nearly everything looks even.', catches: ['Works in plain numbers'] },
    { name: 'All signs, and the result is even', size: 200000, make: (r, n) => ({ formula: madeTo(false, long(n - 2, (d) => digits(r, d, '1357902'), sign(r))) }), want: () => false, breaks: 'Any mistake with the order of the signs, in thousands of products of different length.' },
    { name: 'Single digits by chance', size: 200000, make: (r, n) => ({ formula: long(n, () => `${r.int(0, 9)}`, sign(r)) }), breaks: 'The same with a hundred thousand numbers, many of them 0.' },
    { name: 'Everything by chance', size: 200000, make: 'random', breaks: 'Any mistake with the order of the signs, once more with other numbers.' },
  ],
  random: (r, size) => {
    if (size) return { formula: long(size, (d) => digits(r, d, '1357902'), sign(r)) }
    return { formula: range(0, r.int(1, 5)).map((i) => (i ? sign(r)() : '') + r.int(0, 12)).join('') }
  },
  worst: (n) => ({ formula: '1+'.repeat(Math.ceil(n / 2)).slice(0, -1) }),
  approaches: [{ code: { js: `
function isOdd(formula) {
  let result = false, product = true;        //@ begin
  for (let i = 1; i <= formula.length; i++) {
    const sign = i < formula.length ? formula[i] : "+";
    if (sign >= "0" && sign <= "9") continue;
    if (Number(formula[i - 1]) % 2 === 0) product = false;   //@ number
    if (sign !== "*") {
      result = result !== product;           //@ add
      product = true;                        //@ add
    }
  }
  return result;                             //@ end
}
` } }],
}
