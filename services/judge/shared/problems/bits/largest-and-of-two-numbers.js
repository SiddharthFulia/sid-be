// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'bestPair',
    takes: { rings: { type: 'int[]', label: 'Rings of the guards', min: 0, max: 1000000000, least: 2, upTo: 100000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { rings: [14, 21, 7, 10, 9] }, out: 10, why: '14 is 8 + 4 + 2 and 10 is 8 + 2. These two guards open the chambers 8 and 2 together, and no other two get more than 8.' },
    { in: { rings: [9, 10, 13] }, out: 9, why: '9 is 8 + 1 and 13 is 8 + 4 + 1. Both have the keys of 8 and 1.' },
    { in: { rings: [6, 1, 6] }, out: 6, why: 'Two guards may have the same keys. Then they can open everything that is on their rings.' },
    { in: { rings: [1, 2, 4] }, out: 0, why: 'No key is there twice, so no two guards can open a door.' },
  ],
  hidden: [
    { name: 'Only two guards', in: { rings: [12, 10] }, breaks: 'Code that puts a guard together with himself.', catches: ['Puts a guard together with himself'] },
    { name: 'A guard without any key', in: { rings: [0, 7] }, breaks: 'Code that puts a guard together with himself.', catches: ['Puts a guard together with himself'] },
    { name: 'Everybody has the same keys', in: { rings: [5, 5, 5, 5] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'The most valuable key is there once', in: { rings: [16, 3, 3] }, breaks: 'Code that takes the two largest numbers.', catches: ['Takes the two largest numbers', 'Puts a guard together with himself'] },
    { name: 'Each key twice, never on the same two', in: { rings: [3, 5, 6] }, breaks: 'Code that decides each chamber without looking at the others.', catches: ['Decides each chamber without looking at the others', 'Puts a guard together with himself'] },
    { name: 'Partners that are not neighbours in size', in: { rings: [5, 6, 13] }, breaks: 'Code that compares only neighbours in the sorted list.', catches: ['Takes the two largest numbers', 'Compares only neighbours in the sorted list', 'Puts a guard together with himself'] },
    { name: 'The largest numbers', in: { rings: [1000000000, 536870912, 999999999, 536870911] }, breaks: 'Code that decides each chamber without looking at the others, or that puts a guard together with himself.', catches: ['Decides each chamber without looking at the others', 'Puts a guard together with himself'] },
    { name: 'Only the smallest chamber', in: { rings: [1, 513, 258] }, breaks: 'Code that compares only neighbours in the sorted list, or that takes the two largest numbers.', catches: ['Takes the two largest numbers', 'Compares only neighbours in the sorted list', 'Puts a guard together with himself'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Try every pair of guards” runs out of time here.', catches: ['every-pair', 'Takes the two largest numbers', 'Decides each chamber without looking at the others', 'Compares only neighbours in the sorted list'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every pair of guards” runs out of time here.', catches: ['every-pair'] },
  ],
  random: (r, n) => ({ rings: r.ints(n ?? r.int(2, 6), 0, n ? 1000000000 : 31) }),
  worst: (n) => ({ rings: range(0, n).map((i) => 536870911 - (i % 7 ? 0 : 1)) }),
  approaches: [{ code: { js: `
function bestPair(rings) {
  let here = rings;                           //@ begin
  let best = 0;                               //@ begin
  for (let place = 29; place >= 0; place--) {
    const chamber = 1 << place;
    const able = here.filter((ring) => ring & chamber);   //@ ask
    if (able.length >= 2) {
      here = able;                            //@ take
      best += chamber;                        //@ take
    }
  }
  return best;                                //@ done
}
` } }],
}
