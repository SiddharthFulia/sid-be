// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 1e9, CARDS = 1000
const partsOf = (formula) => formula.match(/\d+|[^]/g) ?? []
function parse(formula) {
  const parts = partsOf(formula)
  let at = 0
  const leaf = () => {
    const part = parts[at++]
    if (part === '(') {
      const inside = sum()
      if (parts[at] === undefined) throw new Error('Formula: an opening bracket is never closed.')
      if (parts[at++] !== ')') throw new Error(`Formula: a sign is missing before ${parts[at - 1]}.`)
      return inside
    }
    if (part === undefined) throw new Error('Formula: it ends before the last part.')
    if (!/[a-z0-9]/.test(part)) throw new Error(`Formula: a letter or a number is missing before ${part}. A minus always stands between two parts here.`)
    if (part.length > 3) throw new Error(`Formula: ${part.slice(0, 8)} is too long, numbers have up to three digits.`)
    return part
  }
  const chain = (signs, next) => () => {
    let left = next()
    while (signs.includes(parts[at])) left = [parts[at++], left, next()]
    return left
  }
  const sum = chain(['+', '-'], chain(['*'], leaf)), tree = sum()
  if (at < parts.length) throw new Error(parts[at] === ')' ? 'Formula: a closing bracket has no partner.' : `Formula: a sign is missing before ${parts[at]}.`)
  return tree
}
function weigh(tree, value) {
  if (typeof tree === 'string') return new Map([/\d/.test(tree) ? ['', Number(tree)] : value.has(tree) ? ['', Math.abs(value.get(tree))] : [tree, 1]])
  const left = weigh(tree[1], value), right = weigh(tree[2], value), both = tree[0] === '*' ? new Map() : left
  const add = (key, x) => {
    both.set(key, (both.get(key) ?? 0) + x)
    if (both.size > CARDS) throw new Error('Formula: more than 1,000 different terms come up on the way.')
    if (both.get(key) > MOST) throw new Error('Formula: a factor on the way could get larger than 1,000,000,000.')
  }
  if (tree[0] !== '*') right.forEach((x, key) => add(key, x))
  else left.forEach((x, a) => right.forEach((y, b) => add([...a + b].sort().join(''), x * y)))
  return both
}
const valueOf = (known, values) => new Map([...known].map((x, i) => [x, values[i]]))
const choices = (tree) => (typeof tree === 'string' ? 1 : tree[0] === '*' ? choices(tree[1]) * choices(tree[2]) : choices(tree[1]) + choices(tree[2]))
const join = (sign, left, right) => {
  const both = sign === '*' ? new Map() : new Map(left), add = (key, x) => both.set(key, (both.get(key) ?? 0) + x)
  if (sign === '*') left.forEach((x, a) => right.forEach((y, b) => add([...a + b].sort().join(''), x * y)))
  else right.forEach((y, b) => add(b, sign === '-' ? -y : y))
  return both
}
const SOME = 'abhkmnpqwxyz'
function piece(r, n, few) {
  if (n < 3) return n > 1 ? String(r.int(10, 20)) : r.chance(0.75) ? r.pick([...SOME.slice(0, few)]) : String(r.int(0, 9))
  if (n > 4 && r.chance(0.45)) return `(${piece(r, n - 2, few)})`
  const a = r.int(1, n - 2)
  return piece(r, a, few) + r.pick('+--**') + piece(r, n - 1 - a, few)
}
function sound(r, n) {
  for (;;) {
    const few = r.int(2, n > 20 ? 8 : 3), formula = piece(r, n, few), known = r.shuffle([...SOME.slice(0, few)]).slice(0, r.int(0, 2)).join('')
    const values = [...known].map(() => (r.chance(0.3) ? 0 : r.int(-9, 9)))
    try { const tree = parse(formula); weigh(tree, valueOf(known, values)); if (choices(tree) <= 5000) return { formula, known, values } } catch { /* the next one */ }
  }
}
const brackets = (n, letters, most) => Array(Math.max(1, Math.min(most, (n + 1) / (letters.length * 2 + 2) | 0))).fill(`(${letters.join('+')})`).join('*')
export default {
  level: 'very hard',
  sections: ['hashing', 'strings'],
  call: {
    name: 'workOut',
    takes: {
      formula: { type: 'string', label: 'Formula', least: 1, upTo: 200, most: 20, letters: 'a-z0-9+*()\\-', lettersSay: 'only small letters, digits, the signs + - * and round brackets, without spaces' },
      known: { type: 'string', label: 'Known letters', least: 0, upTo: 26, most: 4, letters: 'a-z', lettersSay: 'only small letters' },
      values: { type: 'int[]', label: 'Their values', min: -100, max: 100, least: 0, upTo: 26, most: 4 },
    },
    gives: 'string[]',
    valid({ formula, known, values }) {
      if (new Set(known).size < known.length) return 'Known letters: each letter may come only once.'
      if (known.length !== values.length) return `There ${known.length === 1 ? 'is 1 known letter' : `are ${known.length} known letters`}, so there have to be as many values.`
      try { weigh(parse(formula), valueOf(known, values)) } catch (e) { return e.message }
    },
  },
  examples: [
    { in: { formula: '(w+h)*(h-d)-2*h*w', known: 'd', values: [3] }, out: ['hh', '-hw', '-3h', '-3w'], why: 'With d = 3 the brackets give wh − 3w + hh − 3h. Then 2hw is taken away. wh and hw are the same, so 1 − 2 = -1 of them is left.' },
    { in: { formula: '(m-n)*(m+n)-m*m+n*n', known: '', values: [] }, out: [], why: 'The brackets give mm + mn − nm − nn, and mn and nm cancel out. Then mm goes and nn comes back. Nothing is left, so the list is empty.' },
    { in: { formula: '5-(k-(2-k))*3+k', known: 'z', values: [8] }, out: ['-5k', '11'], why: 'k − (2 − k) is 2k − 2, and three times that is 6k − 6. Then 5 − 6k + 6 + k = -5k + 11. The z does not come up at all.' },
  ],
  hidden: [
    { name: 'A single letter', in: { formula: 'y', known: '', values: [] }, breaks: 'Expecting at least one sign. The whole formula is one letter, and it is its own answer.' },
    { name: 'Large numbers', in: { formula: '999*999*f*999', known: '', values: [] }, breaks: 'Reading digit by digit, or a number type that is too short. The factor is close to 1 billion, and no digit may get lost.' },
    { name: 'Every letter is known', in: { formula: 'z-a*m', known: 'abcdefghijklmnopqrstuvwxyz', values: range(0, 26).map((i) => (i === 12 ? 0 : i * 8 - 100)) }, breaks: 'Taking away first and multiplying later. Only the a meets the m, which is 0, so the 100 of the z is all that remains.', catches: ['Takes the value 0 for unknown', 'Knows no rank of the signs'] },
    { name: 'A lonely one', in: { formula: 'b-1-b', known: '', values: [] }, breaks: 'Leaving out every factor of 1. Without letters the 1 is all there is to write.', catches: ['Writes no 1 at all, also without letters'] },
    { name: 'The other way round', in: { formula: 'p*q*p-q*p*p+p', known: '', values: [] }, breaks: 'Keeping the letters in the order in which they came. Both products are ppq, and they cancel out.', catches: ['Keeps the letters in the order they came'] },
    { name: 'Two minus signs in a row', in: { formula: 'a-b-a', known: '', values: [] }, breaks: 'Beginning at the right end. That would take away b - a, not b and then a.', catches: ['Works from right to left'] },
    { name: 'A minus before a bracket', in: { formula: '9-(x-4-y)', known: '', values: [] }, breaks: 'Turning only the first term of the bracket. The 4 and the y change their sign too.', catches: ['Turns only the first term behind a minus'] },
    { name: 'A value of 0', in: { formula: '(u+v)*u', known: 'v', values: [0] }, breaks: 'Asking whether a letter has a value in a way that takes 0 for no. The v has to vanish.', catches: ['Takes the value 0 for unknown'] },
    { name: 'More letters first', in: { formula: '1+a+c*b', known: '', values: [] }, breaks: 'Sorting like a dictionary only. Two letters come before one, and the number without letters is last.', catches: ['Sorts like a dictionary only'] },
    { name: 'All gone', in: { formula: '0*(s+t)+s*0', known: '', values: [] }, breaks: 'Writing terms with the factor 0. Nothing is left here, so the list is empty.', catches: ['Writes terms with the factor 0'] },
    { name: 'Brackets around everything', in: { formula: '((e)*((e-(2))))-1', known: '', values: [] }, breaks: 'Brackets that hold a single part. There is nothing to work out in them, they just have to go.', catches: ['Writes no 1 at all, also without letters'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Any small slip with the order of signs, a minus or a bracket shows in a formula of 200 signs.', catches: ['Turns only the first term behind a minus', 'Works from right to left'] },
    { name: 'Largest size, brackets in brackets', size: 200, make: (r, n) => { const a = r.shuffle([...SOME]); let formula = a[0]; for (let k = 1; k <= n - 1 >> 2; k++) formula = `${a[k % 8]}-(${formula})`; return { formula, known: a[0], values: [0] } }, breaks: 'Turning the signs only once. Here 49 brackets lie inside each other, each behind a minus.', catches: ['Turns only the first term behind a minus', 'Takes the value 0 for unknown'] },
    { name: 'Largest size, thirty brackets', size: 200, make: 'worst', breaks: 'Multiplying out first and joining later. 30 brackets with two terms each make over a billion products.', catches: ['one-choice-at-a-time'] },
    { name: 'Largest size, 969 terms', size: 200, make: (r, n) => ({ formula: brackets(n, r.shuffle([...SOME]).slice(0, 4), 16), known: '', values: [] }), breaks: 'Multiplying out first and joining later: four to the power of 16 products, more than 4 billion, for 969 terms.', catches: ['one-choice-at-a-time'] },
  ],
  random: (r, n = r.int(1, 13)) => sound(r, n),
  worst: (n) => ({ formula: brackets(n, ['a', 'b'], 30), known: '', values: [] }),
  approaches: [{ code: { js: `
function workOut(formula, known, values) {
  const value = new Map([...known].map((x, i) => [x, values[i]]));   //@ begin
  const rank = { '+': 1, '-': 1, '*': 2, '(': 0 };   //@ begin
  const piles = [], signs = [];                  //@ begin
  const add = (pile, key, x) => pile.set(key, (pile.get(key) ?? 0) + x);

  function join() {
    const sign = signs.pop(), right = piles.pop(), left = piles.pop();   //@ join
    if (sign === '*') {
      const both = new Map();                    //@ times
      for (const [a, x] of left) {               //@ times
        for (const [b, y] of right) {            //@ times
          add(both, [...a + b].sort().join(''), x * y);   //@ times
        }
      }
      piles.push(both);                          //@ times
    } else {
      for (const [b, y] of right) {              //@ plus
        add(left, b, sign === '+' ? y : -y);     //@ plus
      }
      piles.push(left);                          //@ plus
    }
  }

  for (const part of formula.match(/\\d+|./g)) {
    if (part === '(') {
      signs.push(part);                          //@ open
    } else if (part === ')') {
      while (signs.at(-1) !== '(') {             //@ close
        join();
      }
      signs.pop();                               //@ close
    } else if (part in rank) {
      while (signs.length && rank[signs.at(-1)] >= rank[part]) {   //@ sign
        join();
      }
      signs.push(part);                          //@ sign
    } else {
      const number = /\\d/.test(part) ? Number(part) : value.get(part);   //@ leaf
      piles.push(new Map([number === undefined ? [part, 1] : ['', number]]));   //@ leaf
    }
  }
  while (signs.length) {
    join();                                      //@ rest
  }

  return [...piles[0]].filter(([, x]) => x !== 0)   //@ write
    .sort(([a], [b]) => b.length - a.length || (a < b ? -1 : 1))   //@ write
    .map(([key, x]) => (key && Math.abs(x) === 1 ? (x < 0 ? '-' : '') : x) + key);   //@ write
}
` } }],
}
