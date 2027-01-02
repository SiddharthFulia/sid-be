// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function clumps(places, roads, ok = () => true) {
  const up = upTo(places), top = (x) => { while (up[x] !== x) x = up[x]; return x }
  roads.forEach(([a, b], i) => { if (ok(i)) up[top(a)] = top(b) })
  return up.map((_, x) => top(x))
}
const whole = (places, roads, ok) => new Set(clumps(places, roads, ok)).size === 1
function map(places, roads, tones = {}, tone = {}) {
  const many = new Map()
  for (const [a, b] of roads) { const key = `${Math.min(a, b)} ${Math.max(a, b)}`; many.set(key, (many.get(key) ?? 0) + 1) }
  return { nodes: upTo(places).map(String), edges: [...many].map(([key, k]) => [...key.split(' ').map(Number), ...(k > 1 ? [k] : [])]), pos: upTo(places).map((i) => [1 - Math.cos((2 * Math.PI * i) / places), 1 - Math.sin((2 * Math.PI * i) / places)]), paths: Object.fromEntries(Object.entries(tones).filter(([, l]) => l.length).map(([t, l]) => [t, l.map((e) => [...roads[e]])])), tone }
}
const name = (roads, e) => `${roads[e][0]}-${roads[e][1]}`
function byRank({ places, roads }) {
  if (!whole(places, roads)) return -1
  const P = 1000003, mix = (x) => { let h = (x * 7919 + 104729) % P; for (let i = 0; i < 4; i++) h = (h * h + 12345 + x) % P; return h || 1 }
  const power = (a, k) => { let r = 1; for (; k; k >>= 1) { if (k & 1) r = (r * a) % P; a = (a * a) % P } return r }
  const rows = roads.map(([a, b], i) => { const row = Array(2 * places).fill(0), u = mix(2 * i + 1), v = mix(2 * i + 2); row[a] = u; row[b] = P - u; row[places + a] = v; row[places + b] = P - v; return row })
  let rank = 0
  for (let c = 0; c < 2 * places; c++) {
    const at = rows.findIndex((r, i) => i >= rank && r[c])
    if (at < 0) continue
    ;[rows[at], rows[rank]] = [rows[rank], rows[at]]
    const own = rows[rank], back = power(own[c], P - 2)
    for (let i = rank + 1; i < rows.length; i++) if (rows[i][c]) { const f = (rows[i][c] * back) % P; for (let k = c; k < own.length; k++) rows[i][k] = (rows[i][k] + (P - f) * own[k]) % P }
    rank++
  }
  return 2 * (places - 1) - rank
}
const mixed = (r, places, roads) => { const to = r.shuffle(upTo(places)); return { places, roads: r.shuffle(roads).map(([a, b]) => (r.chance(0.5) ? [to[a], to[b]] : [to[b], to[a]])) } }
export default {
  level: 'very hard',
  sections: ['advanced-graphs', 'greedy'],
  call: {
    name: 'roadsInAdvance',
    takes: {
      places: { type: 'int', label: 'Number of places', min: 1, max: 100, most: 9 },
      roads: { type: 'int[][]', label: 'Dirt roads', min: 0, max: 99, least: 0, upTo: 400, most: 10 },
    },
    gives: 'int',
    valid: ({ places, roads }) => (roads.some((r) => r.length !== 2 || r[0] >= places || r[1] >= places || r[0] === r[1]) ? 'Each road joins two different places that exist.' : undefined),
  },
  examples: [
    { in: { places: 5, roads: [[0, 2], [4, 0], [0, 1], [3, 0], [3, 1], [1, 2], [3, 2]] }, out: 1, why: 'Only the road 4-0 leads to place 4. The closer would dig it up at once, so it has to be paved before. Among the places 0 to 3 the builder then has a good answer to everything.' },
    { in: { places: 4, roads: [[0, 2], [2, 0], [0, 2], [2, 1], [1, 3], [3, 2]] }, out: 1, why: 'Three of the six roads join 0 and 2, and one of them is of no use. The ring 1, 2, 3 is too weak: if the closer digs up 2-1 and the builder paves 1-3, then 3-2 is closed as well. One road of this ring has to be paved before.' },
    { in: { places: 4, roads: [[1, 0], [3, 2], [0, 1], [2, 3]] }, out: -1, why: 'No road leads from 0 and 1 to 2 and 3.' },
  ],
  hidden: [
    { name: 'A single place', in: { places: 1, roads: [] }, breaks: 'Returning -1 because there is no road. A single place is connected with itself, so nothing has to be paved.', catches: ['Gives up when there are few roads'] },
    { name: 'Two roads side by side', in: { places: 2, roads: [[1, 0], [0, 1]] }, breaks: 'Taking both for the same road. If one is closed, the other one is still there.', catches: ['Takes roads side by side as one'] },
    { name: 'A ring of five', in: { places: 5, roads: [[0, 3], [3, 1], [1, 4], [4, 2], [2, 0]] }, breaks: 'Looking only for roads without a way round. Here each road has one, but the closer gets two or three of the five.', catches: ['Counts roads without a way round'] },
    { name: 'Enough roads in one corner', in: { places: 5, roads: [[0, 1], [1, 0], [0, 1], [0, 1], [1, 2], [2, 3], [3, 4], [4, 1]] }, breaks: 'Counting roads alone. Eight would do for five places, but four of them join the same two.', catches: ['Counts the roads only'] },
    { name: 'The wrong road first', in: { places: 5, roads: [[1, 3], [1, 0], [1, 4], [1, 2], [0, 4], [4, 2], [0, 2], [3, 0]] }, breaks: 'Filling the first network and giving the rest to the second one. A star in the first one leaves a circle for the second.', catches: ['Fills one network, then the other'] },
    { name: 'The builder would need the first move', in: { places: 3, roads: [[2, 0], [0, 1], [1, 2]] }, breaks: 'Mixing up who begins. If the builder began, the ring of three would be safe without any help.', catches: ['Lets the builder begin'] },
    { name: 'A place with a single road', in: { places: 4, roads: [[3, 1], [1, 3], [1, 0], [3, 0], [0, 2]] }, breaks: 'Believing that strong neighbours help. The one road to place 2 is closed at once if it is not paved.', catches: ['Lets the builder begin'] },
    { name: 'A place without a road', in: { places: 4, roads: [[0, 1], [1, 3], [3, 0], [0, 3], [1, 0]] }, breaks: 'Returning how many roads are missing. Place 2 has none that could be paved, so the answer is -1.', catches: ['Does not see that the map falls apart'] },
    { name: 'Three roads have to move', in: { places: 5, roads: [[1, 2], [0, 4], [2, 3], [4, 3], [0, 1], [3, 0], [1, 3], [3, 2]] }, breaks: 'Giving up when one exchange is not enough. The last road fits only after three others have changed sides.', catches: ['Exchanges only one road'] },
    { name: 'A long exchange and a weak place', in: { places: 6, roads: [[0, 1], [4, 5], [4, 1], [0, 2], [0, 5], [2, 3], [0, 4], [3, 1], [5, 4]] }, breaks: 'Paving one road too many, because the networks could hold one more. A single road is missing here.', catches: ['Exchanges only one road'] },
    { name: 'Two rings without a way between them', in: { places: 6, roads: [[0, 2], [2, 4], [4, 0], [1, 3], [3, 5], [5, 1], [0, 2], [1, 3]] }, breaks: 'Looking only for places without a road. Every place has two or more here, and still half of them are out of reach.', catches: ['Does not see that the map falls apart'] },
    {
      name: 'Ring of strong villages', size: 100,
      make: (r, n) => { const k = Math.max(1, Math.floor(n / 5)), roads = upTo(k).flatMap((g) => upTo(5).flatMap((i) => upTo(i).map((j) => [5 * g + i, 5 * g + j]))); for (let g = 0; g < k && k > 1; g++) roads.push([5 * g, 5 * ((g + 1) % k) + 1]); return mixed(r, 5 * k, roads) },
      want: () => 18, breaks: 'Counting roads alone. There are 220 for 100 places, more than the 198 that two networks need. But the 20 villages are joined by 20 single roads, where 38 would be needed.', catches: ['play-everything', 'divide-the-places', 'Counts the roads only', 'Counts roads without a way round'],
    },
    { name: 'Most places, one large ring', size: 100, make: (r, n) => mixed(r, n, upTo(n).map((i) => [i, (i + 1) % n])), want: () => 98, breaks: 'Trying how many roads are needed, one set after the other. Here the answer is 98 of 100.', catches: ['play-everything', 'divide-the-places', 'Counts roads without a way round'] },
    { name: 'Most roads, by chance', size: 100, make: 'random', want: byRank, breaks: 'Exchanging only one road. In a large map the chains of exchanges are often longer.', catches: ['play-everything', 'divide-the-places', 'Fills one network, then the other', 'Exchanges only one road'] },
    { name: 'Two long lines hidden among 400 roads', size: 100, make: 'worst', want: () => 0, breaks: 'Stopping one short. Two lines through all places are hidden here, and the 202 other roads help only ten places. The first network must not just take what comes first.', catches: ['play-everything', 'divide-the-places', 'Fills one network, then the other'] },
  ],
  random: (r, n) => {
    const places = n ?? r.int(1, 6), roads = [], add = (a, b) => { if (a !== b) roads.push(r.chance(0.5) ? [a, b] : [b, a]) }
    if (n) { for (let v = 1; v < n; v++) add(v, r.int(Math.max(0, v - 9), v - 1)); while (roads.length < Math.min(400, 2 * n - 6)) { const a = r.int(0, n - 1); add(a, r.int(0, n - 1)) } return mixed(r, n, roads) }
    if (r.chance(0.85)) for (let v = 1; v < places; v++) add(v, r.int(0, v - 1))
    for (let more = places > 1 ? r.int(0, 8 - roads.length) : 0; more > 0; more--) { const a = r.int(0, places - 1); add(a, r.chance(0.3) ? (a + 1) % places : r.int(0, places - 1)) }
    return { places, roads: r.shuffle(roads) }
  },
  worst: (n) => {
    const places = Math.min(100, Math.max(2, n)), step = upTo(places).map((i) => (i % 2 ? places - 1 - (i >> 1) : i >> 1)), line = upTo(places - 1).map((i) => [i, i + 1])
    const roads = [...line.slice(0, places >> 1), ...line.map((_, i) => [step[i], step[i + 1]]), ...line.slice(places >> 1)], near = Math.min(9, places - 1), from = places - 1 - near
    while (roads.length < 4 * places) roads.push([from + (roads.length % near), from + (roads.length % near) + 1])
    return { places, roads }
  },
  approaches: [{ code: { js: `
function roadsInAdvance(places, roads) {
  const net = new Array(roads.length).fill(0);   // 0: in none, else network 1 or 2
  const up = [], deep = [];                      // both networks, hung up at their tops
  const hang = (t) => {
    const ways = Array.from({ length: places }, () => []);
    roads.forEach((road, i) => {
      if (net[i] === t) for (const x of road) ways[x].push(i);
    });
    up[t] = new Array(places).fill(-1);
    deep[t] = new Array(places).fill(-1);
    for (let top = 0; top < places; top++) {
      if (deep[t][top] >= 0) continue;
      deep[t][top] = 0;
      const todo = [top];
      for (const x of todo) {
        for (const i of ways[x]) {
          const y = roads[i][0] + roads[i][1] - x;
          if (deep[t][y] < 0) { up[t][y] = i; deep[t][y] = deep[t][x] + 1; todo.push(y); }
        }
      }
    }
  };
  const circle = (t, a, b) => {   // roads from a to b, null if not joined
    const out = [];
    while (a !== b) {
      if (deep[t][a] < deep[t][b]) [a, b] = [b, a];
      const i = up[t][a];
      if (i < 0) return null;
      out.push(i);
      a = roads[i][0] + roads[i][1] - a;
    }
    return out;
  };
  const add = (e) => {
    const cause = new Map([[e, -1]]), queue = [e];
    for (const x of queue) {
      for (const t of [1, 2]) {
        if (t === net[x]) continue;
        const ring = circle(t, roads[x][0], roads[x][1]);   //@ circle
        if (!ring) {                                 //@ fits
          for (let y = x, to = t; y >= 0; y = cause.get(y)) {
            const old = net[y];
            net[y] = to;                             //@ move
            to = old;
          }
          return true;
        }
        for (const y of ring) if (!cause.has(y)) { cause.set(y, x); queue.push(y); }
      }
    }
    return false;                                    //@ useless
  };
  let used = 0;                                      //@ empty
  hang(1);
  hang(2);
  for (let e = 0; e < roads.length; e++) {
    if (add(e)) { used++; hang(1); hang(2); }
  }
  const top = Array.from({ length: places }, (_, x) => x);
  const find = (x) => { while (top[x] !== x) x = top[x]; return x; };
  for (const [a, b] of roads) top[find(a)] = find(b);
  if (top.some((_, x) => find(x) !== find(0))) return -1;   //@ apart
  return 2 * (places - 1) - used;                    //@ end
}
` } }],
}
