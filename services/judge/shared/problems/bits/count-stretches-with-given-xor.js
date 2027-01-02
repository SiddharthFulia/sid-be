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
  hidden: [
    { name: 'No cue at all', in: { cues: [], wanted: 0 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One cue that fits', in: { cues: [9], wanted: 9 }, breaks: 'Code that forgets the dark stage at the beginning.', catches: ['Forgets the dark stage at the beginning'] },
    { name: 'One cue that flips nothing', in: { cues: [0], wanted: 0 }, breaks: 'Code that puts the pattern into the map before the look.', catches: ['Forgets the dark stage at the beginning', 'Puts the pattern into the map before the look'] },
    { name: 'Only the whole list fits', in: { cues: [1, 2, 4, 8], wanted: 15 }, breaks: 'Code that forgets the dark stage at the beginning.', catches: ['Forgets the dark stage at the beginning'] },
    { name: 'Nothing fits', in: { cues: [2, 4, 6, 2], wanted: 1 }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Every stretch fits', in: { cues: [0, 0, 0, 0], wanted: 0 }, breaks: 'Code that remembers only whether a pattern was there, not how often.', catches: ['Forgets the dark stage at the beginning', 'Remembers only whether a pattern was there, not how often', 'Puts the pattern into the map before the look'] },
    { name: 'The same pattern again and again', in: { cues: [3, 0, 0, 5, 0], wanted: 5 }, breaks: 'Code that subtracts as if the numbers were added up.', catches: ['Subtracts as if the numbers were added up', 'Remembers only whether a pattern was there, not how often'] },
    { name: 'The result is larger than every cue', in: { cues: [8, 4, 2, 1], wanted: 14 }, breaks: 'Code that forgets the dark stage at the beginning.', catches: ['Forgets the dark stage at the beginning'] },
    { name: 'The largest numbers', in: { cues: [1000000000, 999999999, 1000000000], wanted: 999999999 }, breaks: 'Code that subtracts as if the numbers were added up, or that forgets the dark stage at the beginning.', catches: ['Forgets the dark stage at the beginning', 'Subtracts as if the numbers were added up'] },
    { name: 'The largest number is wanted', in: { cues: [536870912, 463129088, 7, 7], wanted: 1000000000 }, breaks: 'Code that forgets the dark stage at the beginning.', catches: ['Forgets the dark stage at the beginning'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Play every stretch” runs out of time here in Python.', catches: ['every-stretch: python', 'Forgets the dark stage at the beginning', 'Subtracts as if the numbers were added up', 'Remembers only whether a pattern was there, not how often'], near: ['every-stretch: js, java, cpp'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Play every stretch” runs out of time here in Python.', catches: ['every-stretch: python', 'Forgets the dark stage at the beginning', 'Remembers only whether a pattern was there, not how often', 'Puts the pattern into the map before the look'], near: ['every-stretch: js, java, cpp'] },
  ],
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
