// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'allLitres',
    takes: { levers: { type: 'int[]', label: 'What each lever switches', min: 0, max: 1000000, least: 1, upTo: 100000, most: 4 } },
    gives: 'int',
  },
  examples: [
    { in: { levers: [9, 13, 8] }, out: 52, why: 'Three levers have 8 settings. In the order none, C, B, B and C, A, A and C, A and B, all: 0 + 8 + 13 + 5 + 9 + 1 + 4 + 12.' },
    { in: { levers: [6, 6] }, out: 12, why: 'One lever alone gives 6 litres, and that happens twice. With both down the nozzles are opened and shut again, so nothing flows.' },
    { in: { levers: [4, 1] }, out: 10, why: '0 + 4 + 1 + 5. The two levers have no nozzle in common, so with both down it is just their sum.' },
    { in: { levers: [5] }, out: 5, why: 'There are only two settings: nothing flows with the lever up, 5 litres with the lever down.' },
  ],
  hidden: [
    { name: 'Levers that switch nothing', in: { levers: [0, 0] }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Each lever has its own nozzle', in: { levers: [1, 2, 4, 8] }, breaks: 'Code that takes only levers that stand side by side.', catches: ['Takes only levers that stand side by side'] },
    { name: 'Three equal levers', in: { levers: [7, 7, 7] }, breaks: 'Code that adds the levers up instead of switching.', catches: ['Adds the levers up instead of switching'] },
    { name: 'Four equal levers', in: { levers: [3, 3, 3, 3] }, breaks: 'Code that counts only nozzles that are open when all levers are down.', catches: ['Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Takes only levers that stand side by side'] },
    { name: 'All levers down opens nothing', in: { levers: [1, 2, 3] }, breaks: 'Code that counts only nozzles that are open when all levers are down, or that takes only levers that stand side by side.', catches: ['Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Takes only levers that stand side by side'] },
    { name: 'One lever that switches nothing', in: { levers: [0, 6, 2] }, breaks: 'Code that adds the levers up instead of switching, or that counts only nozzles that are open when all levers are down.', catches: ['Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Takes only levers that stand side by side'] },
    { name: 'Just past the divisor', in: { levers: Array(11).fill(1000000) }, breaks: 'Code that forgets the remainder.', catches: ['Adds the levers up instead of switching', 'Takes only levers that stand side by side', 'Forgets the remainder'] },
    { name: 'Twelve levers, many litres', in: { levers: [524288, 1, 1000000, 999999, 77, 4096, 262144, 5, 0, 31, 800000, 12] }, breaks: 'Code that forgets the remainder, or that takes only levers that stand side by side.', catches: ['Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Takes only levers that stand side by side', 'Forgets the remainder'] },
    { name: 'Fourteen levers on the largest nozzle', in: { levers: Array(14).fill(524288) }, breaks: 'Code that forgets the remainder, or that adds the levers up instead of switching.', catches: ['Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Takes only levers that stand side by side', 'Forgets the remainder'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Try every setting of the levers” runs out of time here.', catches: ['every-setting', 'Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Forgets the remainder'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every setting of the levers” runs out of time here.', catches: ['every-setting', 'Adds the levers up instead of switching', 'Counts only nozzles that are open when all levers are down', 'Forgets the remainder'] },
  ],
  random: (r, n) => ({ levers: r.ints(n ?? r.int(1, 4), 0, n ? 1000000 : r.pick([7, 15, 15])) }),
  worst: (n) => ({ levers: range(0, n).map((i) => (i * 7919) % 1000001) }),
  approaches: [{ code: { js: `
function allLitres(levers) {
  let used = 0;                               //@ begin
  for (const lever of levers) {
    used |= lever;                            //@ note
  }
  let total = used;                           //@ one
  for (let i = 1; i < levers.length; i++) {
    total = (total * 2) % 1000000007;         //@ double
  }
  return total;                               //@ done
}
` } }],
}
