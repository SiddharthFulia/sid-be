// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const many = (x, word) => `${x} ${word}${x === 1 ? '' : 's'}`
function linksOf(tracks) {
  const links = range(0, tracks.length + 1).map(() => [])
  for (const [a, b] of tracks) { links[a]?.push(b); links[b]?.push(a) }
  return links
}
function search(links, start) {
  const up = links.map(() => -1), order = [start]
  up[start] = start
  for (const v of order) for (const x of links[v]) if (up[x] < 0) { up[x] = v; order.push(x) }
  return { up, order }
}
function ladder(n, short = false) {
  let m = 1
  while ((m + 1) * m / 2 + 3 * (m + 1) + 2 <= n) m++
  const tracks = range(0, m).map((i) => [i, i + 1]), grow = (from, length) => { let at = from; for (let k = 0; k < length; k++) { tracks.push([at, tracks.length + 1]); at = tracks.length } return at }
  const order = range(0, m).map((k) => (k % 2 ? m - (k + 1) / 2 : k / 2)), last = order.pop()
  order.forEach((place, k) => grow(place, k + 1 - (short && k === order.length - 1 ? 1 : 0)))
  const turn = grow(last, 1)
  grow(turn, m)
  grow(turn, n - 1 - tracks.length)
  return { tracks, front: 0, back: m }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'canTurnRound',
    takes: {
      tracks: { type: 'int[][]', label: 'Tracks', min: 0, max: 99999, least: 1, upTo: 99999, most: 13 },
      front: { type: 'int', label: 'Place of the engine', min: 0, max: 99999, most: 13 },
      back: { type: 'int', label: 'Place of the last waggon', min: 0, max: 99999, most: 13 },
    },
    gives: 'bool',
    valid({ tracks, front, back }) {
      const n = tracks.length + 1
      if (tracks.some((t) => t.length !== 2)) return 'Each track joins two places.'
      if (front >= n || back >= n || tracks.some((t) => t.some((v) => v >= n))) return `With ${many(n - 1, 'track')} there are only the places 0 to ${n - 1}.`
      if (front === back) return 'The engine and the last waggon stand at two different places.'
      if (search(linksOf(tracks), 0).order.length < n) return 'Some place cannot be reached, or the tracks form a ring.'
      return undefined
    },
  },
  examples: [
    { in: { tracks: [[4, 1], [1, 0], [4, 6], [6, 9], [6, 7], [7, 8], [5, 4], [5, 10], [10, 11], [11, 12], [2, 5], [3, 2], [13, 3]], front: 1, back: 9 }, out: true, why: 'The engine goes to 0, so the last waggon is at 6. Then the last waggon goes back to 8, and the engine is at 4. From there the train gets to place 5, where three arms are long enough to turn round.' },
    { in: { tracks: [[0, 1], [0, 2], [0, 3], [3, 4], [4, 7], [3, 5], [5, 6]], front: 1, back: 2 }, out: false, why: 'Place 3 has three arms of two tracks, as long as the train. But the train stands at 1, 0 and 2 with both ends at a dead end, so it cannot move at all.' },
    { in: { tracks: [[0, 1], [1, 2], [3, 1]], front: 0, back: 1 }, out: true, why: 'The train is one track long. Backwards to 2, forwards to 3, backwards to 0: now the engine is at 1 and the last waggon at 0.' },
  ],
  hidden: [
    { name: 'Only two places', in: { tracks: [[0, 1]], front: 1, back: 0 }, breaks: 'Expecting a fork somewhere. The train fills the only track and cannot move.' },
    { name: 'One line without a fork', in: { tracks: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], front: 2, back: 3 }, breaks: 'Asking only whether the ends reach every place of the way. They do, but on a line nobody can turn round.', catches: ['Only asks whether the ends get past each other'] },
    { name: 'Two long arms and a short one', in: { tracks: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 2]], front: 0, back: 2 }, breaks: 'Taking any fork with two long arms. The third one at place 2 is only one track long, and the train has two.', catches: ['Is content with two long arms'] },
    { name: 'Arms exactly as long as the train', in: { tracks: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]], front: 0, back: 2 }, breaks: 'Counting places instead of tracks. The train covers three places, but arms of two tracks are enough.', catches: ['Counts the places of the train, not its tracks', 'Gives up when the front cannot move'] },
    { name: 'The turning place lies under the train', in: { tracks: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]], front: 1, back: 3 }, breaks: 'Counting only arms that are free. Two of the three arms of place 2 are under the train now, but not for ever.', catches: ['Counts only arms that are free'] },
    { name: 'Turning takes several goes', in: ladder(20), breaks: 'Letting each end go into a branch only once. Here both the front and the back have to go in twice.', catches: ['Lets each end go in only once'] },
    { name: 'One branch is a track too short', in: ladder(14, true), breaks: 'Asking only whether there is a turning place. There is one, but the train does not get free: a side branch lacks one track.', catches: ['Only asks whether there is a turning place'] },
    { name: 'Largest size, front and back by turns', size: 100000, make: (r, n) => ladder(n), want: () => true, breaks: 'Going over all places of the way again after each move. The ends take turns hundreds of times.', catches: ['every-position', 'walk-from-every-place', 'Lets each end go in only once'] },
    { name: 'Largest size, one branch too short', size: 100000, make: (r, n) => ladder(n, true), want: ({ tracks }) => tracks.length < 8, breaks: 'Trying all positions of the train. It goes back and forth for a long time and still does not get free.', catches: ['every-position', 'walk-from-every-place', 'Only asks whether there is a turning place'] },
    { name: 'Largest size, one long line', size: 100000, make: (r, n) => ({ tracks: range(1, n).map((i) => [i - 1, i]), front: n >> 1, back: n - 1 }), want: () => false, breaks: 'A search that calls itself. It would be 100,000 calls deep.', catches: ['every-position', 'walk-from-every-place', 'Only asks whether the ends get past each other'] },
    { name: 'Largest size, all tracks at one place', size: 100000, make: (r, n) => ({ tracks: range(1, n).map((i) => [0, i]), front: n - 1, back: 1 }), want: () => false, breaks: 'Comparing the arms of a place in pairs, or measuring all arms again for each neighbour. Place 0 has 99,999 of them.', catches: ['walk-from-every-place'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Measuring the arms of each place by a walk of its own. The numbers of the places are mixed, so their order says nothing.', catches: ['every-position', 'walk-from-every-place'] },
  ],
  random(r, n = r.int(4, 10)) {
    const far = r.int(1, 4), up = range(0, n).map((i) => (i ? r.int(Math.max(0, i - far), i - 1) : 0)), names = r.shuffle(range(0, n))
    let a = r.int(1, n - 1), b = a
    for (let k = r.int(1, n > 10 ? 300 : 3); k > 0 && b; k--) b = up[b]
    if (r.chance(0.5)) [a, b] = [b, a]
    return { tracks: r.shuffle(range(1, n)).map((i) => (r.chance(0.5) ? [names[i], names[up[i]]] : [names[up[i]], names[i]])), front: names[a], back: names[b] }
  },
  worst(n) {
    const k = Math.floor(n / 6), h = n - 1 - 4 * k, tracks = range(1, h + 1).map((i) => [i - 1, i])
    for (const fork of [0, h]) for (let leg = 0; leg < k; leg++) { const a = tracks.length + 1; tracks.push([fork, a], [a, a + 1]) }
    return { tracks, front: h + 2, back: h }
  },
  approaches: [{ code: { js: `
function canTurnRound(tracks, front, back) {
  const n = tracks.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b] of tracks) {
    links[a].push(b);
    links[b].push(a);
  }
  const parent = Array(n).fill(-1), order = [back];       //@ way
  parent[back] = back;                                    //@ way
  for (const v of order) {                                //@ way
    for (const x of links[v]) {
      if (parent[x] >= 0) continue;
      parent[x] = v;
      order.push(x);
    }
  }
  const way = [front];                                    //@ way
  while (way[way.length - 1] !== back) way.push(parent[way[way.length - 1]]);  //@ way
  const m = way.length - 1, covered = new Set(way);       //@ way

  const [down, second, up, arms, side] = Array.from({ length: 5 }, () => Array(n).fill(0));
  for (let k = n - 1; k > 0; k--) {                       //@ inwards
    const v = order[k], p = parent[v], deep = down[v] + 1;  //@ inwards
    if (deep >= m) arms[p]++;                             //@ inwards
    if (deep > down[p]) {                                 //@ inwards
      second[p] = down[p];
      down[p] = deep;
    } else if (deep > second[p]) second[p] = deep;
    if (!covered.has(v)) side[p] = Math.max(side[p], side[v] + 1);  //@ inwards
  }
  for (let k = 1; k < n; k++) {                           //@ outwards
    const v = order[k], p = parent[v];                    //@ outwards
    const other = down[p] === down[v] + 1 ? second[p] : down[p];  //@ outwards
    up[v] = 1 + Math.max(up[p], other);                   //@ outwards
    if (up[v] >= m) arms[v]++;                            //@ outwards
  }
  if (!arms.some((count) => count >= 3)) return false;    //@ none

  let low = 0, high = m, i = 0, j = m;
  while (low < high) {
    if (i <= low) {                                       //@ front
      high = Math.min(high, i + m - side[way[i]]);        //@ front
      i++;                                                //@ front
    } else if (j >= high) {                               //@ back
      low = Math.max(low, j - m + side[way[j]]);          //@ back
      j--;                                                //@ back
    } else return false;                                  //@ stuck
  }
  return true;                                            //@ reached
}
` } }],
}
