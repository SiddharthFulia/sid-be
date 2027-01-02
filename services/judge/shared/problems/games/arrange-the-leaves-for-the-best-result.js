// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const kidsOf = (parent) => { const kids = parent.map(() => []); parent.forEach((p, v) => p >= 0 && kids[p].push(v)); return kids }
const leavesOf = (parent) => { const kids = kidsOf(parent); return upTo(parent.length).filter((v) => !kids[v].length) }
export default {
  level: 'hard',
  sections: ['tree-techniques', 'binary-trees'],
  call: {
    name: 'lowestAndHighest',
    takes: {
      parent: { type: 'int[]', label: 'Office above each office', min: -1, max: 199998, least: 1, upTo: 200000, most: 11 },
      rule: { type: 'string', label: 'H or L for each office', letters: 'HL', lettersSay: 'only H and L', least: 1, upTo: 200000, most: 11 },
    },
    gives: 'int[]',
    valid({ parent, rule }) {
      if (parent.length !== rule.length) return 'Each office needs a parent and a letter.'
      if (parent[0] !== -1 || parent.some((p, v) => v && (p < 0 || p >= v))) return 'Office 0 has the parent -1, and each other office one with a smaller number.'
    },
  },
  examples: [
    { in: { parent: [-1, 0, 0, 1, 1, 1, 2, 2, 6, 6], rule: 'HLLHHHHHHH' }, out: [2, 5], why: 'Six offices write marks. With 5 and 6 at the offices 7 and 8 a 5 arrives at the top. And office 0 always gets two different marks and takes the higher one, so it never ends with a 1.' },
    { in: { parent: [-1, 0, 0, 0, 1, 1], rule: 'LHLLHH' }, out: [1, 2], why: 'Offices 2, 3, 4 and 5 write. At the top the lowest of three marks counts, so at best the 4 and the 3 go to offices 2 and 3, and the 2 to office 4.' },
    { in: { parent: [-1, 0, 1], rule: 'LHL' }, out: [1, 1], why: 'Only office 2 writes a mark, and that is the 1. Everybody above just hands it on.' },
  ],
  hidden: [
    { name: 'One office', in: { parent: [-1], rule: 'L' }, breaks: 'Code that expects somebody below office 0. It writes the 1 itself.' },
    { name: 'All report to the top', in: { parent: [-1, 0, 0, 0, 0, 0, 0], rule: 'HHLHLLH' }, breaks: 'Mixing up the two letters. With H at the top the 6 arrives for certain, high and low are both 6.', catches: ['Mixes up the two letters', 'Uses one number for both ends'] },
    { name: 'L over two L', in: { parent: [-1, 0, 0, 1, 1, 2, 2], rule: 'LLLHHHH' }, breaks: 'Counting the offices that report to an L instead of what they need. All four marks have to be high here.', catches: ['Counts who reports to an L'] },
    { name: 'L over two H', in: { parent: [-1, 0, 0, 1, 1, 1, 2, 2], rule: 'LHHLLLLL' }, breaks: 'Asking for all marks below an L. Each H needs only one high mark, so two of the five are enough.', catches: ['Wants every mark below an L'] },
    { name: 'Two branches of different size', in: { parent: [-1, 0, 0, 1, 1, 2, 2, 2, 2], rule: 'LLLHHHHHL' }, breaks: 'Taking the larger need at an L. Both branches have to be high at once, so their needs are added.', catches: ['Takes the larger need at an L'] },
    { name: 'Letters that mean nothing', in: { parent: [-1, 0, 0, 2, 2], rule: 'HLHLL' }, breaks: 'Reading the letter of an office that writes its own mark. Office 1 has an L, but nobody reports to it.' },
    { name: 'One long way', size: 200000, make: (r, n) => ({ parent: upTo(n).map((v) => v - 1), rule: r.word(n, 'HL') }), want: () => [1, 1], breaks: 'A function that calls itself for the offices below. 200,000 open calls are too many.' },
    { name: 'Everybody reports to the top', size: 200000, make: (r, n) => ({ parent: upTo(n).map((v) => (v ? 0 : -1)), rule: 'H'.repeat(n) }), want: ({ parent }) => [parent.length - 1, parent.length - 1], breaks: 'Trying to deal the marks out. 199,999 offices write one, and high and low are the same anyway.', catches: ['deal-out-in-every-way', 'only-high-or-low'] },
    { name: 'A way with a mark at each step', size: 200000, make: (r, n) => ({ parent: upTo(n).map((v) => (v ? (v - 1) & ~1 : -1)), rule: upTo(n).map((v) => (v % 4 ? 'L' : 'H')).join('') }), want: ({ parent }) => (parent.length % 2 ? [2, (parent.length + 1) / 2] : undefined), breaks: 'Looking through the whole branch at every office. The tree is 100,000 offices deep.', catches: ['deal-out-in-every-way', 'only-high-or-low', 'Uses one number for both ends'] },
    { name: 'Most offices, by chance', size: 200000, make: 'random', breaks: 'Any rule that only looks at the letter of the top office. The needs grow over many levels here.', catches: ['deal-out-in-every-way', 'only-high-or-low', 'Wants every mark below an L', 'Counts who reports to an L'] },
    { name: 'Most offices, two below each', size: 200000, make: (r, n) => ({ parent: upTo(n).map((v) => (v ? (v - 1) >> 1 : -1)), rule: upTo(n).map((v) => (Math.floor(Math.log2(v + 1)) % 2 ? 'H' : 'L')).join('') }), breaks: 'Taking the larger need at each L. In 17 levels the needs double at every second one, and that is lost.', catches: ['deal-out-in-every-way', 'only-high-or-low', 'Takes the larger need at an L'] },
  ],
  random: (r, n) => {
    if (n) return { parent: upTo(n).map((v) => (v ? r.int(Math.max(0, v >> 1), v - 1) : -1)), rule: r.word(n, 'HL') }
    for (let tries = 0; tries < 30; tries++) { const m = r.int(1, 10), parent = upTo(m).map((v) => (v ? r.int(0, v - 1) : -1)); if (leavesOf(parent).length < 7) return { parent, rule: r.word(m, 'HL') } }
    return { parent: [-1, 0, 0, 1, 1], rule: r.word(5, 'HL') }
  },
  worst: (n) => ({ parent: upTo(n).map((v) => (v ? (v - 1) >> 1 : -1)), rule: 'HL'.repeat(n).slice(0, n) }),
  approaches: [{ code: { js: `
function lowestAndHighest(parent, rule) {
  const n = parent.length, high = Array(n).fill(0), low = Array(n).fill(0);   //@ begin
  let k = 0;                                         //@ begin
  for (let v = n - 1; v >= 0; v--) {
    if (high[v] === 0) {
      high[v] = low[v] = 1;                          //@ leaf
      k++;
    }
    if (v === 0) break;
    const p = parent[v];
    if (rule[p] === 'H') {
      high[p] = Math.min(high[p] || n, high[v]);     //@ H
      low[p] += low[v];                              //@ H
    } else {
      high[p] += high[v];                            //@ L
      low[p] = Math.min(low[p] || n, low[v]);        //@ L
    }
  }
  return [low[0], k + 1 - high[0]];                  //@ end
}
` } }],
}
