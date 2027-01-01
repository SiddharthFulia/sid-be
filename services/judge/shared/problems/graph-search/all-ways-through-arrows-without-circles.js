// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const places = (n) => Array.from({ length: n }, (_, i) => i)
const nextOf = (n, slopes) => { const next = places(n).map(() => []); for (const [a, b] of slopes) next[a].push(b); return next }
const runsInCircle = (n, slopes) => {
  const next = nextOf(n, slopes), into = Array(n).fill(0)
  for (const [, b] of slopes) into[b]++
  const free = places(n).filter((x) => !into[x])
  for (const x of free) for (const y of next[x]) if (--into[y] === 0) free.push(y)
  return free.length < n
}
export default {
  level: 'medium',
  sections: ['backtracking'],
  call: {
    name: 'allRuns',
    takes: {
      n: { type: 'int', label: 'Places', min: 2, max: 15, most: 7 },
      slopes: { type: 'int[][]', label: 'Slopes (from, to)', min: 0, max: 14, least: 0, upTo: 105, most: 11 },
    },
    gives: 'int[][]',
    valid({ n, slopes }) {
      if (slopes.some((s) => s.length !== 2)) return 'Each slope needs two places, such as [0, 3].'
      const far = slopes.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no place ${far}. With ${n} places the last one is ${n - 1}.`
      if (new Set(slopes.map(String)).size < slopes.length) return 'The same slope is in the list twice.'
      if (runsInCircle(n, slopes)) return 'These slopes lead round in a circle. Slopes only lead downhill, so that cannot be.'
    },
  },
  examples: [
    { in: { n: 6, slopes: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 5], [3, 5], [1, 4], [3, 4]] }, out: [[0, 1, 3, 5], [0, 2, 3, 5], [0, 2, 5]], why: 'Three runs reach the valley. Place 4 is a snack bar: three ways lead there as well, but none of them goes on.' },
    { in: { n: 4, slopes: [[0, 2], [2, 1], [1, 3], [0, 1], [2, 3]] }, out: [[0, 1, 3], [0, 2, 1, 3], [0, 2, 3]], why: 'The numbers say nothing about the height. From 2 a slope leads down to 1.' },
    { in: { n: 4, slopes: [[0, 1], [0, 2], [2, 1]] }, out: [], why: 'No slope leads to the valley, so there is no run at all.' },
  ],
  cases: [
    { name: 'Only top and valley', in: { n: 2, slopes: [[0, 1]] } },
    { name: 'No slopes', in: { n: 3, slopes: [] } },
    { name: 'One long run', in: { n: 6, slopes: [[0, 4], [4, 2], [2, 3], [3, 1], [1, 5]] } },
    { name: 'All slopes there can be', in: { n: 6, slopes: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 3], [2, 4], [2, 5], [3, 4], [3, 5], [4, 5]] } },
    { name: 'A large dead end', in: { n: 7, slopes: [[0, 1], [0, 6], [1, 2], [1, 3], [2, 4], [3, 4], [2, 3], [4, 5]] } },
    { name: 'A second top that nobody starts from', in: { n: 5, slopes: [[1, 2], [0, 2], [2, 4], [1, 3], [3, 4]] } },
    { name: 'Forks one after the other', in: { n: 7, slopes: [[0, 2], [0, 1], [2, 3], [1, 3], [3, 5], [3, 4], [5, 6], [4, 6]] } },
  ],
  large: [10, 15],
  random(r, n = r.int(2, 6)) {
    const order = [0, ...r.shuffle(places(n).slice(1, -1)), n - 1], slopes = [], most = n > 7 ? 105 : 10
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (r.chance(n > 7 ? 0.7 : 0.55)) slopes.push([order[i], order[j]])
    return { n, slopes: r.shuffle(slopes).slice(0, most) }
  },
  worst: (n) => ({ n, slopes: places(n).flatMap((a) => places(n).slice(a + 1).map((b) => [a, b])) }),
  same: 'any order',
  approaches: [{ code: { js: `
function allRuns(n, slopes) {
  const above = Array.from({ length: n }, () => []);
  for (const [a, b] of slopes) above[b].push(a);
  const opened = Array(n).fill(false);
  opened[n - 1] = true;                              //@ begin
  const waiting = [n - 1];                           //@ begin
  for (const place of waiting) {
    for (const higher of above[place]) {             //@ mark
      if (opened[higher]) continue;                  //@ mark
      opened[higher] = true;                         //@ mark
      waiting.push(higher);
    }
  }
  if (!opened[0]) return [];                         //@ none

  const below = Array.from({ length: n }, () => []);
  for (const [a, b] of slopes) if (opened[b]) below[a].push(b);   //@ close

  const runs = [], way = [];
  function down(place) {
    way.push(place);                                 //@ go
    if (place === n - 1) {
      runs.push([...way]);                           //@ run
    } else {
      for (const other of below[place]) down(other); //@ go down
    }
    way.pop();                                       //@ back
  }

  down(0);
  return runs;                                       //@ end
}
` } }],
}
