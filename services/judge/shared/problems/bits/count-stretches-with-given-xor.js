// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'countRuns',
    takes: {
      cues: { type: 'int[]', label: 'Cues', min: 0, max: 1000000000, least: 0, upTo: 50000, most: 8 },
      wanted: { type: 'int', label: 'Wanted lamps', min: 0, max: 1000000000 },
    },
    gives: 'int',
  },
  examples: [
    { in: { cues: [5, 3, 6, 0, 1], wanted: 6 }, out: 3, why: '`5 ^ 3` is 6, the cue 6 alone does it too, and so does 6 followed by 0. A cue 0 flips nothing, but it makes a stretch of its own.' },
    { in: { cues: [4, 4, 7], wanted: 7 }, out: 2, why: 'The 7 alone, and all three: the two fours undo each other.' },
    { in: { cues: [2, 2, 2], wanted: 0 }, out: 2, why: 'Two neighbouring cues leave the stage dark, and there are two such pairs. A stretch without any cue does not count.' },
  ],
  cases: [
    { name: 'No cue at all', in: { cues: [], wanted: 0 } },
    { name: 'One cue that fits', in: { cues: [9], wanted: 9 } },
    { name: 'One cue that flips nothing', in: { cues: [0], wanted: 0 } },
    { name: 'Only the whole list fits', in: { cues: [1, 2, 4, 8], wanted: 15 } },
    { name: 'Nothing fits', in: { cues: [2, 4, 6, 2], wanted: 1 } },
    { name: 'Every stretch fits', in: { cues: [0, 0, 0, 0], wanted: 0 } },
    { name: 'The same pattern again and again', in: { cues: [3, 0, 0, 5, 0], wanted: 5 } },
    { name: 'The result is larger than every cue', in: { cues: [8, 4, 2, 1], wanted: 14 } },
    { name: 'The largest numbers', in: { cues: [1000000000, 999999999, 1000000000], wanted: 999999999 } },
    { name: 'The largest number is wanted', in: { cues: [536870912, 463129088, 7, 7], wanted: 1000000000 } },
  ],
  large: [1000, 50000],
  random: (r, n) => (n ? { cues: r.ints(n, 0, 1023), wanted: r.int(0, 1023) } : { cues: r.ints(r.int(0, 8), 0, r.pick([1, 3, 7])), wanted: r.pick([0, 1, 2, 3, 3, 6]) }),
  worst: (n) => ({ cues: Array(n).fill(0), wanted: 0 }),
  approaches: [{ code: { js: `
function countRuns(cues, wanted) {
  const seen = new Map([[0, 1]]);                //@ begin
  let lamps = 0, count = 0;
  for (const cue of cues) {
    lamps ^= cue;                                //@ look
    count += seen.get(lamps ^ wanted) ?? 0;      //@ look
    seen.set(lamps, (seen.get(lamps) ?? 0) + 1); //@ keep
  }
  return count;                                  //@ end
}
` } }],
}
