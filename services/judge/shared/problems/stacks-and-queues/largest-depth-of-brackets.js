// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function build(r, n, share) {
  let text = '', open = 0
  for (let left = n; left > 0; left--) {
    const bracket = r.chance(share), up = !open || r.chance(0.5)
    if (left === open || (bracket && !up)) { text += ')'; open-- } else if (bracket && left > open + 1) { text += '('; open++ } else text += r.pick('ab12+-*')
  }
  return text
}
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'coloursNeeded',
    takes: { formula: { type: 'string', label: 'Formula', letters: 'a-z0-9+*/()\\-', lettersSay: 'only small letters, digits, round brackets and + - * /', least: 1, upTo: 200000, most: 12 } },
    gives: 'int',
    valid: ({ formula }) => {
      let open = 0
      for (const c of formula) if (c === '(') open++; else if (c === ')' && !open--) return 'A closing bracket comes too early, nothing is open there.'
      return open ? `At the end ${open === 1 ? 'one bracket is' : `${open} brackets are`} still open.` : undefined
    },
  },
  examples: [
    { in: { formula: '(4)+(7(2))' }, out: 2, why: 'The 2 stands in two pairs of brackets, so they need two colours. The pair around the 4 takes the first colour again.' },
    { in: { formula: '((a+b)*c)/d' }, out: 2, why: 'The outer pair holds a + b, its brackets and the c. The pair around a + b lies one level deeper.' },
    { in: { formula: '7*8+9' }, out: 0, why: 'There is no bracket, so no colour is needed.' },
  ],
  hidden: [
    { name: 'A single letter', in: { formula: 'x' }, breaks: 'Beginning with a depth of 1. Nothing is nested here, so the answer is 0.', catches: ['Says 1 when there is no bracket'] },
    { name: 'No brackets in a longer formula', in: { formula: '12*4-3' }, breaks: 'The same mistake where there is more to read: signs and digits open nothing.', catches: ['Says 1 when there is no bracket'] },
    { name: 'Side by side', in: { formula: '(1)(2)(3)(4)' }, breaks: 'Counting the pairs. There are four of them, but none lies inside another.', catches: ['Counts all pairs'] },
    { name: 'Something between the brackets', in: { formula: '(1+(2+(3)))' }, breaks: 'Looking only for opening brackets that stand side by side. Here a number and a sign always come between them.', catches: ['Counts only brackets that stand side by side'] },
    { name: 'The second part goes deeper', in: { formula: '(a)*(b(c(d)))' }, breaks: 'Being content with the first place where brackets are closed. The deepest place comes later.', catches: ['Stops at the first closing bracket'] },
    { name: 'The first part goes deeper', in: { formula: '(((a)))-(b)' }, breaks: 'Returning the depth of the last part, or beginning anew at each part and keeping only that.' },
    { name: 'Up, down a little, up again', in: { formula: '(a(b)(c(d)))' }, breaks: 'Setting the count back to 0 at a closing bracket. Only one pair is closed there, the outer one stays open.', catches: ['Begins again at 0 after a closing bracket'] },
    { name: 'Brackets with nothing inside', in: { formula: 'f(g()+h(i()))' }, breaks: 'Code that needs something between two brackets before it counts them.' },
    { name: 'Largest size, as deep as possible', size: 200000, make: (r, n) => ({ formula: '('.repeat(n / 2) + ')'.repeat(n / 2) }), want: ({ formula }) => formula.length / 2, breaks: 'Taking off one level at a time. There are 100,000 levels, and each round goes through what is left.', catches: ['peel-the-innermost'] },
    { name: 'Largest size, all side by side', size: 200000, make: (r, n) => ({ formula: '(1)+'.repeat(n / 4) }), want: () => 1, breaks: 'Counting the opening brackets: 50,000 pairs, but only one level.', catches: ['Counts all pairs'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Every mistake in counting that only shows when the depth goes up and down for a long time.', catches: ['Counts all pairs', 'Stops at the first closing bracket', 'Begins again at 0 after a closing bracket'] },
  ],
  random: (r, n = r.int(1, 12)) => ({ formula: build(r, n, n > 12 ? 0.4 : r.pick([0.4, 0.6, 0.9])) }),
  worst: (n) => ({ formula: '('.repeat(Math.floor(n / 2)) + ')'.repeat(Math.floor(n / 2)) }),
  approaches: [{ code: { js: `
function coloursNeeded(formula) {
  let open = 0, deepest = 0;                //@ begin
  for (const c of formula) {
    if (c === "(") {
      open++;                               //@ opens
      if (open > deepest) deepest = open;   //@ opens best
    } else if (c === ")") {
      open--;                               //@ closes
    }
  }
  return deepest;                           //@ end
}
` } }],
}
