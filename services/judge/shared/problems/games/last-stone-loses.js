// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const xorOf = (stacks) => stacks.reduce((x, s) => x ^ s, 0)
export default {
  level: 'medium',
  call: {
    name: 'canLeaveTheLast',
    takes: { stacks: { type: 'int[]', label: 'Logs in the stacks', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 4 } },
    gives: 'bool',
  },
  examples: [
    { in: { stacks: [1, 3, 4] }, out: true, why: 'Burn 2 of the 4 logs. From 1, 3 and 2 you have a good answer to every move, and at the end a single log is left for your friend.' },
    { in: { stacks: [1, 1, 1] }, out: false, why: 'Each turn burns exactly one log. So you burn the first one and the third one, and the third is the last.' },
    { in: { stacks: [3, 3] }, out: false, why: 'Whatever you burn in one stack, your friend has a good answer in the other. If the last log were a good one, you would lose here too.' },
    { in: { stacks: [1, 1, 5] }, out: true, why: 'Burn 4 of the 5 logs. Three single logs are left. Your friend burns the first and the last of them.' },
  ],
  cases: [
    { name: 'One single log', in: { stacks: [1] } },
    { name: 'One stack of 536,870,912', in: { stacks: [536870912] } },
    { name: 'Two single logs', in: { stacks: [1, 1] } },
    { name: 'One log and one large stack', in: { stacks: [6, 1] } },
    { name: 'The rows 1, 3, 5 and 7', in: { stacks: [1, 3, 5, 7] } },
    { name: 'Two and two', in: { stacks: [2, 2] } },
    { name: 'Two pairs, and one log too many', in: { stacks: [1, 2, 2] } },
    { name: 'Thirty-one single logs', in: { stacks: Array(31).fill(1) } },
    { name: 'Three stacks of two', in: { stacks: [2, 2, 2] } },
  ],
  large: [20, 100000],
  random(r, size) {
    const n = size ?? r.int(1, 4)
    if (size) { const stacks = r.ints(n, 1, 536870911), rest = xorOf(stacks.slice(1)); if (rest) stacks[0] = rest; if (r.chance(0.5)) stacks[1] ^= 2 ** r.int(1, 28); return { stacks: stacks.map((x) => x || 3) } }
    if (r.chance(0.3)) return { stacks: Array(n).fill(1) }
    const stacks = r.ints(n, 1, 6), rest = xorOf(stacks.slice(1))
    if (rest && r.chance(0.4)) stacks[0] = rest
    return { stacks }
  },
  worst: (n) => ({ stacks: Array.from({ length: n }, (_, i) => 1000000000 - (i >> 1)) }),
  approaches: [{ code: { js: `
function canLeaveTheLast(stacks) {
  let x = 0;
  let large = false;                                   //@ begin
  for (const logs of stacks) {
    x ^= logs;                                         //@ take
    if (logs > 1) large = true;                        //@ large
  }
  if (large) return x !== 0;                           //@ usual
  return x === 0;                                      //@ singles
}
` } }],
}
