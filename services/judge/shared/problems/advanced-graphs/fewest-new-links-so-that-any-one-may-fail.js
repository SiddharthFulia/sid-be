// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const some = (k, one, more = `${one}s`) => `${k === 1 ? 'one' : k} ${k === 1 ? one : more}`
function mixed(r, n, pairs) {
  const at = r.shuffle(upTo(n))
  return { stops: n, tracks: r.shuffle(pairs.map(([a, b]) => (r.chance(0.5) ? [at[a], at[b]] : [at[b], at[a]]))) }
}
function town(r, n, parts, count) {
  const cuts = new Set([0]), pairs = [], part = Array(n).fill(0)
  for (let i = 0; i < parts; i++) cuts.add(r.int(0, n - 1))
  for (let i = 1, from = 0; i < n; i++) { if (cuts.has(i)) from = i; else pairs.push([i, r.int(Math.max(from, i - 40), i - 1)]); part[i] = from }
  const wild = Math.max(1, n >> 1)
  while (pairs.length < count) { const a = r.int(0, wild), b = Math.min(n - 1, a + r.int(1, 9)); if (a < b && part[a] === part[b]) pairs.push([a, b]); else pairs.push([0, Math.min(1, n - 1)]) }
  return mixed(r, n, pairs)
}
export default {
  level: 'hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'fewestNewTracks',
    takes: {
      stops: { type: 'int', label: 'Stops', min: 1, max: 100000, most: 8 },
      tracks: { type: 'int[][]', label: 'Pieces of track', min: 0, max: 99999, least: 0, upTo: 200000, most: 10 },
    },
    gives: 'int',
    valid({ stops, tracks }) {
      if (tracks.some((t) => t.length !== 2)) return 'Each piece of track needs two stops, such as [0, 3].'
      for (const [a, b] of tracks) {
        if (a >= stops || b >= stops) return `There is no stop ${Math.max(a, b)}. With ${stops} ${stops === 1 ? 'stop' : 'stops'} the last one is ${stops - 1}.`
        if (a === b) return 'A piece of track has to join two different stops.'
      }
    },
  },
  examples: [
    { in: { stops: 7, tracks: [[3, 5], [1, 0], [5, 2], [0, 3], [4, 2], [6, 3], [5, 0], [2, 4]] }, out: 2, why: 'Without 1–0, without 6–3 and without 5–2 somebody is cut off. Two new pieces are enough for all three, for example 1–2 and 6–4. One is not.' },
    { in: { stops: 6, tracks: [[3, 0], [1, 4], [5, 1]] }, out: 3, why: 'There are three parts, and stop 2 is one of them. New pieces 0–2, 2–4 and 5–3 make one large ring.' },
    { in: { stops: 4, tracks: [[2, 0], [1, 2], [3, 1], [0, 3]] }, out: 0, why: 'The town is a ring already. Whichever piece is closed, trams go round the other way.' },
  ],
  hidden: [
    { name: 'A single stop', in: { stops: 1, tracks: [] }, breaks: 'Code that always lays at least one piece. There is no second stop to be cut off from.', catches: ['Forgets that it may be safe already'] },
    { name: 'Two stops, no track', in: { stops: 2, tracks: [] }, breaks: 'Joining the two stops once. That single piece will be closed as well, so it takes two.', catches: ['Lets a part that stands alone need one piece'] },
    { name: 'Two stops, one piece', in: { stops: 2, tracks: [[1, 0]] }, breaks: 'Saying that it is impossible or already done. A second piece right beside the first one is allowed.' },
    { name: 'Two stops, two pieces', in: { stops: 2, tracks: [[1, 0], [0, 1]] }, breaks: 'Taking two pieces between the same stops for one. Here the second one is the detour.', catches: ['Takes two pieces side by side for one', 'Forgets that it may be safe already'] },
    { name: 'Three arms, two of them double', in: { stops: 4, tracks: [[2, 1], [1, 0], [1, 2], [3, 1], [0, 1]] }, breaks: 'Skipping the stop you came from instead of the piece. Then all three arms look weak, but only the one to 3 is.', catches: ['Takes two pieces side by side for one'] },
    { name: 'Five arms from one stop', in: { stops: 6, tracks: [[2, 0], [2, 1], [3, 2], [2, 4], [5, 2]] }, breaks: 'Rounding down. Five loose ends need three new pieces, and one of these helps only a single end.', catches: ['Rounds down', 'One new piece for each weak one'] },
    { name: 'Two rings with a line between', in: { stops: 8, tracks: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 6], [4, 6], [7, 3]] }, breaks: 'Looking only at stops with a single piece. The two rings are loose ends as well, though each stop in them has two.', catches: ['Looks only at stops with a single piece', 'Rounds down'] },
    { name: 'Two rings that share a stop', in: { stops: 5, tracks: [[3, 0], [0, 1], [1, 3], [1, 4], [4, 2], [2, 1]] }, breaks: 'Worrying about stop 1, through which all ways lead. Only pieces of track are closed, never a stop.', catches: ['Forgets that it may be safe already'] },
    { name: 'Three pairs of stops', in: { stops: 6, tracks: [[0, 4], [1, 3], [5, 2]] }, breaks: 'First joining the parts somehow and then counting the ends. If the new pieces begin at loose ends, three make one ring.', catches: ['Joins the parts first, then counts the ends', 'One new piece for each weak one'] },
    { name: 'A ring and a lonely stop', in: { stops: 4, tracks: [[1, 3], [3, 0], [0, 1]] }, breaks: 'Counting loose ends only. Both parts have none, and yet two pieces have to be laid between them.', catches: ['Lets a part that stands alone need one piece', 'Joins the parts first, then counts the ends'] },
    { name: 'Middle size, by chance', size: 400, make: (r, n) => town(r, n, n >> 3, Math.floor(1.2 * n)), breaks: 'Trying sets of new pieces. There are 79,800 pairs of stops, and dozens of pieces are needed.', catches: ['try-all-sets', 'Looks only at stops with a single piece', 'Joins the parts first, then counts the ends'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'A search for each piece of track. There are 200,000 of them, and most searches go through thousands of stops.', catches: ['try-all-sets', 'close-each-piece', 'One new piece for each weak one'] },
    { name: 'Largest size, one ring', size: 100000, make: (r, n) => mixed(r, n, upTo(n).map((i) => [i, (i + 1) % n])), want: () => 0, breaks: 'A search for each piece. The detour always leads round the whole ring, over 99,999 pieces.', catches: ['try-all-sets', 'close-each-piece', 'Forgets that it may be safe already'] },
    { name: 'Largest size, one line', size: 100000, make: (r, n) => mixed(r, n, upTo(n - 1).map((i) => [i, i + 1])), want: () => 1, breaks: 'A walk that calls itself: it gets up to 100,000 calls deep. And a search for each piece goes through half the line.', catches: ['try-all-sets', 'close-each-piece', 'One new piece for each weak one'] },
    { name: 'Largest size, no track at all', size: 100000, make: (r, n) => ({ stops: n, tracks: [] }), want: ({ stops }) => stops, breaks: 'Starting a whole search with new lists for every part. There are 100,000 parts, each of one stop.', catches: ['try-all-sets', 'Lets a part that stands alone need one piece', 'Joins the parts first, then counts the ends'] },
  ],
  random(r, n) {
    if (n) return town(r, n, n >> 6, 2 * n)
    const stops = r.int(1, 7), tracks = []
    for (let i = 1; i < stops; i++) if (!r.chance(0.2)) tracks.push([i, r.int(Math.max(0, i - 3), i - 1)])
    if (stops > 1) for (let k = r.int(0, 3); k > 0; k--) { const a = r.int(0, stops - 1), b = r.int(0, stops - 2); tracks.push([a, b < a ? b : b + 1]) }
    return { stops, tracks: r.shuffle(tracks) }
  },
  worst: (n) => ({ stops: n, tracks: upTo(n).map((i) => [i, (i + 1) % n]) }),
  approaches: [{ code: { js: `
function fewestNewTracks(stops, tracks) {
  const near = Array.from({ length: stops }, () => []);
  tracks.forEach(([a, b], i) => {
    near[a].push([b, i]);
    near[b].push([a, i]);
  });
  const up = Array(stops).fill(-1), depth = Array(stops).fill(-1);
  const extra = Array(tracks.length).fill(true);
  for (let start = 0; start < stops; start++) {
    if (depth[start] >= 0) continue;
    const todo = [start];                          //@ walk
    depth[start] = 0;                              //@ walk
    for (const x of todo) {
      for (const [y, i] of near[x]) {
        if (depth[y] >= 0) continue;
        up[y] = x;                                 //@ new
        depth[y] = depth[x] + 1;                   //@ new
        extra[i] = false;                          //@ new
        todo.push(y);                              //@ new
      }
    }
  }

  const top = Array.from({ length: stops }, (_, x) => x);
  function find(x) {
    while (top[x] !== x) x = top[x] = top[top[x]];
    return x;
  }

  for (let i = 0; i < tracks.length; i++) {
    if (!extra[i]) continue;
    let a = find(tracks[i][0]), b = find(tracks[i][1]);   //@ extra
    while (a !== b) {
      if (depth[a] < depth[b]) [a, b] = [b, a];
      top[a] = up[a];                              //@ melt
      a = find(a);                                 //@ melt
    }
  }

  const ways = Array(stops).fill(0);
  let points = 0, lacks = 0;
  for (let x = 0; x < stops; x++) {
    if (top[x] !== x) continue;
    points++;
    if (up[x] < 0) continue;
    ways[x]++;                                     //@ count
    ways[find(up[x])]++;                           //@ count
  }
  if (points === 1) return 0;                      //@ safe
  for (let x = 0; x < stops; x++) {
    if (top[x] === x) lacks += Math.max(0, 2 - ways[x]);   //@ lacks
  }
  return Math.ceil(lacks / 2);                     //@ end
}
` } }],
}
