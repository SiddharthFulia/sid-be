// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'withoutPartner',
    takes: { shoes: { type: 'int[]', label: 'Numbers on the shoes', min: 0, max: 1000000, least: 1, upTo: 99999, most: 11 } },
    gives: 'int',
    valid({ shoes }) {
      const seen = new Map()
      for (const x of shoes) seen.set(x, (seen.get(x) ?? 0) + 1)
      const often = [...seen].find(([, n]) => n > 2)
      if (often) return `Numbers on the shoes: ${often[0]} stands there ${often[1]} times. Every number may stand there twice, and one of them once.`
      const single = [...seen].filter(([, n]) => n === 1).length
      if (single !== 1) return `Numbers on the shoes: exactly one number has to stand there once, here it is ${single ? `${single} numbers` : 'none'}.`
    },
  },
  examples: [
    { in: { shoes: [9, 12, 4, 7, 4, 9, 7] }, out: 12, why: '4, 7 and 9 are there twice. Only the 12 has no partner.' },
    { in: { shoes: [3, 8, 8, 5, 3] }, out: 5, why: 'The two shoes of a pair need not lie side by side: the 3 stands at the front and at the end.' },
    { in: { shoes: [6] }, out: 6, why: 'A heap of a single shoe. Its partner is the missing one.' },
  ],
  cases: [
    { name: 'The number 0 is alone', in: { shoes: [5, 0, 5] } },
    { name: 'A heap with only the number 0', in: { shoes: [0] } },
    { name: 'The last one is alone', in: { shoes: [2, 1, 1, 2, 10] } },
    { name: 'The first one is alone', in: { shoes: [100, 7, 20, 20, 7] } },
    { name: 'All pairs side by side', in: { shoes: [1, 1, 2, 2, 3, 4, 4, 5, 5] } },
    { name: 'The largest numbers', in: { shoes: [1000000, 999999, 1000000] } },
  ],
  large: [999, 99999],
  random(r, n) {
    if (!n) {
      const values = r.shuffle(range(0, 16)).slice(0, r.int(1, 6))
      return { shoes: r.shuffle([...values, ...values.slice(1)]) }
    }
    const values = new Set()
    while (values.size < (n + 1) / 2) values.add(r.int(0, 1000000))
    return { shoes: r.shuffle([...values, ...[...values].slice(1)]) }
  },
  worst: (n) => { const half = Math.ceil(n / 2); return { shoes: [...range(0, half - 1), ...range(0, half - 1), half] } },
  approaches: [{ code: { js: `
function withoutPartner(shoes) {
  let left = 0;                                      //@ begin
  for (const number of shoes) {
    left ^= number;                                  //@ flip
  }
  return left;                                       //@ end
}
` } }],
}
