// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'warmWeeks',
    takes: {
      temps: { type: 'int[]', label: 'Temperature of each day', min: 1, max: 1000000, least: 1, upTo: 300000, most: 10 },
      k: { type: 'int', label: 'Days in a week k', min: 1, max: 300000, most: 12 },
    },
    gives: 'int',
  },
  examples: [
    { in: { temps: [14, 11, 12, 13, 15, 17, 12, 13, 13], k: 3 }, out: 3, why: 'From 11 to 17 it gets warmer four times in a row. The weeks 11, 12, 13 and 12, 13, 15 and 13, 15, 17 lie in there. At the end 13 follows 13, which is not warmer.' },
    { in: { temps: [20, 18, 15], k: 1 }, out: 3, why: 'In a week of one day there is no day before. Each of the three days counts.' },
    { in: { temps: [10, 12, 19], k: 4 }, out: 0, why: 'There are only three days, so no week fits.' },
  ],
  hidden: [
    { name: 'One day', in: { temps: [17], k: 1 }, breaks: 'Beginning with the second day. The first one is a whole week here.', catches: ['Starts counting on the second day'] },
    { name: 'Two days, one week', in: { temps: [11, 16], k: 2 }, breaks: 'Waiting until it got warmer k times. Two days have only one step between them.', catches: ['Waits for k rises'] },
    { name: 'The same every day', in: { temps: [15, 15, 15, 15], k: 2 }, breaks: 'Asking whether it was at least as warm. Not colder is not the same as warmer.', catches: ['Lets equal days pass'] },
    { name: 'Up and down', in: { temps: [10, 13, 11, 14, 12, 16], k: 3 }, breaks: 'Comparing only the first and the last day of a week. It got warmer in the end, but not every day.', catches: ['Compares only the two ends', 'Never starts again'] },
    { name: 'Colder in between', in: { temps: [11, 12, 10, 13, 14], k: 3 }, breaks: 'Going on with the old count after a colder day. It has to begin again with that day.', catches: ['Never starts again'] },
    { name: 'Warmer all the time', in: { temps: [11, 13, 14, 18, 20, 21, 25], k: 4 }, breaks: 'Starting at 0 again after each warm week. The weeks overlap, and there are four of them.', catches: ['Counts each run once', 'Moves on by a whole week'] },
    { name: 'The week at the end', in: { temps: [19, 12, 14, 15], k: 3 }, breaks: 'Ending the loop one day too early. The only warm week ends on the last day.', catches: ['Leaves out the last day'] },
    { name: 'A week longer than the list', in: { temps: [12, 13, 14, 15], k: 9 }, breaks: 'Reading beyond the end of the list, or counting a week that is not complete.' },
    { name: 'Colder every day', in: { temps: [1000000, 500, 20, 3, 1], k: 2 }, breaks: 'Counting falls as well as rises. Nothing gets warmer here.' },
    { name: 'Largest size, warmer all the time', size: 300000, make: 'worst', want: ({ temps, k }) => temps.length - k + 1, breaks: 'Checking each week from its first day. All 150,001 weeks are warm, so no check ends early.', catches: ['each-week-anew', 'Waits for k rises', 'Counts each run once'] },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Small slips at the edge of a week, in 300,000 days with warm runs of every length.', catches: ['Lets equal days pass', 'Never starts again', 'Counts each run once'] },
    { name: 'Largest size, one week', size: 300000, make: (r, n) => ({ temps: range(0, n).map((i) => 3 * i + 1), k: 300000 }), want: ({ temps, k }) => (temps.length === k ? 1 : 0), breaks: 'Missing the only week there is. It takes up all 300,000 days.', catches: ['Waits for k rises', 'Leaves out the last day'] },
  ],
  random: (r, n = r.int(1, 10)) => (n > 10 ? { temps: range(0, n).map((i) => (i % 40) * 5 + r.int(1, 12)), k: 3 } : { temps: r.ints(n, 10, r.pick([13, 19])), k: r.int(1, 4) }),
  worst: (n) => ({ temps: range(0, n).map((i) => i + 1), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function warmWeeks(temps, k) {
  let run = 0, weeks = 0;                            //@ begin
  for (let day = 0; day < temps.length; day++) {
    if (day > 0 && temps[day] > temps[day - 1]) {
      run++;                                         //@ longer
    } else {
      run = 1;                                       //@ again
    }
    if (run >= k) weeks++;                           //@ count
  }
  return weeks;                                      //@ end
}
` } }],
}
