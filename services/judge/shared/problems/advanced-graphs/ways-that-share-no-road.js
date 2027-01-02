// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  call: {
    name: 'mostGroups',
    takes: {
      n: { type: 'int', label: 'Places', min: 2, max: 1000, most: 9 },
      paths: { type: 'int[][]', label: 'Paths (from, to)', min: 0, max: 999, least: 0, upTo: 10000, most: 13 },
      start: { type: 'int', label: 'Start', min: 0, max: 999 },
      goal: { type: 'int', label: 'Goal', min: 0, max: 999 },
    },
    gives: 'int',
    valid({ n, paths, start, goal }) {
      if (paths.some((p) => p.length !== 2)) return 'Each path needs two places, such as [0, 3].'
      const far = [...paths.flat(), start, goal].find((x) => x >= n)
      if (far !== undefined) return `There is no place ${far}. With ${n} places the last one is ${n - 1}.`
      if (start === goal) return 'Start and goal have to be two different places.'
      if (paths.some(([a, b]) => a === b)) return 'A path has to lead to another place.'
      if (new Set(paths.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < paths.length) return 'Between two places there is at most one path, in one direction.'
    },
  },
  examples: [
    { in: { n: 8, paths: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 6], [2, 5], [3, 6], [4, 7], [5, 7], [6, 7]], start: 0, goal: 7 }, out: 3, why: 'The groups go 0 → 1 → 4 → 7, 0 → 2 → 5 → 7 and 0 → 3 → 6 → 7. If the second one went over 6 instead of 5, the third would be stuck.' },
    { in: { n: 7, paths: [[5, 0], [5, 1], [0, 3], [1, 3], [3, 4], [4, 6], [4, 2], [6, 2]], start: 5, goal: 2 }, out: 1, why: 'Two paths leave the start and two arrive at the goal. But everybody has to go from 3 to 4, and there is only one path.' },
    { in: { n: 6, paths: [[3, 0], [3, 1], [0, 2], [1, 2], [2, 4], [4, 5], [2, 5]], start: 3, goal: 5 }, out: 2, why: 'Both groups come through 2. They arrive and leave on different paths, so that is allowed.' },
  ],
  hidden: [
    { name: 'A single path', in: { n: 2, paths: [[1, 0]], start: 1, goal: 0 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'No paths at all', in: { n: 3, paths: [], start: 0, goal: 2 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'The last path points the wrong way', in: { n: 4, paths: [[0, 1], [1, 2], [3, 2]], start: 0, goal: 3 }, breaks: 'Code that walks the paths in both directions.', catches: ['Walks the paths in both directions'] },
    { name: 'A loop on the way', in: { n: 5, paths: [[0, 1], [1, 2], [2, 3], [3, 1], [2, 4]], start: 0, goal: 4 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Three at both ends, two in the middle', in: { n: 9, paths: [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4], [4, 5], [4, 6], [5, 8], [5, 7], [7, 8], [6, 8]], start: 0, goal: 8 }, breaks: 'Code that looks only at the paths at the start and at the goal.', catches: ['Looks only at the paths at the start and at the goal', 'Lets only one group through each place'] },
    { name: 'The shortest way blocks two others', in: { n: 8, paths: [[0, 1], [1, 2], [2, 7], [0, 3], [3, 4], [4, 2], [1, 5], [5, 6], [6, 7]], start: 0, goal: 7 }, breaks: 'Code that takes the paths of each group out for good.', catches: ['Takes the paths of each group out for good'] },
    { name: 'Two groups have to give way', in: { n: 9, paths: [[0, 1], [0, 2], [0, 3], [1, 5], [1, 4], [2, 6], [2, 5], [3, 6], [4, 8], [5, 8], [6, 8]], start: 0, goal: 8 }, breaks: 'Code that takes the paths of each group out for good.', catches: ['Takes the paths of each group out for good'] },
    { name: 'Paths that lead back to the start', in: { n: 6, paths: [[2, 0], [0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 4]], start: 2, goal: 4 }, breaks: 'Code that looks only at the paths at the start and at the goal.', catches: ['Looks only at the paths at the start and at the goal'] },
    { name: 'A path that leads towards you', in: { n: 6, paths: [[0, 1], [0, 2], [2, 3], [3, 1], [3, 4], [3, 5], [5, 4]], start: 0, goal: 4 }, breaks: 'Code that walks the paths in both directions, or that looks only at the paths at the start and at the goal.', catches: ['Looks only at the paths at the start and at the goal', 'Walks the paths in both directions'] },
    { name: 'Straight on and around', in: { n: 5, paths: [[0, 4], [0, 1], [1, 4], [0, 2], [2, 4], [0, 3], [3, 4]], start: 0, goal: 4 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Send one group after the other, try all ways” runs out of time here.', catches: ['try-all-ways', 'Lets only one group through each place', 'Walks the paths in both directions'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Code that lets only one group through each place.', catches: ['Lets only one group through each place'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 8), names = r.shuffle(upTo(size)), chosen = new Map(), most = n ? Math.min(10 * n, 10000, (n * (n - 1)) >> 2) : Math.min(11, (size * (size - 1)) / 2)
    const add = (a, b) => { if (a !== b && a >= 0 && b >= 0 && a < size && b < size) chosen.set(Math.min(a, b) * size + Math.max(a, b), [names[a], names[b]]) }
    if (n) for (let i = 0; i < n / 8; i++) { add(0, r.int(1, Math.floor(n / 3))); add(r.int(Math.floor(n / 2), n - 2), n - 1) }
    while (chosen.size < most) { if (!n && r.chance(0.12)) break; const a = r.int(0, size - 1), b = n ? a + r.int(1, Math.max(24, Math.ceil(n / 9))) : r.int(0, size - 1); if (r.chance(0.8) === a < b) add(a, b); else add(b, a) }
    return { n: size, paths: r.shuffle([...chosen.values()]), start: names[0], goal: names[size - 1] }
  },
  worst(n) {
    const wide = Math.max(1, Math.floor(Math.sqrt(n) / 2)), rings = Math.floor((n - 2) / wide), at = (r, i) => 1 + r * wide + i, paths = []
    for (let i = 0; i < wide; i++) paths.push([0, at(0, i)], [at(rings - 1, i), n - 1])
    for (let r = 0; r + 1 < rings; r++) for (let i = 0; i < wide; i++) for (const d of [0, 1, 3]) if (i + d < wide) paths.push([at(r, i), at(r + 1, i + d)])
    return { n, paths: rings < 1 ? [[0, n - 1]] : paths, start: 0, goal: n - 1 }
  },
  approaches: [{ code: { js: `
function mostGroups(n, paths, start, goal) {
  const touching = Array.from({ length: n }, () => []);
  paths.forEach(([a, b], r) => {
    touching[a].push(r);
    touching[b].push(r);
  });
  const foot = paths.map(([a]) => a);          // the place at which arrow r begins now
  let groups = 0;                              //@ begin

  for (;;) {
    const step = Array(n).fill(-1), next = Array(n).fill(0), line = [start];
    step[start] = 0;                           //@ count
    for (const a of line) {
      for (const r of touching[a]) {
        const b = paths[r][0] + paths[r][1] - a;
        if (foot[r] !== a || step[b] >= 0) continue;
        step[b] = step[a] + 1;                 //@ more
        line.push(b);
      }
    }
    if (step[goal] < 0) return groups;         //@ stuck end

    const walk = (place) => {
      if (place === goal) return true;
      while (next[place] < touching[place].length) {
        const r = touching[place][next[place]++];   //@ walk
        const there = paths[r][0] + paths[r][1] - place;
        if (foot[r] !== place || step[there] !== step[place] + 1 || !walk(there)) continue;   //@ walk
        foot[r] = there;                       //@ turn
        return true;
      }
      return false;
    };
    while (walk(start)) groups++;              //@ turn
  }
}
` } }],
}
