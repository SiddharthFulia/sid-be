// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const nearOf = (n, tunnels) => { const near = upTo(n).map(() => []); tunnels.forEach(([a, b], i) => { near[a].push([b, i]); near[b].push([a, i]) }); return near }
function deepWalk(n, tunnels) {
  const near = nearOf(n, tunnels), place = Array(n).fill(-1), before = Array(n).fill(-1), over = Array(n).fill(-1), order = [], stack = [[0, -1, -1]]
  while (stack.length) {
    const [x, from, i] = stack.pop()
    if (place[x] >= 0) continue
    place[x] = order.length
    order.push(x)
    before[x] = from
    over[x] = i
    for (const [y, j] of near[x]) if (place[y] < 0) stack.push([y, x, j])
  }
  const start = Array(n).fill(0), rest = []
  tunnels.forEach(([a, b], i) => { if (over[a] === i || over[b] === i) return; const [up, low] = place[a] < place[b] ? [a, b] : [b, a]; rest.push([low, up]); start[low]++; start[up]-- })
  const detours = [...start]
  for (let k = n - 1; k > 0; k--) detours[before[order[k]]] += detours[order[k]]
  const critical = Array(tunnels.length).fill(false)
  for (let k = 1; k < n; k++) if (detours[order[k]] === 0) critical[over[order[k]]] = true
  return { near, order, before, over, rest, start, detours, critical }
}
const leftAfter = (n, tunnels, pair) => deepWalk(n, [...tunnels, pair]).critical.filter(Boolean).length
export default {
  level: 'hard',
  sections: ['tree-techniques'],
  call: {
    name: 'bestTunnel',
    takes: {
      modules: { type: 'int', label: 'Modules', min: 2, max: 5000, most: 9 },
      tunnels: { type: 'int[][]', label: 'Tunnels between modules', min: 0, max: 4999, least: 1, upTo: 10000, most: 12 },
    },
    gives: 'int[]',
    valid({ modules: n, tunnels }) {
      if (tunnels.some((t) => t.length !== 2)) return 'Each tunnel needs two modules, such as [0, 3].'
      const far = tunnels.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no module ${far}. With ${n} modules the last one is ${n - 1}.`
      if (tunnels.some(([a, b]) => a === b)) return 'A tunnel has to join two different modules.'
      if (new Set(tunnels.map(([a, b]) => Math.min(a, b) * n + Math.max(a, b))).size < tunnels.length) return 'Name each tunnel only once.'
      const near = nearOf(n, tunnels), seen = new Set([0])
      for (const x of seen) for (const [y] of near[x]) seen.add(y)
      if (seen.size < n) return `All modules have to be connected. There is no way from 0 to ${upTo(n).find((x) => !seen.has(x))}.`
    },
  },
  same: (got, want, { modules: n, tunnels }) => Array.isArray(got) && got.length === 2 && got.every((x) => Number.isInteger(x) && x >= 0 && x < n) && got[0] !== got[1] && leftAfter(n, tunnels, got) === leftAfter(n, tunnels, want),
  examples: [
    { in: { modules: 8, tunnels: [[2, 5], [7, 0], [5, 7], [4, 6], [0, 3], [2, 4], [7, 2], [5, 1]] }, out: [6, 3], why: 'Five tunnels are critical now. With a new one between 6 and 3 only 5–1 is left. No other pair leaves so few.' },
    { in: { modules: 9, tunnels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [6, 7], [8, 1]] }, out: [7, 8], why: 'The new tunnel gives a detour to 0–6, 6–7 and 8–1. Between 7 and 3 the way is longer, but only two of its tunnels are critical.' },
    { in: { modules: 2, tunnels: [[1, 0]] }, out: [0, 1], why: 'A second tunnel beside the first one. If one is hit, the other is still there.' },
    { in: { modules: 4, tunnels: [[0, 2], [2, 1], [1, 3], [3, 0]] }, out: [0, 1], why: 'All lie on a circle, so nothing is critical. Any two modules are right.' },
  ],
  hidden: [
    { name: 'Three modules in a line', in: { modules: 3, tunnels: [[1, 0], [2, 1]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A star', in: { modules: 6, tunnels: [[3, 0], [3, 1], [3, 2], [3, 4], [3, 5]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A line with the numbers mixed', in: { modules: 7, tunnels: [[4, 0], [0, 6], [6, 2], [2, 5], [5, 1], [1, 3]] }, breaks: 'Code that walks only once and builds from module 0.', catches: ['Walks only once and builds from module 0'] },
    { name: 'A circle with one arm', in: { modules: 6, tunnels: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two circles and a line between them', in: { modules: 8, tunnels: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [6, 7]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Far apart, but not over critical ones', in: { modules: 8, tunnels: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6], [6, 7]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Two circles that share a tunnel', in: { modules: 8, tunnels: [[3, 6], [1, 3], [4, 1], [5, 4], [0, 5], [7, 5], [2, 7], [6, 5], [6, 7]] }, breaks: 'Code that joins the two modules that are the most tunnels apart.', catches: ['Joins the two modules that are the most tunnels apart'] },
    { name: 'One circle and nothing else', in: { modules: 5, tunnels: [[2, 0], [0, 4], [4, 1], [1, 3], [3, 2]] }, breaks: 'Code that stays where it is if nothing is critical.', catches: ['Stays where it is if nothing is critical'] },
    { name: 'Everybody joined to everybody', in: { modules: 4, tunnels: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] }, breaks: 'Code that stays where it is if nothing is critical.', catches: ['Stays where it is if nothing is critical'] },
    { name: 'Module 0 in the middle of the best way', in: { modules: 7, tunnels: [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5], [3, 6]] }, breaks: 'Code that walks only once and builds from module 0.', catches: ['Walks only once and builds from module 0'] },
    { name: 'A circle of four with two arms', in: { modules: 6, tunnels: [[1, 2], [4, 1], [4, 3], [5, 3], [3, 2], [2, 0]] }, breaks: 'Code that joins the two modules that are the most tunnels apart.', catches: ['Joins the two modules that are the most tunnels apart'] },
    { name: 'Random, size 5,000', size: 5000, make: 'random', breaks: 'Ways that are right but too slow. “Build every possible tunnel and count” and “Count the critical ones on every way” run out of time here.', catches: ['build-every-tunnel', 'count-from-every-module', 'Joins two modules with a single tunnel each'] },
    { name: 'Hardest, size 5,000', size: 5000, make: 'worst', breaks: '“Build every possible tunnel and count” and “Count the critical ones on every way” run out of time here in some languages.', catches: ['build-every-tunnel', 'count-from-every-module: python', 'Joins two modules with a single tunnel each'], near: ['count-from-every-module: js, java, cpp'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 8), mix = r.shuffle(upTo(size)), tunnels = [], seen = new Set(), most = n ? 2 * n : 12
    const add = (i, j) => { const a = mix[i], b = mix[j], key = Math.min(a, b) * size + Math.max(a, b); if (a !== b && !seen.has(key) && tunnels.length < most) { seen.add(key); tunnels.push(r.chance(0.5) ? [a, b] : [b, a]) } }
    // A tree with short or long arms, and some more tunnels between neighbours in it
    const back = n ? r.pick([2, 5, n]) : r.pick([1, 3, 8])
    for (let i = 1; i < size; i++) add(i, r.int(Math.max(0, i - back), i - 1))
    const wide = n ? r.pick([3, 10]) : 4
    for (let k = n ? r.int(0, Math.floor(n / wide)) : r.int(0, 2); k > 0; k--) { const i = r.int(0, size - 1); add(i, Math.min(size - 1, i + r.int(1, wide))) }
    return { modules: size, tunnels: r.shuffle(tunnels) }
  },
  worst(n) {
    const tunnels = upTo(n - 1).map((i) => [i, i + 1]), from = n - Math.ceil(n / 4)
    for (let far = 2; from + far < n && tunnels.length < 2 * n; far++) for (let i = from; i + far < n && tunnels.length < 2 * n; i++) tunnels.push([i, i + far])
    return { modules: n, tunnels }
  },
  approaches: [{ code: { js: `
function bestTunnel(modules, tunnels) {
  const near = Array.from({ length: modules }, () => []);
  tunnels.forEach(([a, b], number) => {
    near[a].push([b, number]);
    near[b].push([a, number]);
  });

  const order = [], place = Array(modules).fill(-1);
  const before = Array(modules).fill(-1), over = Array(modules).fill(-1);
  const stack = [[0, -1, -1]];
  while (stack.length > 0) {
    const [module, cameFrom, number] = stack.pop();
    if (place[module] >= 0) continue;
    place[module] = order.length;
    order.push(module);                        //@ deep
    before[module] = cameFrom;
    over[module] = number;
    for (const [other, way] of near[module]) {
      if (place[other] < 0) stack.push([other, module, way]);
    }
  }

  const detours = Array(modules).fill(0);
  tunnels.forEach(([a, b], number) => {
    if (over[a] === number || over[b] === number) return;
    const [upper, lower] = place[a] < place[b] ? [a, b] : [b, a];
    detours[lower]++;                          //@ left
    detours[upper]--;                          //@ left
  });

  const critical = Array(tunnels.length).fill(false);
  for (let i = modules - 1; i > 0; i--) {
    const module = order[i];
    if (detours[module] === 0) critical[over[module]] = true;
    detours[before[module]] += detours[module];   //@ sum
  }

  function farthest(start) {
    const count = Array(modules).fill(-1), todo = [start];
    let far = start;
    count[start] = 0;
    for (const module of todo) {
      if (count[module] >= count[far]) far = module;   //@ far
      for (const [other, number] of near[module]) {
        if (count[other] >= 0) continue;
        count[other] = count[module] + (critical[number] ? 1 : 0);   //@ walk
        todo.push(other);
      }
    }
    return far;
  }

  const a = farthest(0), b = farthest(a);
  return [a, b];                               //@ end
}
` } }],
}
