// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const downOf = (n, runs) => { const down = upTo(n).map(() => []); for (const [a, b] of runs) down[a].push(b); return down }
const runsInCircle = (n, runs) => {
  const down = downOf(n, runs), into = Array(n).fill(0)
  for (const [, b] of runs) into[b]++
  const free = upTo(n).filter((x) => !into[x])
  for (const x of free) for (const y of down[x]) if (--into[y] === 0) free.push(y)
  return free.length < n
}
export default {
  level: 'medium',
  call: {
    name: 'winningHuts',
    takes: {
      n: { type: 'int', label: 'Huts', min: 1, max: 50000, most: 8 },
      runs: { type: 'int[][]', label: 'Runs (from, down to)', min: 0, max: 49999, least: 0, upTo: 100000, most: 12 },
    },
    gives: 'int[]',
    valid({ n, runs }) {
      if (runs.some((run) => run.length !== 2)) return 'Each run needs two huts, such as [0, 3].'
      const far = runs.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no hut ${far}. With ${n} huts the last one is ${n - 1}.`
      if (runsInCircle(n, runs)) return 'These runs lead round in a circle. All runs go downhill, so that cannot be.'
    },
  },
  examples: [
    { in: { n: 8, runs: [[2, 5], [0, 2], [6, 5], [1, 6], [4, 6], [2, 1], [5, 7], [0, 4], [1, 5], [6, 3], [4, 2]] }, out: [0, 2, 5, 6], why: 'From 5 and 6 one run leads to a hut without a run. From 1 both runs lead to them, so 1 is lost. That is why 2 is won: it can send the other one to 1.' },
    { in: { n: 5, runs: [[3, 0], [0, 4], [4, 1], [1, 2]] }, out: [0, 1], why: 'Here nobody has a choice. From 3 the sledge comes to 0, 4, 1 and 2 after four runs, and then the first is stuck. From 0 and from 1 it is the second.' },
    { in: { n: 3, runs: [] }, out: [], why: 'There is no run at all, so whoever has to choose has lost at once.' },
  ],
  cases: [
    { name: 'One hut', in: { n: 1, runs: [] } },
    { name: 'One run', in: { n: 2, runs: [[1, 0]] } },
    { name: 'A short and a long way down', in: { n: 4, runs: [[0, 1], [1, 2], [2, 3], [0, 3]] } },
    { name: 'All runs lead to won huts', in: { n: 6, runs: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 5]] } },
    { name: 'One good run among bad ones', in: { n: 7, runs: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [6, 0]] } },
    { name: 'The longer way is the better one', in: { n: 6, runs: [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5]] } },
    { name: 'The same run twice', in: { n: 4, runs: [[3, 2], [3, 2], [2, 1], [3, 0], [0, 1]] } },
    { name: 'A run past every hut', in: { n: 6, runs: [[0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] } },
    { name: 'The good run is known late', in: { n: 7, runs: [[0, 1], [1, 2], [2, 4], [1, 3], [3, 5], [5, 6]] } },
    { name: 'Two good runs and one more fork', in: { n: 8, runs: [[7, 0], [0, 1], [1, 2], [1, 3], [0, 4], [4, 5], [5, 6]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(1, 8)) {
    // Runs lead from the right to the left in a hidden order
    const order = r.shuffle(upTo(n)), m = n < 2 ? 0 : n > 8 ? 2 * n : r.int(0, 12), near = n > 8 ? 60 : 8
    return { n, runs: r.list(m, () => { const i = r.int(1, n - 1); return [order[i], order[r.int(Math.max(0, i - near), i - 1)]] }) }
  },
  worst(n) {
    const long = Math.min(n, 4000), runs = []
    for (let i = long - 1; i > 0; i--) runs.push([i - 1, i])
    for (let i = long; i < n; i++) runs.push([i, long - 1 - (i % 9 === 0 ? 1 : 0)])
    for (let k = 0; n > 3 && runs.length < 2 * n; k++) {
      const from = k % n
      if (from < long - 1) runs.push([from, Math.min(long - 1, from + 2)])
      else if (from >= long) runs.push([from, long - 1 - (k % 40)])
    }
    return { n, runs }
  },
  approaches: [{ code: { js: `
function winningHuts(n, runs) {
  const up = Array.from({ length: n }, () => []);
  const stillOpen = Array(n).fill(0);
  for (const [a, b] of runs) {
    up[b].push(a);
    stillOpen[a]++;
  }

  const won = Array(n).fill(false), news = [], answer = [];
  for (let hut = 0; hut < n; hut++) if (stillOpen[hut] === 0) news.push(hut);   //@ begin
  for (let i = 0; i < news.length; i++) {
    const hut = news[i];                               //@ take
    for (const above of up[hut]) {
      if (won[above]) continue;
      if (!won[hut]) {
        won[above] = true;                             //@ won
        news.push(above);
      } else if (--stillOpen[above] === 0) {           //@ count
        news.push(above);                              //@ lost
      }
    }
  }
  for (let hut = 0; hut < n; hut++) if (won[hut]) answer.push(hut);
  return answer;                                       //@ end
}
` } }],
}
