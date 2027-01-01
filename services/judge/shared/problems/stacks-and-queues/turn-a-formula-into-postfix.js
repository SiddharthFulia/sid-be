// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const partsOf = (formula) => formula.match(/\d+|\D/g) ?? []
const isNumber = (part) => /\d/.test(part)
function trouble(formula) {
  let open = 0, wants = true
  for (const p of partsOf(formula)) {
    if (isNumber(p)) {
      if (!wants) return `Between the bracket and the ${p.slice(0, 9)} there has to be a sign.`
      if (p.length > 9) return 'A number has nine digits at most.'
      if (p.length > 1 && p[0] === '0') return 'A number with more than one digit does not begin with 0.'
      wants = false
    } else if (p === '(') {
      if (!wants) return 'Only a sign or another bracket can stand before an opening bracket.'
      open++
    } else if (wants) return `The ${p} has no number on its left.`
    else if (p === ')') { if (!open--) return 'A bracket is closed that was never opened.' } else wants = true
  }
  return wants ? 'The last sign has no number behind it.' : open ? 'Not all brackets are closed.' : undefined
}
const digits = (r, n) => (n === 1 ? r.word(1, '0123456789') : r.word(1, '123456789') + r.word(n - 1, '0123456789'))
function build(r, n) {
  if (n < 3) return digits(r, n)
  if (n > 4 && r.chance(0.35)) return `(${build(r, n - 2)})`
  const left = r.int(1, n - 2)
  return build(r, left) + r.pick('+-*/^^') + build(r, n - 1 - left)
}
const chain = (sign, n) => (n % 2 ? '7' : '42') + `${sign}1`.repeat(Math.floor((n - 1) / 2))
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'toPostfix',
    takes: { formula: { type: 'string', label: 'Formula', letters: '0-9+*/^()\\-', lettersSay: 'only digits, round brackets and + - * / ^', least: 1, upTo: 200000, most: 13 } },
    gives: 'string[]',
    valid: ({ formula }) => trouble(formula),
  },
  examples: [
    { in: { formula: '30-2*3^2-5' }, out: ['30', '2', '3', '2', '^', '*', '-', '5', '-'], why: 'The power 3^2 comes first, then 2 times that, then the left minus, because both are equally strong. The last minus takes this result and the 5.' },
    { in: { formula: '8/(5-1)*3' }, out: ['8', '5', '1', '-', '/', '3', '*'], why: 'The bracket is worked out before the division. Division and times are equally strong, so the left one comes first.' },
    { in: { formula: '2^3^2' }, out: ['2', '3', '2', '^', '^'], why: 'Powers go from right to left: 3^2 is 9, and then 2^9.' },
  ],
  hidden: [
    { name: 'One digit', in: { formula: '4' }, breaks: 'Code that writes nothing down before the first sign has come. Here none comes.' },
    { name: 'A single number', in: { formula: '305' }, breaks: 'Going through the formula letter by letter. These three digits are one number and one entry.', catches: ['Takes every digit for a number'] },
    { name: 'A plus, then minus twice', in: { formula: '9+4-3-1' }, breaks: 'Ranking minus above plus, or letting a sign of the same strength wait. All three are equally strong, so the left one always comes first.', catches: ['Lets signs of the same strength wait'] },
    { name: 'A power of a power of a power', in: { formula: '2^3^1^4' }, breaks: 'Treating powers like all other signs. This one has to be joined from the right, so all signs come at the end.', catches: ['Joins powers from left to right'] },
    { name: 'Two signs leave at once', in: { formula: '7-2*5+1' }, breaks: 'Comparing a new sign only with the newest one that waits. The plus ends the wait of the times and of the minus.', catches: ['Lets only one waiting sign go'] },
    { name: 'Division, times, division', in: { formula: '8/2*6/3' }, breaks: 'The rule “times before division”, or the other way round. Both are equally strong, so the left one always comes first.', catches: ['Puts times before division'] },
    { name: 'Brackets on both sides', in: { formula: '(4+1)*(9-7)' }, breaks: 'Dropping the brackets and looking only at how strong the signs are. Then 1 times 9 is joined first.', catches: ['Drops the brackets'] },
    { name: 'A power between two brackets', in: { formula: '(2^3)^(7-4)' }, breaks: 'Letting the second bracket push out the power before it. That power has to wait until the bracket is worked out.', catches: ['Drops the brackets'] },
    { name: 'Brackets around nothing but a number', in: { formula: '((6))*(2)' }, breaks: 'Code that expects a sign between two brackets, or that puts a bracket into the answer.' },
    { name: 'Zero and numbers of nine digits', in: { formula: '0-999999999/100000000' }, breaks: 'Cutting the formula into single letters. Here two numbers have nine digits.', catches: ['Takes every digit for a number'] },
    { name: 'Up all the way, then down', in: { formula: '1+2*3^4*5+6' }, breaks: 'Letting only the strongest one go when a weaker sign arrives. The times and the plus before it have to go as well.', catches: ['Lets only one waiting sign go', 'Lets signs of the same strength wait'] },
    {
      name: 'Largest size, minus again and again', size: 200000, make: (r, n) => ({ formula: chain('-', n) }),
      want: ({ formula }) => { const [first, ...rest] = formula.split('-'); return [first, ...rest.flatMap((x) => [x, '-'])] },
      breaks: 'Looking through all signs for the next one to join. That is done 99,999 times here.', catches: ['one-sign-at-a-time', 'Lets signs of the same strength wait'],
    },
    {
      name: 'Largest size, a tower of powers', size: 200000, make: (r, n) => ({ formula: chain('^', n) }),
      want: ({ formula }) => { const all = formula.split('^'); return [...all, ...Array(all.length - 1).fill('^')] },
      breaks: 'A function that calls itself for the right side of a power. That goes 99,999 calls deep.', catches: ['one-sign-at-a-time', 'Joins powers from left to right'],
    },
    {
      name: 'Largest size, brackets in brackets', size: 200000, make: (r, n) => ({ formula: `${'('.repeat(n / 4 - 1)}1234${'-5)'.repeat(n / 4 - 1)}` }),
      want: ({ formula }) => ['1234', ...Array((formula.length - 4) / 4).fill(['5', '-']).flat()],
      breaks: 'A function that calls itself for what stands in a bracket. Here 49,999 brackets are open at the same time.', catches: ['one-sign-at-a-time'],
    },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Every wrong rule at once: all signs follow each other in all orders, with brackets in between.', catches: ['one-sign-at-a-time', 'Drops the brackets', 'Joins powers from left to right'] },
  ],
  random: (r, n = r.int(1, 13)) => ({ formula: build(r, n) }),
  worst: (n) => ({ formula: chain('-', n) }),
  approaches: [{ code: { js: `
function toPostfix(formula) {
  const rank = { "(": 0, "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };
  const out = [], waiting = [];                            //@ begin
  for (const part of formula.match(/\\d+|\\D/g)) {
    if (part === "(") {
      waiting.push(part);                                  //@ open
    } else if (part === ")") {
      while (waiting.at(-1) !== "(") {                     //@ close
        out.push(waiting.pop());                           //@ close
      }
      waiting.pop();                                       //@ close
    } else if (part in rank) {
      const least = part === "^" ? 4 : rank[part];
      while (waiting.length && rank[waiting.at(-1)] >= least) {   //@ leave
        out.push(waiting.pop());                           //@ leave
      }
      waiting.push(part);                                  //@ wait
    } else {
      out.push(part);                                      //@ number
    }
  }
  while (waiting.length) out.push(waiting.pop());          //@ rest
  return out;                                              //@ end
}
` } }],
}
