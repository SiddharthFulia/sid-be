// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const someOf = (r, count, low, high) => { const got = new Set(); while (got.size < Math.min(count, high - low + 1)) got.add(r.int(low, high)); return [...got] }
function groups(r, n, shortest, longest) {
  const out = new Set([999999999]), count = Math.max(1, Math.floor(n / (longest + 4))), wide = Math.floor(999990000 / count)
  for (let g = 0; g < count; g++) {
    const begin = g * wide + r.int(1, r.pick([40, 90, wide - 60]))
    for (let k = 0; k < longest + 12 && out.size < n; k++) if (r.chance(0.7)) out.add(begin + k)
  }
  return r.shuffle([...out])
}
export default {
  level: 'very hard',
  sections: ['number-theory'],
  call: {
    name: 'fewestPotholes',
    takes: {
      length: { type: 'int', label: 'Length of the road in metres', min: 2, max: 1000000000, most: 30 },
      shortest: { type: 'int', label: 'Shortest step', min: 1, max: 10, most: 5 },
      longest: { type: 'int', label: 'Longest step', min: 1, max: 10, most: 5 },
      potholes: { type: 'int[]', label: 'Places with a pothole', min: 1, max: 999999999, least: 1, upTo: 1000, most: 6 },
    },
    gives: 'int',
    valid({ length, shortest, longest, potholes }) {
      if (shortest > longest) return 'The shortest step can’t be larger than the longest.'
      if (potholes.some((p) => p >= length)) return 'All potholes lie before the end of the road.'
      if (new Set(potholes).size < potholes.length) return 'Each place has at most one pothole.'
      return undefined
    },
  },
  examples: [
    { in: { length: 26, shortest: 2, longest: 3, potholes: [19, 3, 22, 2, 20, 6] }, out: 1, why: 'The first step leads into 2 or 3, there is no other choice. Afterwards all others can be avoided, for example with 3, 5, 8, 10, 12, 15, 18, 21, 24, 26.' },
    { in: { length: 30, shortest: 4, longest: 4, potholes: [8, 13, 20, 12, 27] }, out: 3, why: 'With only one step size the machine treads on 4, 8, 12, 16, 20, 24, 28. Three of these have a pothole.' },
    { in: { length: 11, shortest: 4, longest: 5, potholes: [4, 8, 10] }, out: 0, why: '0, 5, 9, and the next step leads to 13. That is beyond the end, which is fine.' },
  ],
  hidden: [
    { name: 'Over with the first step', in: { length: 2, shortest: 3, longest: 5, potholes: [1] }, breaks: 'Waiting for the foot to come down on the last metre. The first step already leads beyond the road.', catches: ['Wants to land exactly on the end'] },
    { name: 'The end can’t be met', in: { length: 7, shortest: 4, longest: 5, potholes: [6, 4] }, breaks: 'The same with a place that no steps lead to. 5 and then 9 or 10 is the way.', catches: ['Wants to land exactly on the end'] },
    { name: 'A pothole at every place', in: { length: 7, shortest: 2, longest: 3, potholes: [1, 2, 3, 4, 5, 6] }, breaks: 'Counting places without a way. 1 can’t be reached, and with steps of 3 only 3 and 6 are trodden on.' },
    { name: 'A clean step that leads astray', in: { length: 13, shortest: 2, longest: 3, potholes: [6, 5, 11] }, breaks: 'Taking the longest step that is clean just now. From 3 both 5 and 6 are bad. Two steps of 2 lead to 4, and from there 7 is free.', catches: ['Takes the longest clean step'] },
    { name: 'A gap that looks long enough', in: { length: 21, shortest: 4, longest: 5, potholes: [16, 13, 17, 15] }, breaks: 'Shortening the empty stretch in front of 13 to 10 metres. With steps of 4 and 5 the 11 can’t be reached, but the 12 can, and that is what counts here.', catches: ['Folds too much'] },
    { name: 'No way round the group', in: { length: 23, shortest: 5, longest: 6, potholes: [15, 17, 18, 16] }, breaks: 'Shortening the first 15 metres to 12. From 10, 11 and 12 every step of 5 or 6 ends at 15 to 18, but after the cut the walk seems to slip past.', catches: ['Folds too much'] },
    { name: 'One place to leap from', in: { length: 38, shortest: 4, longest: 5, potholes: [32, 30, 33, 31] }, breaks: 'Shortening the first 30 metres to 12, without a run-up. Only a step of 5 from 29 passes over all four, and after the cut this place is 11, which steps of 4 and 5 miss.', catches: ['Forgets the run-up'] },
    { name: 'Nine in a row, one place to leap from', in: { length: 200, shortest: 9, longest: 10, potholes: [154, 150, 158, 152, 156, 151, 157, 153, 155] }, breaks: 'The same with steps of 9 and 10. Only 149 leads over the group. If just 72 metres of the gap stay, it becomes 71, the last place that can’t be reached.', catches: ['Forgets the run-up'] },
    { name: 'Steps of one metre', in: { length: 6, shortest: 1, longest: 1, potholes: [5, 2] }, breaks: 'Looking for a way round. With steps of 1 the foot comes down everywhere, so every pothole counts.' },
    { name: 'One step size, long gaps', in: { length: 30, shortest: 3, longest: 3, potholes: [28, 27, 14] }, breaks: 'Shortening a gap although there is only one step size. 27 is a multiple of 3, and after the cut it may be none.', catches: ['Folds with a single step size too'] },
    { name: 'A billion metres, one step size', make: () => ({ length: 1000000000, shortest: 7, longest: 7, potholes: [999999994, 700000000, 1, 14, 690000001, 600000001, 800000003, 500] }), want: () => 3, breaks: 'Waiting until all places cost the same. With one step size that never happens, and a loop over a billion metres is too slow.', catches: ['every-metre', 'Folds with a single step size too'] },
    { name: 'A billion metres, potholes at both ends', make: () => ({ length: 1000000000, shortest: 1, longest: 10, potholes: [...range(1, 11), ...range(999999990, 1000000000)] }), want: () => 2, breaks: 'Stopping behind the last pothole or in front of the first. Ten in a row can’t be stepped over, at the start and at the end.', catches: ['every-metre'] },
    { name: 'A billion metres, steps of 9 and 10', size: 1000, make: (r, n) => ({ length: 1000000000, shortest: 9, longest: 10, potholes: groups(r, n, 9, 10) }), breaks: 'Cutting the gaps down too far. It takes 72 metres until steps of 9 and 10 reach every place.', catches: ['every-metre', 'Folds too much', 'Leaves the potholes unsorted'] },
    { name: 'A billion metres, groups of potholes', size: 1000, make: 'random', breaks: 'Taking the next clean step each time. In every group another way through is the best.', catches: ['every-metre', 'Takes the longest clean step'] },
    { name: 'Most potholes, close together', size: 1000, make: (r, n) => ({ length: 4 * n, shortest: 3, longest: 5, potholes: someOf(r, n, 1, 4 * n - 1) }), breaks: 'Cutting gaps that are short anyway, or losing a pothole on the way.', catches: ['Takes the longest clean step'] },
  ],
  random: (r, n = null) => {
    const shortest = r.int(1, n ? 8 : 4), longest = r.int(shortest, n ? 10 : 5)
    if (n) return { length: 1000000000, shortest, longest: Math.max(longest, shortest + 1), potholes: groups(r, n, shortest, Math.max(longest, shortest + 1)) }
    const length = r.int(6, 28)
    return { length, shortest, longest, potholes: someOf(r, r.int(1, 6), 1, length - 1) }
  },
  worst: (n) => ({ length: 1000 * n + 1000, shortest: 9, longest: 10, potholes: range(0, n).map((i) => 1000 * i + 500) }),
  approaches: [{ code: { js: `
function fewestPotholes(length, shortest, longest, potholes) {
  if (shortest === longest) {
    return potholes.filter((p) => p % longest === 0).length;  //@ same
  }
  const NEVER = 1000000000;
  const holes = [...potholes].sort((a, b) => a - b);   //@ begin
  holes.push(length);                                  //@ begin
  const last = new Array(longest).fill(NEVER);         //@ begin
  last[longest - 1] = 0;                               //@ begin
  let place = 1, i = 0;                                //@ begin
  while (place < length) {
    if (place < holes[i] && Math.min(...last) === Math.max(...last)) {
      place = holes[i];                                //@ skip
      continue;
    }
    let here = Math.min(...last.slice(0, longest - shortest + 1));  //@ look
    if (place === holes[i]) {
      here++;                                          //@ hole
      i++;                                             //@ hole
    }
    last.shift();                                      //@ push
    last.push(here);                                   //@ push
    place++;                                           //@ push
  }
  return Math.min(...last);                            //@ end
}
` } }],
}
