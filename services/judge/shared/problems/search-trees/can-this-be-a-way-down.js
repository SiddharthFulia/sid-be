// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rising = (r, n, gap) => { let x = 0; return r.list(n, () => { x += r.int(1, gap); return x }) }
const weave = (r, small, large) => {
  const out = [], a = [...small].reverse(), b = [...large]
  while (a.length || b.length) out.push(r.int(1, a.length + b.length) <= a.length ? a.pop() : b.pop())
  return out
}
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'canBeTheWay',
    takes: {
      wanted: { type: 'int', label: 'Number looked for', min: 1, max: 1000000000, most: 999 },
      signs: { type: 'int[]', label: 'Signs on the way', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 },
    },
    gives: 'bool',
    valid: ({ signs }) => (new Set(signs).size === signs.length ? undefined : 'Signs on the way: no number may stand there twice.'),
  },
  examples: [
    { in: { wanted: 33, signs: [90, 12, 60, 20, 71, 35] }, out: false, why: 'At 60 the search goes left, and all numbers there are smaller than 60. So 71 cannot come later, although it is larger than the 20 before it, as it should be.' },
    { in: { wanted: 33, signs: [90, 20, 60, 48, 29, 33] }, out: true, why: 'Each sign fits to all before it, and the search ends at 33.' },
    { in: { wanted: 9, signs: [4, 15, 11] }, out: true, why: 'At 11 the search would go left, but there is no way. So 9 is not in the cellar, and the notes can be right.' },
    { in: { wanted: 12, signs: [25, 12, 7] }, out: false, why: 'The search stops at 12. Nobody reads a 7 after that.' },
  ],
  hidden: [
    { name: 'One sign, and it is another number', in: { wanted: 1000000000, signs: [1] }, breaks: 'Demanding that the search finds its number. The 1 is the only sign, and nothing hangs on its right.', catches: ['Demands that the number is found'] },
    { name: 'Found at once', in: { wanted: 1, signs: [1] }, breaks: 'Calling a way of one sign too short. The first sign shows the number, so this is all there is to read.' },
    { name: 'Too small after two turns', in: { wanted: 30, signs: [20, 50, 10] }, breaks: 'Comparing 10 only with the 50 before it. At 20 the search went right, so nothing below 20 can come.', catches: ['Compares a sign only with the one before'] },
    { name: 'Too large after two turns', in: { wanted: 30, signs: [50, 20, 60] }, breaks: 'Keeping an eye on the small numbers only. The 60 breaks the rule of the 50, where the search went left.', catches: ['Watches only the lower bound', 'Compares a sign only with the one before'] },
    { name: 'Found, and then one more', in: { wanted: 40, signs: [70, 40, 55] }, breaks: 'Going on behind the wanted number. 55 lies between 40 and 70, but the search has stopped at 40.', catches: ['Goes on after the number was found'] },
    { name: 'One step further away', in: { wanted: 50, signs: [90, 45, 80] }, breaks: 'Demanding that each sign is closer to 50 than the one before. 80 is further away than 45, and that is allowed.', catches: ['Demands that each sign comes closer', 'Demands that the number is found'] },
    { name: 'Found, and then a smaller one', in: { wanted: 40, signs: [70, 10, 40, 25] }, breaks: 'Making 40 only the upper bound. Then 25 still seems open, but behind the wanted number nothing is.', catches: ['Goes on after the number was found'] },
    { name: 'Away from the number again', in: { wanted: 5, signs: [80, 30, 55] }, breaks: 'Forgetting the turn to the left at the 30. Everything after it has to be smaller, and 55 is not.', catches: ['Watches only the lower bound'] },
    { name: 'The last sign breaks the rule', in: { wanted: 60, signs: [10, 99, 30, 80, 50, 70, 40] }, breaks: 'Stopping one sign too early. 40 comes last, and the search went right at 50.', catches: ['Compares a sign only with the one before'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => { const all = rising(r, n + 1, Math.floor(999999999 / (n + 1))), k = r.int(1, n - 1); return { wanted: all[k], signs: weave(r, all.slice(0, k), all.slice(k + 1)) } }, want: () => true, breaks: 'Comparing each sign with all later ones. Everything fits, so none of the 20 billion comparisons can be left out.', catches: ['check-all-later-signs', 'Demands that the number is found'] },
    { name: 'Largest size, left and right by turns', size: 200000, make: 'worst', want: () => true, breaks: 'Comparing each sign with all later ones. The way changes its side at every fork until the two sides meet.', catches: ['check-all-later-signs'] },
    { name: 'Largest size, wrong at the very end', size: 200000, make: (r, n) => { const all = range(1, n + 2).map((i) => i * 4000), k = n >> 1, signs = weave(r, all.slice(0, k), all.slice(k + 1)).filter((s) => s !== all[k - 1]); return { wanted: all[k], signs: [...signs, all[k - 2] - 1] } }, want: () => false, breaks: 'Looking at the beginning only, or comparing all pairs. The last sign breaks one single rule, set by a sign near the end.', catches: ['check-all-later-signs'] },
  ],
  random(r, n = r.int(1, 7)) {
    const all = rising(r, n + 1, n > 20 ? 4000 : 6), k = r.int(0, n), wanted = all[k], signs = weave(r, all.slice(0, k), all.slice(k + 1))
    const what = r.int(0, 5)
    if (what < 2 && n > 1) { const i = r.int(0, n - 2); [signs[i], signs[i + 1]] = [signs[i + 1], signs[i]] }
    else if (what === 2) signs[n - 1] = wanted
    else if (what === 3) signs[r.int(0, n - 1)] = wanted
    return { wanted, signs }
  },
  worst(n) {
    const signs = range(0, n).map((i) => (i % 2 ? 1000000000 - (i >> 1) : 1 + (i >> 1)))
    return { wanted: 500000000, signs }
  },
  approaches: [{ code: { js: `
function canBeTheWay(wanted, signs) {
  let low = 0, high = 1000000001;                  //@ begin
  for (const sign of signs) {
    if (sign <= low || sign >= high) {             //@ check
      return false;                                //@ no
    }
    if (sign <= wanted) low = sign;                //@ low
    if (sign >= wanted) high = sign;               //@ high
  }
  return true;                                     //@ yes
}
` } }],
}
