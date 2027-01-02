// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['geometry'],
  call: {
    name: 'highestBalloon',
    takes: {
      climb: { type: 'int[]', label: 'Metres gained in a minute', min: -1000, max: 1000, least: 1, upTo: 1000, most: 5 },
      height: { type: 'int[]', label: 'Height at minute 0', min: -100000, max: 100000, least: 1, upTo: 1000, most: 5 },
      minutes: { type: 'int[]', label: 'Asked minutes', min: -1000, max: 1000, least: 1, upTo: 2000, most: 5 },
    },
    gives: 'int[]',
    valid: ({ climb, height }) => (climb.length !== height.length ? 'Each balloon needs one climb and one height.' : undefined),
  },
  examples: [
    { in: { climb: [1, 0, 2, -1], height: [-1, 0, -7, 2], minutes: [4, 8, -4] }, out: [3, 9, 6], why: 'At minute 4 the balloons are at 3, 0, 1 and −2. At minute 8 balloon 2 has overtaken all others and is at −7 + 8 · 2 = 9. Four minutes before the start balloon 3 was still at 2 + 4 · 1 = 6.' },
    { in: { climb: [0, -1], height: [-4, -2], minutes: [2, 0, 7] }, out: [-4, -2, -4], why: 'All balloons are below the hill. At minute 2 both are at −4, and that is the answer.' },
    { in: { climb: [7], height: [0], minutes: [1] }, out: [7], why: 'There is only one balloon.' },
  ],
  hidden: [
    { name: 'One balloon below the hill', in: { climb: [3], height: [-8], minutes: [2] }, breaks: 'A best height that begins at 0. The only balloon is at −2, and 0 is not the height of any balloon.', catches: ['Begins with a best height of 0'] },
    { name: 'Before minute 0', in: { climb: [5, -4, 1], height: [3, 2, 6], minutes: [-3, -1, 0] }, breaks: 'Treating minutes before the start as if nothing moved yet. The sinking balloon was the highest one there.', catches: ['Lets nothing move before minute 0', 'Takes the one that climbs fastest'] },
    { name: 'The start does not decide', in: { climb: [0, 2, 1], height: [9, 1, 4], minutes: [4, 6, 8] }, breaks: 'Choosing the balloon that is highest at minute 0. It is overtaken later.', catches: ['Takes the one that starts highest'] },
    { name: 'Same speed', in: { climb: [2, 2, 2], height: [1, 5, 3], minutes: [1, 7, -2] }, breaks: 'Looking for the minute in which two balloons meet. These never do, and a division by zero comes out.' },
    { name: 'All meet in one point', in: { climb: [-3, 0, 3, 1], height: [6, 6, 6, 6], minutes: [0, 2, -2] }, breaks: 'Throwing away a balloon that only touches the top, or one too many of those that are equally high.' },
    { name: 'The best falls from minute to minute', in: { climb: [-2, -5], height: [20, 21], minutes: [1, 4, 9] }, breaks: 'Keeping the best height of the minute before. Each asked minute begins anew.', catches: ['Keeps the best of the minute before'] },
    { name: 'The largest numbers', in: { climb: [1000, -1000, 0], height: [100000, 100000, -100000], minutes: [1000, -1000, 0] }, breaks: 'Swapping the two numbers of a balloon, so that the height is multiplied by the minute.', catches: ['Multiplies the height by the minute'] },
    { name: 'Most balloons and minutes, by chance', size: 1000, make: (r, n) => ({ climb: r.ints(n, -1000, 1000), height: r.ints(n, -100000, 100000), minutes: r.ints(2 * n, -1000, 1000) }), breaks: 'Any shortcut that looks at some balloons only. All 2 million heights can be worked out in time.', catches: ['Takes the one that climbs fastest', 'Takes the one that starts highest'] },
    { name: 'Every balloon leads once', size: 1000, make: 'worst', breaks: 'Throwing away balloons that are on top only for a short while. Here each of them has its moment.', catches: ['Takes the one that starts highest', 'Lets nothing move before minute 0'] },
  ],
  random: (r, n = r.int(1, 5)) => ({ climb: r.ints(n, -5, 5), height: r.ints(n, -12, 12), minutes: r.ints(r.int(1, 4), -6, 6) }),
  worst: (n) => { const climb = range(0, n).map((i) => i - (n >> 1)); return { climb, height: climb.map((c) => -Math.floor((c * c) / 4)), minutes: range(0, 2 * n).map((i) => (i * 7) % 1001 - 500) } },
  approaches: [{ code: { js: `
function highestBalloon(climb, height, minutes) {
  const tooEarly = (a, b, c) =>
    (a[1] - b[1]) * (c[0] - b[0]) >= (b[1] - c[1]) * (b[0] - a[0]);

  const leaders = [];
  const sorted = climb.map((c, b) => [c, height[b]]);
  sorted.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const now of sorted) {
    if (leaders.length && leaders.at(-1)[0] === now[0]) leaders.pop();
    while (leaders.length > 1 && tooEarly(leaders.at(-2), leaders.at(-1), now)) {
      leaders.pop();                               //@ out
    }
    leaders.push(now);                             //@ in
  }

  const at = (place, x) => leaders[place][1] + leaders[place][0] * x;
  return minutes.map((x) => {
    let low = 0, high = leaders.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (at(mid, x) <= at(mid + 1, x)) {          //@ compare
        low = mid + 1;                             //@ right
      } else {
        high = mid;                                //@ left
      }
    }
    return at(low, x);                             //@ done
  });
}
` } }],
}
