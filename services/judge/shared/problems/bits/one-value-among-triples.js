// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'sentOnce',
    takes: { values: { type: 'int[]', label: 'Values received', min: -1000000, max: 1000000, least: 1, upTo: 100000, most: 10 } },
    gives: 'int',
    valid({ values }) {
      const seen = new Map()
      for (const x of values) seen.set(x, (seen.get(x) ?? 0) + 1)
      const odd = [...seen].find(([, n]) => n !== 1 && n !== 3)
      if (odd) return `Values received: ${odd[0]} stands there ${odd[1]} times. Every value has to be there three times, and one of them once.`
      const single = [...seen].filter(([, n]) => n === 1).length
      if (single !== 1) return `Values received: exactly one value has to stand there once, here it is ${single ? `${single} values` : 'none'}.`
    },
  },
  examples: [
    { in: { values: [5, 12, 5, 9, 12, 5, 12] }, out: 9, why: '5 and 12 came in three times each. The 9 came only once.' },
    { in: { values: [4, 4, -3, 4] }, out: -3, why: 'The value that was sent once may be negative: the water fell by 3 millimetres.' },
    { in: { values: [0, 7, 7, 0, 7, 2, 0] }, out: 2, why: '0 is a value like any other. It came three times, so it is not the answer.' },
  ],
  hidden: [
    { name: 'A single value', in: { values: [6] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'A single 0', in: { values: [0] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'All triples side by side', in: { values: [3, 3, 3, 8, 1, 1, 1] }, breaks: 'Code that combines all values with XOR, as for pairs.', catches: ['Combines all values with XOR, as for pairs'] },
    { name: 'The water always falls', in: { values: [-5, -2, -5, -7, -2, -5, -2] }, breaks: 'Code that counts the sign place as a positive amount.', catches: ['Combines all values with XOR, as for pairs', 'Counts the sign place as a positive amount', 'Looks for a value whose neighbours are different'] },
    { name: 'The largest fall', in: { values: [1, -1000000, 1, 1] }, breaks: 'Code that looks for a value whose neighbours are different.', catches: ['Combines all values with XOR, as for pairs', 'Counts the sign place as a positive amount', 'Looks for a value whose neighbours are different', 'Counts only 16 columns'] },
    { name: 'The largest rise', in: { values: [999999, 999999, 1000000, 999999] }, breaks: 'Code that counts only 16 columns.', catches: ['Combines all values with XOR, as for pairs', 'Counts only 16 columns'] },
    { name: 'A value above 65,535', in: { values: [70000, 4, 4, 4] }, breaks: 'Code that counts only 16 columns.', catches: ['Combines all values with XOR, as for pairs', 'Counts only 16 columns'] },
    { name: 'Minus one', in: { values: [2, 2, -1, 2] }, breaks: 'Code that counts the sign place as a positive amount.', catches: ['Combines all values with XOR, as for pairs', 'Counts the sign place as a positive amount'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that looks for a value whose neighbours are different.', catches: ['Combines all values with XOR, as for pairs', 'Looks for a value whose neighbours are different', 'Counts only 16 columns'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that combines all values with XOR, as for pairs.', catches: ['Combines all values with XOR, as for pairs', 'Looks for a value whose neighbours are different', 'Counts only 16 columns'] },
  ],
  random(r, n) {
    if (!n) {
      const values = r.shuffle(range(-9, 13)).slice(0, r.int(1, 4)), more = values.slice(1)
      return { values: r.shuffle([...values, ...more, ...more]) }
    }
    const values = new Set()
    while (values.size < Math.floor((n - 1) / 3) + 1) values.add(r.int(-1000000, 1000000))
    const more = [...values].slice(1)
    return { values: r.shuffle([...values, ...more, ...more]) }
  },
  worst: (n) => { const third = Math.floor((n - 1) / 3); return { values: [...range(0, third), ...range(0, third), ...range(0, third), third] } },
  approaches: [{ code: { js: `
function sentOnce(values) {
  let ones = 0, twos = 0;                     //@ begin
  for (const x of values) {
    ones = (ones ^ x) & ~twos;                //@ count
    twos = (twos ^ x) & ~ones;                //@ count
  }
  return ones;                                //@ done
}
` } }],
}
