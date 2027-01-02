// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['number-theory'],
  call: {
    name: 'chanceAllDifferent',
    takes: {
      children: { type: 'int', label: 'Children', min: 1, max: 1000000, most: 4 },
      hooks: { type: 'int', label: 'Hooks', min: 1, max: 1000000, most: 6 },
    },
    gives: 'double',
  },
  examples: [
    { in: { children: 3, hooks: 6 }, out: 20 / 36, why: 'The second child finds 5 of 6 hooks free, the third one 4 of 6. That makes 5/6 · 4/6 = 20/36, which is about 0.5556.' },
    { in: { children: 2, hooks: 4 }, out: 0.75, why: 'Wherever the first coat hangs, 3 of the 4 hooks are left for the second one.' },
    { in: { children: 4, hooks: 3 }, out: 0, why: 'There are more children than hooks, so at least two have to share.' },
    { in: { children: 1, hooks: 1 }, out: 1, why: 'A single coat is always alone.' },
  ],
  hidden: [
    { name: 'As many children as hooks', in: { children: 4, hooks: 4 }, breaks: 'Believing that it works out if there is a hook for everybody. It does in only 24 of 256 cases.', catches: ['Counts the first child as a danger', 'Subtracts a share for each pair'] },
    { name: 'One child more than hooks', in: { children: 5, hooks: 4 }, breaks: 'Going on behind 0. The fifth child finds no free hook, and the chance has to stay 0.', catches: ['Multiplies over all pairs', 'Compares each child only with the one before'] },
    { name: 'One hook for two', in: { children: 2, hooks: 1 }, breaks: 'A chance of 1 because all slips are equal. Both coats have to hang on the same hook.' },
    { name: 'One child, many hooks', in: { children: 1, hooks: 900 }, breaks: 'Taking away something for the first child. Nobody has hung up a coat before.', catches: ['Counts the first child as a danger', 'Divides factorials'] },
    { name: 'Two children, 200 hooks', in: { children: 2, hooks: 200 }, breaks: 'The product of all numbers up to 200. It is too large even for a number with a decimal point, and nothing sensible comes out of the division.', catches: ['Divides factorials', 'Counts the first child as a danger'] },
    { name: 'Two children, 171 hooks', in: { children: 2, hooks: 171 }, breaks: 'The same, one step behind the last product that still fits.', catches: ['Divides factorials'] },
    { name: 'Thirty children, 200 hooks', size: 30, make: (r, n) => ({ children: Math.min(30, n), hooks: 200 }), breaks: 'Trying all drawings. And it shows how wrong one can guess: with 200 hooks for 30 children the chance is only about 1 in 10.', catches: ['list-all-drawings', 'Multiplies over all pairs', 'Subtracts a share for each pair', 'Compares each child only with the one before', 'Divides factorials'] },
    { name: 'A thousand children, a million hooks', size: 1000, make: (r, n) => ({ children: n, hooks: n * 1000 }), breaks: 'Rounding too early. Each child lowers the chance by less than a thousandth, and together that is a lot.', catches: ['list-all-drawings', 'Compares each child only with the one before', 'Subtracts a share for each pair'] },
    { name: 'Roundings that add up', size: 779, make: (r, n) => ({ children: Math.min(779, n), hooks: 838833 }), breaks: 'Decimals with only 32 bits, such as `float`. One rounding does not show, but here 779 of them lean to the same side, and the result is off by 7 millionths.', catches: ['list-all-drawings'] },
    { name: 'Roundings once more', size: 983, make: (r, n) => ({ children: Math.min(983, n), hooks: 882815 }), breaks: 'The same with 32 bits, if the program multiplies by the free hooks first and divides afterwards.', catches: ['list-all-drawings'] },
    { name: 'A million of both', size: 1000000, make: (r, n) => ({ children: n, hooks: n }), want: () => 0, breaks: 'Anything that looks at pairs of children. There are 500 billion.', catches: ['list-all-drawings'] },
    { name: 'A million hooks, two children', size: 1000000, make: (r, n) => ({ children: 2, hooks: n }), want: ({ hooks }) => 1 - 1 / hooks, breaks: 'Trying all hooks for both children. That is a million times a million.', catches: ['list-all-drawings', 'Divides factorials'] },
  ],
  random: (r, n) => (n ? { children: r.int(1, Math.max(2, Math.round(Math.sqrt(n) * 1.5))), hooks: n } : { children: r.int(1, 4), hooks: r.int(1, 6) }),
  worst: (n) => ({ children: Math.min(1000000, n), hooks: 1000000 }),
  approaches: [{ code: { js: `
function chanceAllDifferent(children, hooks) {
  let chance = 1;                              //@ start
  for (let before = 0; before < children; before++) {
    const free = Math.max(0, hooks - before);
    chance *= free / hooks;                    //@ child
  }
  return chance;                               //@ end
}
` } }],
}
