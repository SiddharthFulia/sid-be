// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  call: {
    name: 'sortRunners',
    takes: { runners: { type: 'int[][]', label: 'Runners: [team, points]', min: 0, max: 1000000, least: 0, upTo: 100000, most: 7 } },
    gives: 'int[][]',
    valid({ runners }) {
      const odd = runners.findIndex((r) => r.length !== 2)
      if (odd >= 0) return `Runners: entry ${odd + 1} needs two numbers, team and points.`
      if (runners.some(([team]) => team < 1 || team > 1000)) return 'Runners: the teams have the numbers 1 to 1,000.'
    },
  },
  examples: [
    { in: { runners: [[3, 70], [1, 55], [3, 90], [2, 40], [1, 80], [2, 65]] }, out: [[1, 80], [1, 55], [2, 65], [2, 40], [3, 90], [3, 70]], why: 'Teams 1, 2, 3 in rising order. Within team 1 the 80 stands before the 55, although 55 came first in the list.' },
    { in: { runners: [[10, 5], [9, 5], [10, 30]] }, out: [[9, 5], [10, 30], [10, 5]], why: 'Team 9 comes before team 10. The most points of all, 30, do not bring team 10 to the front.' },
    { in: { runners: [[4, 20], [4, 20], [4, 60]] }, out: [[4, 60], [4, 20], [4, 20]], why: 'All run for team 4, so only the points decide. Two equal records stay two.' },
  ],
  cases: [
    { name: 'Nobody ran', in: { runners: [] } },
    { name: 'One runner', in: { runners: [[7, 0]] } },
    { name: 'Equal points, different teams', in: { runners: [[5, 10], [2, 10], [11, 10], [1, 10]] } },
    { name: 'More points for the lower team', in: { runners: [[1, 90], [2, 80], [3, 70]] } },
    { name: 'More points for the higher team', in: { runners: [[1, 10], [2, 20], [3, 30]] } },
    { name: 'One team, rising points', in: { runners: [[6, 1], [6, 2], [6, 10], [6, 20]] } },
    { name: 'The same record three times', in: { runners: [[2, 8], [1, 8], [2, 8], [2, 8]] } },
    { name: 'Smallest and largest numbers', in: { runners: [[1000, 0], [1, 0], [1000, 1000000], [1, 1000000]] } },
  ],
  large: [1000, 100000],
  random(r, n) {
    const teams = n === undefined ? r.pick([2, 4, 12]) : 1000, points = n === undefined ? r.pick([5, 50, 900]) : 1000000
    return { runners: r.list(n ?? r.int(0, 7), () => [r.int(1, teams), r.int(0, points)]) }
  },
  worst: (n) => ({ runners: Array.from({ length: n }, (_, i) => [1000 - Math.floor((i * 1000) / n), (i * 7) % 1000001]) }),
  approaches: [{ code: { js: `
function sortRunners(runners) {
  const rule = (a, b) => {                       //@ begin
    if (a[0] !== b[0]) return a[0] - b[0];       //@ teams
    return b[1] - a[1];                          //@ points
  };
  return [...runners].sort(rule);                //@ end
}
` } }],
}
