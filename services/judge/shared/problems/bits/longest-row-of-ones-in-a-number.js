// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const YEAR = 4503599627370495
export default {
  level: 'easy',
  sections: ['sliding-window'],
  call: {
    name: 'longestStreaks',
    takes: { members: { type: 'long[]', label: 'Weeks of each member', min: 0, max: YEAR, least: 1, upTo: 50000, most: 6 } },
    gives: 'int[]',
  },
  examples: [
    { in: { members: [93, 9, 0] }, out: [3, 1, 0], why: '93 is 1011101 in base two: week 1, then weeks 3, 4 and 5, then week 7. The second member came in weeks 1 and 4, and the third one never.' },
    { in: { members: [108, 1023] }, out: [2, 10], why: '108 is 1101100: twice two weeks in a row. 1023 has ten ones side by side.' },
  ],
  hidden: [
    { name: 'Never there', in: { members: [0] }, breaks: 'Beginning to count at 1. Without a single week there is no streak either.', catches: ['Begins to count at one'] },
    { name: 'Only week 1', in: { members: [1, 2] }, breaks: 'Mixing up 0 and 1. One week alone is a streak of one.' },
    { name: 'Every week of the year', in: { members: [4503599627370495] }, breaks: 'Waiting for a missed week before the streak is written down. Here none comes. And all 52 weeks have to be looked at.', catches: ['Writes a streak down only when it ends', 'Works with 32 bits only', 'Looks at 51 weeks only'] },
    { name: 'Only the last week', in: { members: [2251799813685248, 3] }, breaks: 'Ending one week too early. Week 52 is a part of the year.', catches: ['Looks at 51 weeks only', 'Works with 32 bits only'] },
    { name: 'A streak until the end of the year', in: { members: [4362862139022336] }, breaks: 'The same with a shorter streak before it: three weeks in spring, and then the last five of the year.', catches: ['Writes a streak down only when it ends', 'Works with 32 bits only', 'Looks at 51 weeks only'] },
    { name: 'The longest one comes first', in: { members: [1136] }, breaks: 'Returning the last streak. Weeks 5 to 7 are three in a row, and week 11 stands alone.', catches: ['Returns the last streak', 'Counts all weeks'] },
    { name: 'Around week 32', in: { members: [2147483648, 4294967295, 4294967296, 68182605824] }, breaks: 'Calculating with 32 bits. Week 32 would become a sign, and everything from week 33 on would be lost.', catches: ['Works with 32 bits only'] },
    { name: 'Two with the same weeks', in: { members: [60, 0, 60, 5] }, breaks: 'Keeping the streak of the member before. Each one begins again at 0, also the one in between who never came.', catches: ['Keeps the best of the member before', 'Begins to count at one'] },
    { name: 'Every second week', in: { members: [1501199875790165, 3002399751580330] }, breaks: 'Counting the weeks. They came 26 times, but never twice in a row.', catches: ['Counts all weeks'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Any mistake that shows only in some numbers. 50,000 members with all kinds of weeks are in this list.', catches: ['Counts all weeks', 'Returns the last streak', 'Works with 32 bits only', 'Keeps the best of the member before'] },
    { name: 'Largest size, hardly a week missed', size: 50000, make: (r, n) => ({ members: r.list(n, () => YEAR - 2 ** r.int(0, 51)) }), breaks: 'Streaks over half the year and more. Everybody has missed just one week, sometimes the first or the last.', catches: ['Writes a streak down only when it ends', 'Works with 32 bits only', 'Looks at 51 weeks only'] },
  ],
  random: (r, n) => ({ members: n ? r.list(n, () => r.int(0, YEAR)) : r.list(r.int(1, 6), () => r.int(0, r.pick([15, 127, 1023]))) }),
  approaches: [{ code: { js: `
function longestStreaks(members) {
  return members.map((number) => {
    let weeks = BigInt(number), length = 0;      //@ begin
    while (weeks > 0n) {
      weeks &= weeks >> 1n;                      //@ lay
      length++;                                  //@ lay
    }
    return length;                               //@ next end
  });
}
` } }],
}
