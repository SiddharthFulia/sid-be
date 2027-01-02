// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const pairs = (list) => range(0, Math.floor(list.length / 2)).map((i) => [list[2 * i], list[2 * i + 1]])
const falls = (terms) => terms.every(([f, e], i) => f !== 0 && e >= 0 && (!i || terms[i - 1][1] > e))
function rolled(r, n, top, factor) {
  const pool = [], a = [], b = []
  for (let e = r.int(0, Math.max(1, Math.floor(top / (2 * n + 1)))); pool.length < Math.ceil(1.3 * n); e += r.int(1, Math.max(1, Math.floor(top / (2 * n + 1))))) pool.push(e)
  for (const e of pool.reverse()) {
    const f = factor()
    if (a.length < 2 * n && r.chance(0.7)) a.push(f, e)
    if (b.length < 2 * n && r.chance(0.7)) b.push(r.chance(0.3) && a[a.length - 1] === e ? -f : factor(), e)
  }
  return { a, b }
}
export default {
  level: 'easy',
  sections: ['numbers'],
  call: {
    name: 'addPolynomials',
    takes: {
      a: { type: 'list', label: 'First polynomial', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 8 },
      b: { type: 'list', label: 'Second polynomial', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'list',
    valid({ a, b }) {
      for (const [name, list] of [['first', a], ['second', b]]) {
        if (list.length % 2) return `Each term needs two numbers, but the ${name} list has ${list.length}.`
        if (!falls(pairs(list))) return `In the ${name} list a factor is 0, or the exponents do not fall, or one is negative.`
      }
    },
  },
  examples: [
    { in: { a: [4, 7, -2, 3, 5, 0], b: [6, 4, 2, 3] }, out: [4, 7, 6, 4, 5, 0], why: '4x^7 - 2x^3 + 5 and 6x^4 + 2x^3. The two terms with x^3 add up to 0 and vanish. The sum is 4x^7 + 6x^4 + 5.' },
    { in: { a: [3, 8, -1, 2], b: [-3, 8, 1, 2] }, out: [], why: 'Both terms vanish, so the sum has no term at all.' },
    { in: { a: [], b: [-7, 60, 9, 12] }, out: [-7, 60, 9, 12], why: 'The first polynomial is empty, so the sum is the second one.' },
  ],
  hidden: [
    { name: 'Nothing and nothing', in: { a: [], b: [] }, breaks: 'Reading the exponent of a term that does not exist. The sum of two empty lists is empty.' },
    { name: 'A zero in the middle', in: { a: [5, 9, 8, 6, 2, 1], b: [1, 9, -8, 6, 3, 1] }, breaks: 'Keeping 0x^6 in the sum. It is not a term, and the terms around it have to be tied together.', catches: ['Keeps terms with the factor 0'] },
    { name: 'One ends long before the other', in: { a: [2, 30], b: [7, 21, 4, 15, -6, 8, 1, 0] }, breaks: 'Stopping when one of the lists is used up. Four more terms wait in the second one.', catches: ['Stops when one list is used up'] },
    { name: 'A sum below zero', in: { a: [-5, 4, 3, 2], b: [2, 4, -9, 2] }, breaks: 'Keeping only terms with a factor above 0. Here the sum is -3x^4 - 6x^2.', catches: ['Keeps only factors above 0'] },
    { name: 'Equal, and then one goes on', in: { a: [1, 5, 1, 4], b: [1, 5, 1, 3] }, breaks: 'Going on in one list only after two terms were added. Then the other x^5 is taken once more.', catches: ['Goes on in only one list after adding'] },
    { name: 'The ends of the range', in: { a: [1000000000, 1000000000, -1000000000, 7, 1, 0], b: [1000000000, 1000000000, -1000000000, 7, -1, 0] }, breaks: 'An array with a place for each exponent, or a 0 as exponent that is taken for the end of the list.' },
    { name: 'A thousand terms by chance', size: 1000, make: 'random', breaks: 'Any slip in two long lists in which about a third of the exponents are equal.', catches: ['Keeps terms with the factor 0', 'Hangs equal exponents side by side'] },
    { name: 'Largest size, one behind the other', size: 50000, make: 'worst', want: ({ a, b }) => [...a, ...b], breaks: 'Walking from the front for each term. All terms of the second list belong behind the whole first one.', catches: ['put-each-term-in-from-the-front', 'Stops when one list is used up'] },
    { name: 'Largest size, exact opposites', size: 50000, make(r, n) {
      const a = range(0, n).flatMap((i) => [r.int(1, 1000000000) * r.pick([1, -1]), 3 * (n - i) - r.int(0, 2)])
      return { a, b: a.map((x, i) => (i % 2 ? x : -x)) }
    }, want: () => [], breaks: 'Nodes with the factor 0 that stay in the list. Every single term vanishes here.', catches: ['Keeps terms with the factor 0', 'Hangs equal exponents side by side'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Walking from the front for each term, in lists whose exponents lie far apart and mix with each other.', catches: ['put-each-term-in-from-the-front', 'Takes the smaller exponent first'] },
  ],
  random: (r, n = r.int(1, 4)) => (n > 4 ? rolled(r, n, 1000000000, () => r.int(1, 1000000000) * r.pick([1, -1])) : rolled(r, n, 9, () => r.int(1, 4) * r.pick([1, -1]))),
  worst: (n) => ({ a: range(0, n).flatMap((i) => [1 + (i % 9), 2 * n - i]), b: range(0, n).flatMap((i) => [1 + (i % 7), n - i]) }),
  approaches: [{ code: { js: `
function addPolynomials(a, b) {
  const start = new ListNode(0);               //@ begin
  let last = start;                            //@ begin
  while (a || b) {
    let factor, power;
    if (!b || (a && a.next.value > b.next.value)) {
      [factor, power] = [a.value, a.next.value];   //@ left
      a = a.next.next;                         //@ left
    } else if (!a || b.next.value > a.next.value) {
      [factor, power] = [b.value, b.next.value];   //@ right
      b = b.next.next;                         //@ right
    } else {
      [factor, power] = [a.value + b.value, a.next.value];   //@ both
      a = a.next.next;                         //@ both
      b = b.next.next;                         //@ both
    }
    if (factor !== 0) {
      last.next = new ListNode(factor, new ListNode(power));   //@ put
      last = last.next.next;                   //@ put
    }
  }
  return start.next;                           //@ end
}
` } }],
}
