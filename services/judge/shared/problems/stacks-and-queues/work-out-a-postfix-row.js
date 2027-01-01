// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const SIGNS = ['+', '-', '*', '/']
const MOST = 2147483647
const work = (sign, a, b) => (sign === '+' ? a + b : sign === '-' ? a - b : sign === '*' ? a * b : Math.trunc(a / b) || 0)
function results(row) {
  const stack = [], out = []
  for (const [i, x] of row.entries()) {
    if (!SIGNS.includes(x)) {
      if (!/^-?\d+$/.test(x) || Math.abs(x) > 1000) return `“${x}” at place ${i} is neither a whole number from -1,000 to 1,000 nor one of + - * /.`
      stack.push(Number(x))
      continue
    }
    if (stack.length < 2) return `The sign at place ${i} needs two numbers before it.`
    const b = stack.pop(), a = stack.pop()
    if (x === '/' && !b) return `The sign at place ${i} divides by 0.`
    const r = work(x, a, b)
    if (Math.abs(r) > MOST) return `The result at place ${i} does not fit into 32 bits.`
    stack.push(r)
    out.push(r)
  }
  return stack.length === 1 ? out : `At the end ${stack.length} numbers are left. There have to be more signs.`
}
export default {
  level: 'medium',
  call: {
    name: 'workOut',
    takes: { row: { type: 'string[]', label: 'Numbers and signs', least: 1, upTo: 9999, most: 11 } },
    gives: 'int',
    valid: ({ row }) => { const r = results(row); return typeof r === 'string' ? r : undefined },
  },
  examples: [
    { in: { row: ['7', '2', '3', '*', '-', '8', '2', '/', '+'] }, out: 5, why: 'Written as usual this is (7 − 2 · 3) + 8 / 2. That is 1 + 4.' },
    { in: { row: ['2', '9', '-', '2', '/'] }, out: -3, why: '2 − 9 is -7. Half of it is -3.5, and without the part behind the point that is -3, not -4.' },
    { in: { row: ['-6', '4', '*'] }, out: -24, why: 'The first entry is the number -6, not a minus sign followed by a 6.' },
  ],
  cases: [
    { name: 'A number without a sign', in: { row: ['42'] } },
    { name: 'All numbers first, then all signs', in: { row: ['1', '2', '3', '4', '-', '-', '-'] } },
    { name: 'A sign after each number', in: { row: ['9', '4', '-', '3', '-', '2', '*'] } },
    { name: 'Two parts that meet at the end', in: { row: ['6', '2', '+', '9', '4', '-', '*'] } },
    { name: 'The smaller divided by the larger', in: { row: ['7', '8', '/'] } },
    { name: 'Dividing by a negative number', in: { row: ['9', '-2', '/'] } },
    { name: 'A result below 0 is divided', in: { row: ['1', '6', '-', '3', '/', '7', '+'] } },
    { name: 'A large result', in: { row: ['1000', '1000', '*', '1000', '*', '2', '*'] } },
    { name: 'Smallest and largest number', in: { row: ['-1000', '1000', '-', '1000', '*'] } },
  ],
  large: [999, 9999],
  random(r, n = r.int(0, 5) * 2 + 1) {
    const top = n > 11 ? 1000 : 9, row = [], stack = []
    while (row.length < n) {
      const left = n - row.length
      if (stack.length < 2 || (stack.length < left && r.chance(0.55))) {
        const x = r.chance(0.2) ? -r.int(1, top) : r.int(0, top)
        row.push(String(x))
        stack.push(x)
      } else {
        const b = stack.pop(), a = stack.pop()
        const sign = r.pick(SIGNS.filter((s) => (s !== '/' || b) && Math.abs(work(s, a, b)) <= 1000000))
        row.push(sign)
        stack.push(work(sign, a, b))
      }
    }
    return { row }
  },
  worst: (n) => ({ row: Array.from({ length: n - 1 + (n % 2) }, (_, i) => (i <= (n - 1) >> 1 ? String((i % 9) + 1) : '-')) }),
  approaches: [{ code: { js: `
function workOut(row) {
  const numbers = [];                            //@ begin
  for (const x of row) {
    if (!["+", "-", "*", "/"].includes(x)) {
      numbers.push(Number(x));                   //@ number
    } else {
      const b = numbers.pop();                   //@ take
      const a = numbers.pop();                   //@ take
      numbers.push(join(x, a, b));               //@ put
    }
  }
  return numbers[0];                             //@ end
}

function join(sign, a, b) {
  if (sign === "+") return a + b;
  if (sign === "-") return a - b;
  if (sign === "*") return a * b;
  return Math.trunc(a / b);
}
` } }],
}
