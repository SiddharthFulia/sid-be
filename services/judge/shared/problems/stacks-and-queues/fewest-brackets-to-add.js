// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['greedy'],
  call: {
    name: 'fewestToAdd',
    takes: { log: { type: 'string', label: 'Brackets', least: 0, upTo: 100000, most: 10, letters: '()', lettersSay: 'only the round brackets ( and\u00a0)' } },
    gives: 'int',
  },
  examples: [
    { in: { log: '(())))(()(' }, out: 4, why: 'Two\u00a0) come when nobody is inside, so two\u00a0( are missing. At the end two visitors are still inside, so two\u00a0) are missing as well.' },
    { in: { log: ')(' }, out: 2, why: 'One of each, but in the wrong order. A\u00a0( in front and a\u00a0) at the end give both a partner.' },
    { in: { log: '((()' }, out: 2, why: 'Three come in and one goes out. Two\u00a0) are missing.' },
    { in: { log: '(()())' }, out: 0, why: 'Every bracket has its partner already.' },
  ],
  cases: [
    { name: 'Nothing was written', in: { log: '' } },
    { name: 'One comes in', in: { log: '(' } },
    { name: 'One goes out', in: { log: ')' } },
    { name: 'Everything turned round', in: { log: ')))(((' } },
    { name: 'Deep and complete', in: { log: '((((()))))' } },
    { name: 'One too early, then all in order', in: { log: ')()()()' } },
    { name: 'The missing one is at the very end', in: { log: '()()()(' } },
    { name: 'Many go out after one came in', in: { log: '())))' } },
    { name: 'Too early more than once', in: { log: '())())())(' } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => { const open = r.pick([0.5, 0.5, 0.4, 0.6]); return { log: r.list(n, () => (r.chance(open) ? '(' : ')')).join('') } },
  worst: (n) => ({ log: '('.repeat(n - (n >> 1)) + ')'.repeat(n >> 1) }),
  approaches: [{ code: { js: `
function fewestToAdd(log) {
  let inside = 0, missing = 0;                 //@ begin
  for (const bracket of log) {
    if (bracket === "(") {
      inside++;                                //@ come
    } else if (inside > 0) {
      inside--;                                //@ go
    } else {
      missing++;                               //@ early
    }
  }
  return missing + inside;                     //@ end
}
` } }],
}
