// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const reads = (levels) => ({ calls: levels.map((level) => ['read', level]) })
const rising = (n) => range(0, n).map((i) => Math.floor((i * 11000) / n) - 1000)
export default {
  level: 'medium',
  sections: ['design'],
  call: {
    kind: 'class',
    name: 'RiverGauge',
    takes: { calls: { type: 'calls', label: 'Levels, one each morning', min: -1000, max: 10000, least: 1, upTo: 200000, most: 8 } },
    does: { read: { takes: { level: 'int' }, gives: 'int' } },
  },
  examples: [
    { in: reads([112, 140, 125, 125, 131, 118, 131, 145]), out: [1, 2, 1, 2, 3, 1, 5, 8], why: 'The second 131 looks back over 118, 131, 125 and 125. The 140 is higher and ends the row, so with today that makes 5 days. Nothing was ever higher than the 145.' },
    { in: reads([60, 45, 30, -5]), out: [1, 1, 1, 1], why: 'The water only falls. Each day the day before was higher, so only today counts.' },
    { in: reads([-20, -20, -12]), out: [1, 2, 3], why: 'All three levels lie below the mark. The same level again is not higher, so the row goes on.' },
  ],
  hidden: [
    { name: 'One day below the mark', in: reads([-37]), breaks: 'Forgetting that today counts as well. On the very first day the answer is 1.' },
    { name: 'The same level for five days', in: reads([80, 80, 80, 80, 80]), breaks: 'Taking an equal level for a higher one. Nothing is higher here, so the row grows by one each day.', catches: ['Stops at an equal level'] },
    { name: 'Down and up again', in: reads([52, 31, 52]), breaks: 'Following only how the water changes from day to day. The fall to 31 does not end the row of the last day.', catches: ['Swallows one group only', 'Stops at an equal level'] },
    { name: 'Three steps up', in: reads([14, 23, 35]), breaks: 'Throwing away the lower days without counting them. The 23 stands for two days when the 35 comes.', catches: ['Forgets the days of the groups it swallows'] },
    { name: 'One day swallows two groups', in: reads([50, 20, 10, 30]), breaks: 'Looking at the top group once and not again. 10 and 20 are two groups, and the 30 is not lower than either.', catches: ['Swallows one group only'] },
    { name: 'A lower day behind a high one', in: reads([10, 90, 15]), breaks: 'Counting every earlier day that was not higher. The 90 ends the row, and the 10 before it does not count.', catches: ['Counts all earlier days that were not higher'] },
    { name: 'A second high day', in: reads([90, 20, 60, 10, 40]), breaks: 'Going back to the highest level of all. For the 40 the row ends at the 60 already.', catches: ['Goes back to the highest level of all'] },
    { name: 'Lowest and highest in turns', in: reads([-1000, 10000, -1000, 10000, -1000]), breaks: 'A level such as -1 or 0 that stands for an empty stack. Real levels are lower than that.', catches: ['Stops at an equal level', 'Swallows one group only'] },
    { name: 'Largest size, rising all the time', size: 200000, make: 'worst', want: ({ calls }) => calls.map((_, i) => i + 1), breaks: 'Looking back day by day. Every day here looks back to the first one, 20 billion looks in all.', catches: ['look-back', 'Forgets the days of the groups it swallows'] },
    { name: 'Largest size, always the same', size: 200000, make: (r, n) => reads(Array(n).fill(10000)), want: ({ calls }) => calls.map((_, i) => i + 1), breaks: 'Keeping equal days apart and walking over them one by one. 200,000 days lie in a single group here.', catches: ['look-back', 'Stops at an equal level'] },
    { name: 'Largest size, a drought and a flood', size: 200000, make: (r, n) => { const fall = rising(n >> 1).reverse(); return reads([...fall, ...rising(n - (n >> 1))]) }, breaks: 'A group that is looked at again after it was swallowed. The groups pile up while the water falls, and the flood takes them one after the other.', catches: ['look-back', 'Swallows one group only'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going back to the highest level of all. In a long list nearly every row ends much earlier.', catches: ['Goes back to the highest level of all', 'Swallows one group only'] },
  ],
  random: (r, n = r.int(1, 8)) => { const most = n > 8 ? 10000 : r.pick([4, 9, 60]), least = n > 8 ? -1000 : r.pick([0, -4]); return reads(r.ints(n, least, most)) },
  worst: (n) => reads(rising(n)),
  approaches: [{ code: { js: `
class RiverGauge {
  constructor() {
    this.groups = [];                            //@ begin
  }
  read(level) {
    let days = 1;
    while (this.groups.length && this.groups.at(-1).level <= level) {   //@ look
      days += this.groups.pop().days;            //@ swallow
    }
    this.groups.push({ level, days });           //@ lay
    return days;                                 //@ lay
  }
}
` } }],
}
