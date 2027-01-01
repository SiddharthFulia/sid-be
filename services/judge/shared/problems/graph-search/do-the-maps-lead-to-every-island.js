// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[3, 5], [4], [1], [2, 0], [], [3]]
const total = (maps) => maps.reduce((sum, goals) => sum + goals.length, 0)
const backwards = (n, more) => range(0, n).map((x) => [...(x === 1 ? [] : [x ? x - 1 : n - 1]), ...Array(more).fill(x)])
export default {
  level: 'easy',
  call: {
    name: 'leadsEverywhere',
    takes: { maps: { type: 'int[][]', label: 'Maps on each island', min: 0, max: 99999, least: 1, upTo: 100000, most: 7 } },
    gives: 'bool',
    valid({ maps }) {
      const far = maps.flat().find((x) => x >= maps.length)
      if (far !== undefined) return `There is no island ${far}. With ${maps.length} chests the last island is ${maps.length - 1}.`
      if (total(maps) > 200000) return 'There may be 200,000 maps at most.'
    },
  },
  examples: [
    { in: { maps: FIRST }, out: true, why: 'The first chest has maps to 3 and 5. On island 3 lies one to 2, there one to 1, and there one to 4.' },
    { in: { maps: [[2], [3, 2], [0], [1]] }, out: false, why: 'The maps to 1 and 3 lie on 3 and 1. To find one of them she would have to be there already.' },
    { in: { maps: [[1, 1], [0], [0, 1]] }, out: false, why: 'From island 2 she could sail to both others, but nowhere is there a map to island 2.' },
  ],
  hidden: [
    { name: 'A single island', in: { maps: [[]] }, breaks: 'Looking for a map to every island. Nothing leads to island 0, but she is there from the beginning.' },
    { name: 'Two islands, no maps', in: { maps: [[], []] }, breaks: 'Returning true as soon as no chest is left to open. Island 1 was never reached.' },
    { name: 'From one to the next', in: { maps: [[1], [2], []] }, breaks: 'Opening only the first chest. The map to island 2 lies on island 1.', catches: ['Opens only the first chest'] },
    { name: 'From the last to the first', in: { maps: [[3], [], [1], [2]] }, breaks: 'Going through the islands once, from 0 to 3. When island 3 is opened, island 2 has been passed already.', catches: ['Goes through the islands only once'] },
    { name: 'The map lies on its own island', in: { maps: [[0], [1]] }, breaks: 'Asking only whether there is a map to each island. The one to island 1 lies on island 1.', catches: ['Asks only whether every island has a map'] },
    { name: 'The wrong way round', in: { maps: [[], [0]] }, breaks: 'Using a map in both directions. It leads from 1 to 0, and that does not help somebody on 0.', catches: ['Uses each map in both directions'] },
    { name: 'The same map three times', in: { maps: [[1, 1, 1], [], []] }, breaks: 'Counting maps instead of islands. Three maps were found, but all of them lead to island 1.', catches: ['Counts maps instead of islands'] },
    { name: 'Two pairs', in: { maps: [[1], [0], [3], [2]] }, breaks: 'Counting the maps to each island. All four have exactly one, and still 2 and 3 are out of reach.', catches: ['Asks only whether every island has a map'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Going through all islands once from first to last. With maps in every direction that finds only a part of them.', catches: ['Goes through the islands only once'] },
    { name: 'Largest size, from the last to the first', size: 100000, make: (r, n) => ({ maps: backwards(n, 1) }), want: () => true, breaks: 'Going round all islands again for each new one, which makes 100,000 rounds. Calling a function for each next island goes 100,000 deep.', catches: ['round-after-round', 'Goes through the islands only once'] },
    { name: 'Largest size, one map is missing', size: 100000, make: (r, n, last = r.int(1, n - 1)) => ({ maps: range(0, n).map((x) => (x === last ? [0, 0] : [2 * x + 1, 2 * x + 2].map((y) => (y === last || y >= n ? 0 : y)))) }), want: () => false, breaks: 'Using maps in both directions. The island without a map to it has two maps to island 0 itself.', catches: ['Uses each map in both directions'] },
    { name: 'Largest size, all maps in one chest', size: 100000, make: (r, n) => ({ maps: [r.shuffle([...range(1, n), ...range(1, n), 0, 0]), ...range(1, n).map(() => [])] }), want: () => true, breaks: 'Putting an island on the pile for each of its maps. It works, but any search in the pile takes far too long here.' },
    { name: 'Largest size, pairs of islands', size: 100000, make: (r, n) => ({ maps: range(0, n).map((x) => (x === n - 1 && n % 2 ? [0, 0] : [x ^ 1, x ^ 1])) }), want: () => false, breaks: 'Asking whether each island has a map to it. All have two, but from island 0 only island 1 can be reached.', catches: ['Asks only whether every island has a map'] },
  ],
  random(r, n = r.int(1, 7)) {
    const name = [0, ...r.shuffle(range(1, n))], maps = range(0, n).map(() => []), open = r.chance(0.45)
    for (let i = 1; i < n; i++) maps[name[r.int(0, i - 1)]].push(name[i])
    for (let k = r.int(0, n); k > 0; k--) maps[r.int(0, n - 1)].push(r.int(0, n - 1))
    if (open && n > 1) { const x = r.int(1, n - 1); for (const goals of maps) for (let i = goals.length - 1; i >= 0; i--) if (goals[i] === x) goals.splice(i, 1); if (r.chance(0.6)) maps[x].push(r.int(0, n - 1)) }
    return { maps: maps.map((goals) => r.shuffle(goals)) }
  },
  worst: (n) => ({ maps: backwards(n, 1) }),
  approaches: [{ code: { js: `
function leadsEverywhere(maps) {
  const reached = Array(maps.length).fill(false);
  reached[0] = true;                             //@ begin
  const pile = [0];                              //@ begin
  let count = 1;                                 //@ begin
  while (pile.length > 0) {
    const island = pile.pop();                   //@ take
    for (const goal of maps[island]) {
      if (reached[goal]) continue;
      reached[goal] = true;                      //@ new
      pile.push(goal);                           //@ new
      count++;                                   //@ new
    }
  }
  return count === maps.length;                  //@ end
}
` } }],
}
