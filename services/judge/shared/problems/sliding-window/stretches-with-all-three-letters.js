// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countStrips',
    takes: { roll: { type: 'string', label: 'Roll', letters: 'abc', lettersSay: 'only the letters a, b and c', least: 0, upTo: 100000, most: 9 } },
    gives: 'long',
  },
  examples: [
    { in: { roll: 'abbcaab' }, out: 11, why: 'There is only one cloud, at place 3. One complete strip ends there, three end at place 4, three at place 5 and four at place 6.' },
    { in: { roll: 'ccba' }, out: 2, why: 'The strip has to reach the apple at the end. It can begin with the first cloud or with the second.' },
    { in: { roll: 'acbbacb' }, out: 13, why: 'The strip “acb” comes twice, at place 0 and at place 4. These are two different strips, and both count.' },
    { in: { roll: 'bbaab' }, out: 0, why: 'Not a single cloud is on the roll, so no strip is complete.' },
  ],
  cases: [
    { name: 'Empty roll', in: { roll: '' } },
    { name: 'One sticker', in: { roll: 'c' } },
    { name: 'One of each', in: { roll: 'cab' } },
    { name: 'One picture only', in: { roll: 'bbbbbb' } },
    { name: 'All three at the beginning', in: { roll: 'bcaaaaa' } },
    { name: 'All three at the end', in: { roll: 'aaaaacb' } },
    { name: 'The same strip twice', in: { roll: 'bcabbca' } },
    { name: 'In turn', in: { roll: 'cbacbacba' } },
    { name: 'The same picture at both ends', in: { roll: 'abbbca' } },
    { name: 'The rare one in the middle', in: { roll: 'ababcbaba' } },
  ],
  large: [1000, 20000, 100000],
  random: (r, n = r.int(0, 9)) => ({ roll: r.word(n, r.pick(['abc', 'abc', 'aabc', 'abbbc', 'abcccc'])) }),
  worst(n) { const third = Math.floor(n / 3); return { roll: 'b'.repeat(third) + 'c'.repeat(third) + 'a'.repeat(n - 2 * third) } },
  approaches: [{ code: { js: `
function countStrips(roll) {
  const last = { a: -1, b: -1, c: -1 };                    //@ begin
  let total = 0;                                           //@ begin
  for (let place = 0; place < roll.length; place++) {
    last[roll[place]] = place;                             //@ note
    total += Math.min(last.a, last.b, last.c) + 1;         //@ add
  }
  return total;                                            //@ end
}
` } }],
}
