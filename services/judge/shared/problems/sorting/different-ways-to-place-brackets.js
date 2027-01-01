// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const tokens = (line) => line.match(/\d+|[-+*]/g)
export default {
  level: 'medium',
  sections: ['backtracking'],
  call: {
    name: 'allResults',
    takes: { line: { type: 'string', label: 'Line', least: 1, upTo: 29, most: 9, letters: '0-9+*\\-', lettersSay: 'only digits and the signs + - *' } },
    gives: 'long[]',
    valid({ line }) {
      if (!/^\d+([-+*]\d+)*$/.test(line)) return 'Numbers with one sign between any two of them, please, such as 7-3-2*4.'
      const numbers = tokens(line).filter((_, i) => i % 2 === 0)
      if (numbers.length > 10) return `At most 10 numbers, please. These are ${numbers.length}.`
      return numbers.find((t) => +t > 20 || String(+t) !== t) === undefined ? undefined : 'The numbers go from 0 to 20 and have no zeros in front.'
    },
  },
  same: 'any order',
  examples: [
    { in: { line: '7-3-2*4' }, out: [12, 3, -4, 24, 8], why: '7 − (3 − (2 · 4)) = 12, 7 − ((3 − 2) · 4) = 3, (7 − 3) − (2 · 4) = −4, (7 − (3 − 2)) · 4 = 24 and ((7 − 3) − 2) · 4 = 8.' },
    { in: { line: '5+5+5' }, out: [15, 15], why: 'There are two ways, (5 + 5) + 5 and 5 + (5 + 5). Both give 15, so 15 is there twice.' },
    { in: { line: '12*4-10' }, out: [-72, 38], why: '12 · (4 − 10) = −72 and (12 · 4) − 10 = 38. A number may have two digits.' },
  ],
  cases: [
    { name: 'A single number', in: { line: '17' } },
    { name: 'Two numbers', in: { line: '3-11' } },
    { name: 'Only minus signs', in: { line: '9-4-3-2' } },
    { name: 'Zeros', in: { line: '0*5-0*3' } },
    { name: 'Two digits everywhere', in: { line: '10+20*11-15' } },
    { name: 'Five numbers with all signs', in: { line: '2*3-4*5+1' } },
    { name: 'All signs are the same', in: { line: '1+1+1+1+1+1' } },
    { name: 'Ten numbers', in: { line: '20-19*18+17-16*15+14-13*12+11' } },
    { name: 'Ten times the largest number', in: { line: '20*20*20*20*20*20*20*20*20*20' } },
    { name: 'Only a number', in: { line: '7' } },
  ],
  random(r, n = r.int(1, 5)) {
    const top = r.pick([5, 9, 20])
    const parts = range(0, n).map((i) => `${i ? r.pick(['+', '-', '*']) : ''}${r.int(0, top)}`)
    while (parts.join('').length > 9) parts.pop()
    return { line: parts.join('') }
  },
  approaches: [{ code: { js: `
function allResults(line) {
  const known = new Map();                       //@ begin
  const join = (a, sign, b) => (sign === '+' ? a + b : sign === '-' ? a - b : a * b);
  const solve = (part) => {
    if (known.has(part)) return known.get(part); //@ known
    const results = /^\\d+$/.test(part) ? [Number(part)] : [];
    for (let i = 0; i < part.length; i++) {
      if (part[i] >= '0') continue;
      const left = solve(part.slice(0, i)), right = solve(part.slice(i + 1));
      for (const a of left) {
        for (const b of right) results.push(join(a, part[i], b));   //@ join
      }
    }
    known.set(part, results);                    //@ keep
    return results;
  };
  return solve(line);                            //@ end
}
` } }],
}
