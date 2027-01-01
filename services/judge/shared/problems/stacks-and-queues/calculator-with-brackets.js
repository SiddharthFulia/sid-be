// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const RANK = { '+': 1, '-': 1, '*': 2, '/': 2 }
const MOST = 2147483647
const work = (sign, a, b) => (sign === '+' ? a + b : sign === '-' ? a - b : sign === '*' ? a * b : Math.trunc(a / b) || 0)
const partsOf = (text) => text.match(/\d+|\D/g) ?? []
function results(text) {
  const numbers = [], signs = [], out = []
  let trouble, wants = true
  const join = () => {
    const sign = signs.pop(), b = numbers.pop(), a = numbers.pop()
    if (sign === '/' && !b) { trouble = 'Text: something is divided by 0.'; return }
    const r = work(sign, a, b)
    if (Math.abs(r) > MOST) trouble = 'Text: a result on the way does not fit into 32 bits.'
    numbers.push(r)
    out.push(r)
  }
  for (const p of partsOf(text)) {
    if (/\d/.test(p)) {
      if (!wants) return `Text: a sign is missing before ${p}.`
      if (p.length > 4) return `Text: ${p.slice(0, 8)} is too long, numbers have up to four digits.`
      numbers.push(Number(p))
      wants = false
    } else if (p === '(') {
      if (!wants) return 'Text: a sign is missing before an opening bracket.'
      signs.push(p)
    } else if (wants) return `Text: a number is missing before ${p}. A minus always stands between two numbers here.`
    else if (p === ')') {
      while (!trouble && signs.length && signs.at(-1) !== '(') join()
      if (!signs.length) return 'Text: a closing bracket has no partner.'
      signs.pop()
    } else {
      while (!trouble && RANK[signs.at(-1)] >= RANK[p]) join()
      signs.push(p)
      wants = true
    }
    if (trouble) return trouble
  }
  if (wants) return 'Text: it ends before the last number.'
  while (!trouble && signs.length) {
    if (signs.at(-1) === '(') return 'Text: an opening bracket is never closed.'
    join()
  }
  return trouble ?? out
}
const digits = (r, n) => String(r.int(n === 1 ? 0 : 10 ** (n - 1), 10 ** n - 1))
function piece(r, n) {
  if (n < 3 || (n === 3 && r.chance(0.2))) return digits(r, n)
  if (n > 4 && r.chance(0.35)) return `(${piece(r, n - 2)})`
  const a = r.int(1, n - 2)
  return piece(r, a) + r.pick('+-**//') + piece(r, n - 1 - a)
}
function sound(r, n, most) {
  for (;;) { const text = piece(r, n), all = results(text); if (typeof all !== 'string' && all.every((x) => Math.abs(x) <= most)) return text }
}
export default {
  level: 'hard',
  call: {
    name: 'calculate',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 15, letters: '0-9+*/()\\-', lettersSay: 'only digits, the signs + - * / and round brackets, without spaces' } },
    gives: 'int',
    valid: ({ text }) => { const r = results(text); return typeof r === 'string' ? r : undefined },
  },
  examples: [
    { in: { text: '8-3*(9-2)/4' }, out: 3, why: 'The bracket is 7. Then 3 · 7 = 21, divided by 4 that is 5. At last 8 − 5 = 3.' },
    { in: { text: '(3-10)/4*4' }, out: -4, why: 'The bracket is -7. Divided by 4 that is -1.75, and without the part behind the point -1. Then -1 · 4 = -4.' },
    { in: { text: '12*(30-4*(5+2))' }, out: 24, why: 'The inner bracket is 7, the outer one 30 − 28 = 2, and 12 · 2 = 24.' },
    { in: { text: '20-6-5' }, out: 9, why: 'From left to right: 14, then 9. Beginning at the right would give 19.' },
  ],
  cases: [
    { name: 'A single number', in: { text: '9999' } },
    { name: 'A zero in brackets', in: { text: '((0))+9999' } },
    { name: 'Products on both sides of a sum', in: { text: '2*3+4*5' } },
    { name: 'Two divisions in a row', in: { text: '90/6/4' } },
    { name: 'Minus before a bracket', in: { text: '5-(4-(3-9))' } },
    { name: 'Dividing by a negative bracket', in: { text: '7/(2-4)' } },
    { name: 'A product after a sum in brackets', in: { text: '(2+3)*(4-6)' } },
    { name: 'The rank falls in two steps', in: { text: '1-2*3/4-5' } },
    { name: 'A large result', in: { text: '9999*9999*21' } },
    { name: 'Forty brackets inside each other', in: { text: `${'(1+'.repeat(40)}1${')'.repeat(40)}` } },
    { name: 'A single digit', in: { text: '7' } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 13)) {
    if (n < 14) return { text: sound(r, n, 99999) }
    let text = sound(r, 7, 9999)
    for (let rest; (rest = n - text.length) > 5;) text += r.pick('+-') + sound(r, r.int(1, Math.min(12, rest - 3)), 9999)
    return { text: `${text}+${digits(r, n - text.length - 1)}` }
  },
  worst(n) {
    const deep = (n - 1) >> 2
    return { text: '(1+'.repeat(deep) + 10 ** (n - 4 * deep - 1) + ')'.repeat(deep) }
  },
  approaches: [{ code: { js: `
const RANK = { "(": 0, "+": 1, "-": 1, "*": 2, "/": 2 };

function calculate(text) {
  const numbers = [], signs = [];                //@ begin
  for (const part of text.match(/\\d+|\\D/g)) {
    if (/\\d/.test(part)) {                       //@ number
      numbers.push(Number(part));                //@ number
    } else if (part === "(") {                   //@ open
      signs.push(part);                          //@ open
    } else if (part === ")") {
      while (signs.at(-1) !== "(") join(numbers, signs);
      signs.pop();                               //@ close
    } else {
      while (signs.length && RANK[signs.at(-1)] >= RANK[part]) join(numbers, signs);
      signs.push(part);                          //@ sign
    }
  }
  while (signs.length) join(numbers, signs);
  return numbers[0] + 0;   // + 0 makes 0 out of -0   //@ end
}

function join(numbers, signs) {
  const sign = signs.pop(), b = numbers.pop(), a = numbers.pop();   //@ join
  if (sign === "+") numbers.push(a + b);         //@ plus
  else if (sign === "-") numbers.push(a - b);    //@ minus
  else if (sign === "*") numbers.push(a * b);    //@ times
  else numbers.push(Math.trunc(a / b));          //@ divide
}
` } }],
}
