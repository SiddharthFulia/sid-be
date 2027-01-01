// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'keptAndChanged',
    takes: { finish: { type: 'int[]', label: 'Minute of arrival', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 14 } },
    gives: 'long[]',
    valid: ({ finish }) => { const i = finish.findIndex((x, at) => x <= at); return i < 0 ? undefined : `Skier ${i} starts at minute ${i}, so the arrival has to be later than that.` },
  },
  examples: [
    { in: { finish: [5, 8, 7, 10, 9, 10] }, out: [7, 8], why: 'Skiers 0 and 2 started 2 minutes apart and arrive 2 minutes apart: 5 and 7. Six more pairs do so. Skiers 1 and 2 are not among them, because 2 overtook 1.' },
    { in: { finish: [4, 5, 6, 7] }, out: [6, 0], why: 'All four are equally fast. They arrive one minute apart, just as they started.' },
    { in: { finish: [9, 9, 9] }, out: [0, 3], why: 'All arrive in the same minute. Nobody is as far behind as at the start.' },
  ],
  cases: [
    { name: 'A skier alone', in: { finish: [3] } },
    { name: 'The second one overtakes', in: { finish: [6, 5] } },
    { name: 'Two who overtake by the same distance', in: { finish: [8, 6, 6, 5] } },
    { name: 'Equal times, far apart', in: { finish: [3, 9, 8, 6, 7] } },
    { name: 'Everyone slower than the one before', in: { finish: [1, 3, 5, 7, 9] } },
    { name: 'Two groups that take turns', in: { finish: [2, 7, 4, 9, 6, 11] } },
    { name: 'Arrival and start add up to the same', in: { finish: [12, 11, 10, 9, 8] } },
    { name: 'The latest arrivals', in: { finish: [1000000000, 1000000000, 999999999, 4] } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(1, 7)) {
    if (n <= 7) return { finish: range(0, n).map((i) => i + r.int(2, 6)) }
    const times = r.ints(r.int(5, 60), 100000, 900000000)
    return { finish: range(0, n).map((i) => i + r.pick(times)) }
  },
  worst: (n) => ({ finish: range(0, n).map((i) => i + 5) }),
  approaches: [{ code: { js: `
function keptAndChanged(finish) {
  const seen = new Map();                        //@ begin
  let kept = 0;                                  //@ begin
  for (let i = 0; i < finish.length; i++) {
    const time = finish[i] - i;                  //@ time
    const before = seen.get(time) ?? 0;
    kept += before;                              //@ pairs
    seen.set(time, before + 1);                  //@ note
  }
  const n = finish.length;
  const pairs = (n * (n - 1)) / 2;               //@ end
  return [kept, pairs - kept];                   //@ end
}
` } }],
}
