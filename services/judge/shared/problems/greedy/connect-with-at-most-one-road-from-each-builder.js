// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function fromTheOtherEnd({ n, roads }) {
  const chosen = new Set()
  const groups = (without) => { const g = range(0, n), top = (x) => { while (g[x] !== x) x = g[x]; return x }; for (const i of chosen) if (i !== without) g[top(roads[i][0])] = top(roads[i][1]); return g.map((_, x) => top(x)) }
  for (;;) {
    const all = groups(-1), before = new Map(), queue = []
    roads.forEach(([a, b], i) => { if (all[a] !== all[b]) { before.set(i, -1); queue.push(i) } })
    let end = -1
    for (const x of queue) {
      const y = [...chosen].find((i) => roads[i][2] === roads[x][2])
      if (y === undefined) { end = x; break }
      if (before.has(y)) continue
      before.set(y, x)
      const g = groups(y)
      roads.forEach(([a, b], z) => { if (!chosen.has(z) && !before.has(z) && g[a] !== g[b]) { before.set(z, y); queue.push(z) } })
    }
    if (end < 0) return chosen.size
    for (let i = end; i >= 0; i = before.get(i)) if (chosen.has(i)) chosen.delete(i); else chosen.add(i)
  }
}
const offers = (r, m, villages, builders) => range(0, m).map(() => { const a = r.int(0, villages - 1), b = r.int(0, villages - 2); return [a, b >= a ? b + 1 : b, r.int(0, builders - 1)] })
function longChain(r, n) {
  const k = Math.max(1, Math.min(48, (n - 1) >> 1)), at = r.shuffle(range(0, k + 2)), road = (i, b) => (r.chance(0.5) ? [at[i], at[i + 1], b] : [at[i + 1], at[i], b])
  return { n: k + 2, roads: [...range(1, k + 1).map((b) => road(b - 1, b)), ...r.shuffle(range(1, k + 1)).map((b) => road(b, b)), road(0, 0)] }
}
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'advanced-graphs'],
  call: {
    name: 'mostRoads',
    takes: {
      n: { type: 'int', label: 'Villages', min: 1, max: 50, most: 7 },
      roads: { type: 'int[][]', label: 'Offers: a, b and the builder', min: 0, max: 49, least: 0, upTo: 250, most: 8 },
    },
    gives: 'int',
    valid({ n, roads }) {
      const odd = roads.find((x) => x.length !== 3 || x[0] >= n || x[1] >= n || x[0] === x[1])
      if (odd) return `[${odd.join(', ')}] is no offer. Write two different villages from 0 to ${n - 1} and the number of a builder.`
    },
  },
  examples: [
    { in: { n: 6, roads: [[2, 5, 3], [0, 1, 0], [3, 1, 0], [2, 4, 1], [4, 1, 1], [0, 4, 2], [2, 0, 4]] }, out: 5, why: 'Builder 0 lays 3-1, builder 1 lays 4-1, and the builders 2, 3 and 4 lay the only road each of them offers. Then all six villages are connected.' },
    { in: { n: 4, roads: [[0, 1, 0], [1, 0, 1], [2, 3, 2], [1, 2, 2]] }, out: 2, why: 'The first two offers join the same villages, and the other two come from the same builder. So one of each pair is the most.' },
    { in: { n: 1, roads: [] }, out: 0, why: 'One village needs no road, and nobody offers one.' },
  ],
  hidden: [
    { name: 'Stuck one short', in: { n: 3, roads: [[1, 0, 3], [2, 1, 3], [1, 0, 1]] }, breaks: 'Accepting the offers as they come. After 1-0 from builder 3 nothing fits, but with 2-1 from it there is room for builder 1.', catches: ['Accepts whatever still fits'] },
    { name: 'One step aside', in: { n: 3, roads: [[0, 1, 3], [1, 0, 3], [1, 2, 3], [1, 0, 0]] }, breaks: 'Taking one road back and then the first one that fits. It is the same road from the same builder again.', catches: ['Takes back one road only'] },
    { name: 'A rare builder in the way', in: { n: 3, roads: [[1, 0, 1], [0, 1, 0], [2, 0, 1], [1, 0, 0]] }, breaks: 'Serving those with the fewest offers first. Both builders have two, and the order in the list decides.', catches: ['Builders with few offers first'] },
    { name: 'Two limits at once', in: { n: 4, roads: [[0, 2, 5], [2, 3, 2], [1, 0, 2], [0, 2, 1]] }, breaks: 'Counting builders and villages apart. Three builders and three roads for four villages, and still only two offers go together.', catches: ['The smaller one of two limits'] },
    { name: 'A chain too long', in: { n: 4, roads: [[0, 3, 4], [2, 0, 2], [2, 3, 1], [3, 0, 3], [3, 2, 4], [2, 1, 2]] }, breaks: 'Any chain of exchanges and not a shortest one. The roads of a longer one can close a circle together, and then four are counted for four villages.', catches: ['Any chain of exchanges will do'] },
    { name: 'All from the same one', in: { n: 5, roads: [[0, 1, 7], [1, 2, 7], [2, 3, 7], [3, 4, 7]] }, breaks: 'Looking at the circles only. There is none, but all four offers are from builder 7.' },
    { name: 'The same offer again', in: { n: 2, roads: [[0, 1, 4], [1, 0, 4], [0, 1, 9], [1, 0, 0]] }, breaks: 'Taking two roads between the same villages for different ones. Two of them are a circle already.' },
    { name: 'Two valleys', in: { n: 7, roads: [[0, 1, 0], [1, 2, 1], [0, 2, 2], [4, 5, 0], [5, 6, 1], [4, 6, 3]] }, breaks: 'Expecting that everything gets connected. No offer leads from one valley to the other, and nobody asks for village 3.' },
    { name: 'A few dozen offers', size: 70, make: (r, n) => ({ n: 24, roads: offers(r, n, 24, 24) }), want: fromTheOtherEnd, breaks: 'Trying all choices. With some three offers from each of 24 builders there are far too many.', catches: ['every-choice'] },
    { name: 'One chain through all villages', size: 97, make: longChain, want: ({ n }) => n - 1, breaks: 'Short chains only. For the last road 48 builders have to change theirs, one after the other.', catches: ['every-choice', 'Accepts whatever still fits', 'Takes back one road only'] },
    { name: 'Largest size, by chance', size: 250, make: (r, n) => ({ n: 50, roads: offers(r, n, 50, 50) }), want: fromTheOtherEnd, breaks: 'Going through all choices, or a search that visits the same road again and again.', catches: ['every-choice'] },
    { name: 'Largest size, many in one corner', size: 250, make: (r, n) => ({ n: 50, roads: r.shuffle([...offers(r, n - (n >> 2), 16, 50), ...offers(r, n >> 2, 50, 12)]) }), want: fromTheOtherEnd, breaks: 'Filling up the small corner first. Most offers lie between 16 villages, and there they close circles soon.', catches: ['every-choice'] },
  ],
  random(r, n = r.int(0, 8)) {
    if (n > 8) { const v = Math.min(50, Math.max(3, n >> 2)); return { n: v, roads: offers(r, n, v, v) } }
    const v = r.int(2, 6)
    return { n: v, roads: offers(r, n, v, r.int(1, 6)) }
  },
  worst: (n) => { const v = Math.min(50, Math.max(3, n >> 2)); return { n: v, roads: range(0, n).map((i) => { const a = (i * 7) % v; return [a, (a + 1 + ((i * 13) % (v - 1))) % v, (i * 5) % v] }) } },
  approaches: [{ code: { js: `
function mostRoads(n, roads) {
  const offers = new Map(), mine = new Map();          //@ begin
  roads.forEach(([, , builder], i) => {
    if (!offers.has(builder)) offers.set(builder, []);
    offers.get(builder).push(i);
  });
  while (true) {
    const near = Array.from({ length: n }, () => []);
    for (const i of mine.values()) {
      const [a, b] = roads[i];
      near[a].push([b, i]);
      near[b].push([a, i]);
    }
    const before = new Map(), queue = [];              //@ start
    roads.forEach((road, i) => {                       //@ start
      if (!mine.has(road[2])) {
        before.set(i, -1);
        queue.push(i);
      }
    });
    let last = -1;                                     //@ start
    for (const x of queue) {
      const circle = way(near, roads[x][0], roads[x][1]);   //@ look
      if (circle === null) {
        last = x;                                      //@ fits
        break;
      }
      for (const y of circle) {                        //@ circle
        for (const z of offers.get(roads[y][2])) {     //@ circle
          if (z !== y && !before.has(z)) {
            before.set(z, x);                          //@ wait
            queue.push(z);                             //@ wait
          }
        }
      }
    }
    if (last < 0) return mine.size;                    //@ end
    while (last >= 0) {                                //@ swap
      mine.set(roads[last][2], last);                  //@ swap
      last = before.get(last);                         //@ swap
    }
  }
}

function way(near, a, b) {
  const came = new Map([[a, [a, -1]]]), todo = [a];
  for (const v of todo) {
    for (const [w, i] of near[v]) {
      if (came.has(w)) continue;
      came.set(w, [v, i]);
      todo.push(w);
    }
  }
  if (!came.has(b)) return null;
  const found = [];
  while (b !== a) {
    const [v, i] = came.get(b);
    found.push(i);
    b = v;
  }
  return found;
}
` } }],
}
