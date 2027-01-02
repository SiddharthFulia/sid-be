// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[3, 5, 8], [0, 1, 1], [2, 4, 5], [1, 2, 3], [2, 3, 2], [4, 5, 5], [2, 0, 3], [3, 4, 5]]
function island(r, n, m, { row = false, price, shuffled = true }) {
  const name = shuffled ? r.shuffle(range(0, n)) : range(0, n), roads = range(1, n).map((v) => [name[row ? v - 1 : r.int(0, v - 1)], name[v], price(v)])
  while (roads.length < m) { const a = r.int(0, n - 1); roads.push([a, (a + r.int(1, n - 1)) % n, price(roads.length)]) }
  return { n, roads: r.shuffle(roads) }
}
const half = (m) => Math.max(3, m >> 1)
export default {
  level: 'hard',
  sections: ['advanced-graphs'],
  call: {
    name: 'labelRoads',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 100000, most: 7 },
      roads: { type: 'int[][]', label: 'Roads (two villages, cost)', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 9 },
    },
    gives: 'string[]',
    valid({ n, roads }) {
      const group = range(0, n), find = (v) => { while (group[v] !== v) v = group[v] = group[group[v]]; return v }
      let groups = n
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two villages and a cost, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no village ${Math.max(road[0], road[1])}. With ${n} villages the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from village ${road[0]} to itself.`
        if (road[2] < 1) return 'Paving a road costs at least 1.'
        const a = find(road[0]), b = find(road[1])
        if (a !== b) { group[a] = b; groups-- }
      }
      if (groups > 1) return 'The roads have to connect all villages.'
    },
  },
  examples: [
    { in: { n: 6, roads: FIRST }, out: ['never', 'must', 'may', 'may', 'must', 'must', 'may', 'may'], why: 'The cheapest choice costs 1 + 2 + 3 + 5 + 5 = 16. To get to village 2 either 1-2 or 2-0 will do, both for 3. In the same way 2-4 and 3-4 can replace each other. 4-5 also costs 5, but nothing as cheap leads to village 5.' },
    { in: { n: 4, roads: [[1, 2, 4], [0, 1, 4], [0, 2, 4], [3, 1, 4]] }, out: ['may', 'may', 'may', 'must'], why: 'Any two of the first three roads connect 0, 1 and 2, so each of them is left out in one choice. Village 3 has a single road, and all choices need it. The same cost alone decides nothing.' },
    { in: { n: 4, roads: [[0, 1, 9], [1, 2, 9], [1, 3, 9]] }, out: ['must', 'must', 'must'], why: 'There is only one choice, all three. That they cost the same does not matter.' },
  ],
  hidden: [
    { name: 'One village', in: { n: 1, roads: [] }, breaks: 'Going wrong without any road. The answer is an empty list.' },
    { name: 'Two roads between the same villages', in: { n: 3, roads: [[0, 1, 7], [1, 2, 3], [1, 0, 7]] }, breaks: 'Calling both roads a must because nothing else leads to village 0. Each of them has a twin.', catches: ['Skips every road between the same two groups', 'Takes one cheapest choice for the only one'] },
    { name: 'Groups, not villages', in: { n: 4, roads: [[0, 1, 2], [2, 3, 2], [0, 2, 6], [1, 3, 6]] }, breaks: 'Looking for a ring among roads of the same cost only. 0-2 and 1-3 share no village, but both join the same two groups.', catches: ['Forgets that cheaper roads join villages', 'Skips every road between the same two groups'] },
    { name: 'The same cost, far apart', in: { n: 5, roads: [[0, 1, 4], [3, 4, 4], [1, 2, 2], [2, 3, 2]] }, breaks: 'Saying may because another road costs the same. 0-1 and 3-4 cannot stand in for each other.', catches: ['Says may when another road costs the same'] },
    { name: 'A dearer way round', in: { n: 3, roads: [[0, 1, 2], [1, 2, 3], [2, 0, 9]] }, breaks: 'Saying may because there is another way round. It would cost 9, and no cheapest choice pays that.', catches: ['Says may when there is any way round'] },
    { name: 'Three that are equal', in: { n: 4, roads: [[2, 0, 5], [0, 1, 1], [1, 2, 5], [3, 2, 8], [0, 2, 5]] }, breaks: 'Going through equal roads one by one. The third finds its villages joined by the first, and still it may be taken.', catches: ['Goes through equal roads one by one'] },
    { name: 'Two rings share a road', in: { n: 4, roads: [[0, 1, 3], [1, 2, 3], [0, 2, 3], [2, 3, 3], [1, 3, 3]] }, breaks: 'Losing a ring whose roads were passed before. All five roads can be replaced.', catches: ['Goes through equal roads one by one'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Two searches for each of 100,000 roads. With 100 different costs the cheaper ones soon join most of the villages.', catches: ['two-searches'] },
    { name: 'Largest size, one ring', size: 100000, make: (r, m) => { const name = r.shuffle(range(0, m)); return { n: m, roads: r.shuffle(range(0, m).map((v) => [name[v], name[(v + 1) % m], 6])) } }, want: ({ roads }) => roads.map(() => 'may'), breaks: 'Walking all the way round for each road. The ring has 100,000 villages, and every road on it can be left out.', catches: ['two-searches'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, m) => { const n = Math.max(5, m); return { n, roads: [...range(1, n).map((v) => [v - 1, v, v === 1 ? 1 : 1000000]), [n - 1, 0, 1000000000]].slice(0, Math.max(m, n)) } }, want: ({ roads }) => roads.map((x) => (x[2] === 1000000000 ? 'never' : 'must')), breaks: 'A function that calls itself from village to village. The row is 100,000 long, too deep for most languages.', catches: ['two-searches'] },
    { name: 'Largest size, all rings on one road', size: 100000, make: (r, m) => { const n = half(m); return { n, roads: [...range(1, n).map((v) => [v - 1, v, 5]), ...range(0, m - n + 1).map((i) => [i % 2 ? 0 : 1, n - 1, 5])] } }, want: ({ n, roads }) => roads.map(() => 'may'), breaks: 'Walking each ring anew. 50,000 rings lead along the same long row, and after the first one all is known.', catches: ['two-searches'] },
  ],
  random(r, n) {
    if (n) return island(r, half(n), Math.max(n, half(n) - 1), { price: () => r.int(1, 100) })
    const size = r.int(2, 6), most = r.pick([2, 3, 5]), alike = ([a, b], [x, y]) => a + b === x + y && a * b === x * y
    const { roads } = island(r, size, r.int(size - 1, 9), { price: () => r.int(1, most) })
    return { n: size, roads: roads.filter((x, i) => roads.slice(0, i).filter((y) => alike(x, y)).length < 2) }
  },
  worst: (m) => ({ n: m, roads: range(0, m).map((v) => [v, (v + 1) % m, 6]) }),
  approaches: [{ code: { js: `
function find(link, v) {
  while (link[v] !== v) v = link[v] = link[link[v]];
  return v;
}

function labelRoads(n, roads) {
  const order = roads.map((_, t) => t).sort((x, y) => roads[x][2] - roads[y][2]);
  const answer = roads.map(() => 'never');
  const group = Array.from({ length: n }, (_, v) => v), top = [...group];
  const near = group.map(() => []);
  for (const t of order) {                           //@ build
    const a = roads[t][0], b = roads[t][1];          //@ build
    if (find(group, a) === find(group, b)) continue; //@ build
    group[find(group, a)] = find(group, b);
    answer[t] = 'must';
    near[a].push([b, t]);
    near[b].push([a, t]);
  }

  const up = Array(n).fill(0), by = Array(n).fill(-1), depth = Array(n).fill(0);
  const lower = roads.map(() => -1), todo = [0];     //@ hang
  for (const v of todo) {                            //@ hang
    for (const [w, t] of near[v]) {
      if (t === by[v]) continue;
      up[w] = v;
      by[w] = t;
      depth[w] = depth[v] + 1;
      lower[t] = w;
      todo.push(w);
    }
  }

  for (let i = 0; i < order.length;) {
    const price = roads[order[i]][2], same = [], rings = [];
    while (i < order.length && roads[order[i]][2] === price) same.push(order[i++]);
    for (const t of same) {
      const a = find(top, roads[t][0]), b = find(top, roads[t][1]);
      if (lower[t] < 0 && a !== b) rings.push(t);    //@ look
    }
    for (const t of rings) {
      answer[t] = 'may';                             //@ may
      let a = find(top, roads[t][0]), b = find(top, roads[t][1]);      //@ may
      while (a !== b) {
        if (depth[a] < depth[b]) [a, b] = [b, a];
        answer[by[a]] = 'may';                       //@ climb
        top[a] = up[a];                              //@ climb
        a = find(top, a);                            //@ climb
      }
    }
    for (const t of same) {
      if (lower[t] >= 0) top[lower[t]] = up[lower[t]];         //@ melt
    }
  }
  return answer;                                     //@ end
}
` } }],
}
