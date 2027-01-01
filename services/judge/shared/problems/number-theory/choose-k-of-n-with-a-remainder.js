// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const isPrime = (n) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true }
const most = (list) => list.reduce((a, b) => (b > a ? b : a), 0)
export default {
  level: 'medium',
  call: {
    name: 'waysToChoose',
    takes: {
      questions: { type: 'int[][]', label: 'Questions, singers and places', min: 0, max: 100000, least: 1, upTo: 30000, most: 4 },
      p: { type: 'int', label: 'Prime number p', min: 2, max: 89999999, most: 17 },
    },
    gives: 'int[]',
    valid({ questions, p }) {
      if (questions.some((q) => q.length !== 2)) return 'Each question needs exactly two numbers: the singers n and the places k.'
      if (!isPrime(p)) return `${p} is not a prime number.`
      const top = most(questions.map((q) => q[0]))
      if (top >= p) return `p has to be larger than every n, and there is a question with ${top} singers.`
    },
  },
  examples: [
    { in: { questions: [[6, 3], [5, 1], [4, 6], [7, 4]], p: 11 }, out: [9, 5, 0, 2], why: 'There are 20 ways to choose 3 of 6, and 20 leaves 9. One of 5 can be chosen in 5 ways. 6 of 4 is not possible. 4 of 7 gives 35, which leaves 2.' },
    { in: { questions: [[10, 5]], p: 13 }, out: [5], why: 'There are 252 ways, and 252 is 19 times 13 and 5 more.' },
    { in: { questions: [[3, 0], [3, 3], [0, 0]], p: 5 }, out: [1, 1, 1], why: 'To send nobody or to send all is one way each, also when there is nobody at all.' },
  ],
  cases: [
    { name: 'Nobody there, one to go', in: { questions: [[0, 0], [0, 1]], p: 2 } },
    { name: 'The smallest prime', in: { questions: [[1, 0], [1, 1], [1, 2]], p: 2 } },
    { name: 'One less than p', in: { questions: [[12, 6], [12, 1], [12, 11]], p: 13 } },
    { name: 'The same question twice', in: { questions: [[8, 3], [2, 1], [8, 3], [8, 5]], p: 11 } },
    { name: 'An answer of 18 digits', in: { questions: [[60, 30], [59, 28]], p: 97 } },
    { name: 'An answer of 30 digits', in: { questions: [[100, 50], [99, 49], [100, 3]], p: 1009 } },
    { name: 'A large prime', in: { questions: [[90, 40], [75, 37], [33, 16]], p: 89999999 } },
    { name: 'All of one row', in: { questions: range(0, 18).map((k) => [16, k]), p: 17 } },
  ],
  large: [1000, 100000],
  random(r, n) {
    if (!n) { const p = r.pick([5, 7, 11, 13, 17]); return { questions: r.list(r.int(1, 4), () => [r.int(0, p - 1), r.int(0, p - 1)]), p } }
    const questions = r.list(Math.min(n, 30000), () => { const a = r.int(0, n); return [a, r.chance(0.05) ? r.int(0, n) : r.int(0, a)] })
    return { questions, p: r.pick([89999999, 1000003, 7654337].filter(isPrime)) }
  },
  worst: (n) => ({ questions: range(0, Math.min(n, 30000)).map((i) => [n - (i % 7), Math.floor(n / 2) - (i % 11)]).map(([a, k]) => [Math.max(a, 0), Math.max(k, 0)]), p: 89999999 }),
  approaches: [{ code: { js: `
function power(base, exponent, p) {
  let result = 1;
  while (exponent > 0) {
    if (exponent % 2 === 1) result = result * base % p;
    base = base * base % p;
    exponent = Math.floor(exponent / 2);
  }
  return result;
}

function waysToChoose(questions, p) {
  let last = 0;
  for (const [n] of questions) last = Math.max(last, n);
  const product = new Array(last + 1).fill(1);
  for (let i = 1; i <= last; i++) {
    product[i] = product[i - 1] * i % p;             //@ product
  }
  const undo = new Array(last + 1).fill(1);
  undo[last] = power(product[last], p - 2, p);       //@ power
  for (let i = last; i > 0; i--) {
    undo[i - 1] = undo[i] * i % p;                   //@ back
  }
  return questions.map(([n, k]) => {
    if (k > n) return 0;               //@ none
    return product[n] * undo[k] % p * undo[n - k] % p;   //@ answer end
  });
}
` } }],
}
