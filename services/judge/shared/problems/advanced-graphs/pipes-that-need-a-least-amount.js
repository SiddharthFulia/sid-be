// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function surplus(points, pipes, x) {
  const over = Array(points).fill(0)
  pipes.forEach(([a, b], i) => { over[a] -= x[i]; over[b] += x[i] })
  return over
}
function rings(r, places, count, top = 20000, slack = 9000) {
  const runs = []
  while (runs.length < count) {
    const left = count - runs.length, long = Math.min(r.int(2, 7), places.length, left)
    if (left < 2) break
    // Not a single pipe may be left over in the end, so such a circle is one longer
    const at = r.shuffle(places).slice(0, left - long === 1 ? long + 1 : long), x = r.int(0, top)
    at.forEach((p, i) => runs.push([p, at[(i + 1) % at.length], x]))
  }
  return { points: places.length, pipes: r.shuffle(runs).map(([a, b, x]) => [a, b, Math.max(0, x - r.int(0, slack)), x + r.int(0, slack)]) }
}
function layers(r, n) {
  const wide = Math.max(1, n >> 3), deep = Math.floor(n / wide), mix = r.shuffle(upTo(n)), at = (k, i) => mix[k * wide + i]
  const pipes = upTo(deep - 1).flatMap((k) => upTo(wide).flatMap((i) => upTo(wide).map((j) => [at(k, i), at(k + 1, j), 0, 1])))
  return { points: n, pipes: r.shuffle([...pipes, ...upTo(wide).map((i) => [at(deep - 1, i), at(0, i), wide, wide])]) }
}
function twoParts(r, n) {
  const mix = r.shuffle(upTo(n)), half = n >> 1, left = mix.slice(0, half), right = mix.slice(half)
  const across = upTo(Math.min(20, n)).map(() => [r.pick(left), r.pick(right), 0, r.int(1, 40000)]), sum = across.reduce((s, p) => s + p[3], 0)
  return { points: n, pipes: r.shuffle([...rings(r, left, 12 * n).pipes, ...rings(r, right, 12 * n).pipes, ...across, [right[0], left[0], sum + 1, 1000000]]) }
}
function manyParts(r, n) {
  const parts = upTo(Math.max(1, n >> 2)).map((k) => [[0, 1, 1, 3], [0, 2, 0, 1], [2, 3, 0, 1], [1, 3, 0, 1], [3, 0, 2, 2]].map(([a, b, x, y]) => [4 * k + a, 4 * k + b, x, y]))
  return { points: Math.max(4, n), pipes: r.shuffle(parts).flat() }
}
function circle(n) {
  return { points: n, pipes: upTo(n).map((i) => [i, (i + 1) % n, i < n - 1 ? 0 : 1000000, 1000000]) }
}
function hub(n) {
  const other = (i) => 1 + (i % (n - 1))
  return { points: n, pipes: [...upTo(2500).map((i) => [other(i), 0, 1000000, 1000000]), ...upTo(2500).map((i) => [0, other(i), 0, 1000000])] }
}
export default {
  level: 'very hard',
  sections: ['graph-search'],
  call: {
    name: 'litresPerPipe',
    takes: {
      points: { type: 'int', label: 'Points', min: 2, max: 200, most: 6 },
      pipes: { type: 'int[][]', label: 'Pipes: from, to, least, most', min: 0, max: 1000000, least: 1, upTo: 5000, most: 9 },
    },
    gives: 'int[]',
    valid({ points, pipes }) {
      for (const p of pipes) {
        if (p.length !== 4) return 'Each pipe needs four numbers, such as [0, 1, 2, 5].'
        if (p[0] >= points || p[1] >= points) return `There is no point ${Math.max(p[0], p[1])}. The last one is ${points - 1}.`
        if (p[0] === p[1]) return 'A pipe has to lead to another point.'
        if (p[2] > p[3]) return 'The least amount cannot be above the largest one.'
      }
    },
  },
  same(got, want, { points, pipes }) {
    if (!Array.isArray(got) || got.length !== want.length) return false
    if (!want.length) return true
    return got.every((x, i) => Number.isInteger(x) && x >= pipes[i][2] && x <= pipes[i][3]) && surplus(points, pipes, got).every((x) => x === 0)
  },
  examples: [
    { in: { points: 5, pipes: [[4, 2, 0, 3], [3, 4, 2, 3], [3, 2, 0, 2], [1, 0, 3, 4], [2, 0, 2, 4], [3, 1, 2, 3], [0, 3, 4, 5]] }, out: [2, 2, 0, 3, 2, 3, 5], why: 'At point 3, for example, 5 litres arrive from point 0. From there 2 go to point 4, 0 to point 2 and 3 to point 1.' },
    { in: { points: 3, pipes: [[0, 1, 3, 5], [1, 2, 1, 2], [2, 0, 0, 4]] }, out: [], why: 'At least 3 litres arrive at point 1, but only 2 can leave it.' },
    { in: { points: 3, pipes: [[0, 1, 1, 2], [0, 1, 3, 6], [1, 2, 5, 6], [2, 0, 0, 9]] }, out: [2, 3, 5, 5], why: 'Two pipes lead from 0 to 1, and together they carry what runs on from 1 to 2. `[1, 5, 6, 6]` is right as well.' },
  ],
  hidden: [
    { name: 'Nothing has to run', in: { points: 4, pipes: [[0, 1, 0, 3], [2, 1, 0, 2]] }, breaks: 'Taking a list of zeros for “impossible”. Here 0 litres everywhere is the only right answer.' },
    { name: 'A single pipe', in: { points: 2, pipes: [[1, 0, 1, 5]] }, breaks: 'Water that arrives somewhere and never comes back. One pipe alone can only stay empty, and this one may not.', catches: ['Does not notice that something is left'] },
    { name: 'A dead end', in: { points: 3, pipes: [[0, 1, 1, 4], [1, 0, 1, 4], [1, 2, 1, 1]] }, breaks: 'Looking only at the two limits. One litre has to run to point 2, and from there nothing leads on.', catches: ['Does not notice that something is left', 'Looks only at the largest amounts'] },
    { name: 'Two pipes side by side', in: { points: 3, pipes: [[1, 0, 2, 2], [0, 2, 6, 8], [2, 1, 0, 9], [1, 0, 1, 4]] }, breaks: 'Keeping one pipe for every two points in a table. The next one between the same points wipes out the first.', catches: ['Keeps one pipe for each two points'] },
    { name: 'A pipe in each direction', in: { points: 3, pipes: [[0, 1, 2, 5], [1, 0, 0, 1], [1, 2, 0, 3], [2, 0, 0, 3]] }, breaks: 'Mixing up a pipe with the one that runs back. Both are there, and each has limits of its own.', catches: ['Gives up when the least amounts do not fit'] },
    { name: 'Somebody has to give way', in: { points: 4, pipes: [[0, 1, 1, 3], [0, 2, 0, 1], [2, 3, 0, 1], [1, 3, 0, 1], [3, 0, 2, 2]] }, breaks: 'Never taking anything back. Whoever first sends water along 0, 1 and 3 blocks the only way for point 1, and has to give way through point 2.', catches: ['Never takes anything back'] },
    { name: 'Giving way has an end', in: { points: 4, pipes: [[0, 1, 2, 2], [1, 2, 1, 3], [2, 0, 0, 1], [1, 3, 0, 2], [3, 0, 1, 2]] }, breaks: 'Taking back more than is allowed. From 1 to 2 at least one litre has to go on running.', catches: ['Gives up when the least amounts do not fit', 'Takes back more than allowed'] },
    { name: 'Too narrow for a whole group', in: { points: 5, pipes: [[0, 1, 3, 5], [1, 2, 0, 9], [2, 1, 0, 9], [2, 3, 0, 1], [1, 3, 0, 1], [3, 4, 0, 9], [4, 0, 0, 9]] }, breaks: 'Checking each point for itself. Points 1 and 2 both look fine, but together they take in 3 and can pass on only 2.', catches: ['Does not notice that something is left', 'Looks only at the largest amounts'] },
    { name: 'Middle size, by chance', size: 40, make: 'random', breaks: 'Trying amounts pipe by pipe. With 1,000 pipes that never comes to an end.', catches: ['try-every-amount', 'Looks only at the largest amounts'] },
    { name: 'Largest size, by chance', size: 200, make: 'random', breaks: 'Trying amounts pipe by pipe, or keeping only one of several pipes between the same points.', catches: ['try-every-amount', 'Keeps one pipe for each two points'] },
    { name: 'Largest size, room for one litre each', size: 200, make: (r, n) => layers(r, n), breaks: 'Searching the whole house for every litre without stopping at the goal. Hundreds of searches are needed here.', catches: ['try-every-amount', 'Gives up when the least amounts do not fit'] },
    { name: 'Largest size, one litre too much', size: 200, make: (r, n) => twoParts(r, n), want: () => [], breaks: 'Finding the one place that does not fit only by trying. One litre too much comes into one half of the house.', catches: ['try-every-amount', 'Does not notice that something is left'] },
    { name: 'Largest size, many small circles', size: 200, make: (r, n) => manyParts(r, n), breaks: 'Following the water from one point only. The heating has 50 parts that do not touch, and in each of them somebody has to give way.', catches: ['Never takes anything back', 'Takes back more than allowed'] },
    { name: 'Largest amounts, all through one point', size: 200, make: (r, n) => hub(n), want: ({ pipes }) => pipes.map(() => 1000000), breaks: 'Counting what is left at a point in 32 bits, or sending one litre at a time. 2.5 billion litres arrive at point 0 and have to leave it again.', catches: ['try-every-amount', 'Gives up when the least amounts do not fit'] },
    { name: 'Largest amounts, one long circle', size: 200, make: (r, n) => circle(n), want: ({ pipes }) => pipes.map(() => 1000000), breaks: 'Sending one litre at a time. A million litres have to go round the whole house.', catches: ['try-every-amount', 'Looks only at the largest amounts'] },
  ],
  random(r, n) {
    if (n) return rings(r, upTo(n), 25 * n)
    // The picture has room for two pipes between the same points, not for more
    const points = r.int(2, 5), few = (pipes) => pipes.filter(([a, b], i) => pipes.slice(0, i).filter((p) => p.slice(0, 2).sort().join() === [a, b].sort().join()).length < 2)
    if (r.int(0, 2)) return { points, pipes: few(rings(r, upTo(points), r.int(2, 7), 3, 2).pipes) }
    return { points, pipes: few(r.list(r.int(1, 7), () => { const [a, b] = r.shuffle(upTo(points)), least = r.int(0, 2); return [a, b, least, least + r.int(0, 3)] })) }
  },
  worst: (n) => circle(n),
  approaches: [{ code: { js: `
function litresPerPipe(points, pipes) {
  const out = Array.from({ length: points }, () => []), over = Array(points).fill(0);
  const to = [], room = [];                    // line 2 * i is pipe i, 2 * i + 1 goes against it
  for (const [a, b, least, most] of pipes) {
    out[a].push(to.length);
    out[b].push(to.length + 1);
    to.push(b, a);
    room.push(most - least, 0);
    over[a] -= least;                          //@ least
    over[b] += least;                          //@ least
  }

  function find(start) {
    const came = Array(points).fill(-1), queue = [start];
    came[start] = -2;
    for (const p of queue) {
      if (over[p] < 0) return { goal: p, came };
      for (const e of out[p]) {
        if (room[e] === 0 || came[to[e]] !== -1) continue;   //@ find
        came[to[e]] = e;                       //@ find
        queue.push(to[e]);
      }
    }
    return { goal: -1, came };
  }

  for (let start = 0; start < points; start++) {
    while (over[start] > 0) {
      const { goal, came } = find(start);
      if (goal < 0) return [];                 //@ stuck
      const way = [];
      for (let p = goal; p !== start; p = to[came[p] ^ 1]) way.push(came[p]);
      const amount = Math.min(over[start], -over[goal], ...way.map((e) => room[e]));
      over[start] -= amount;                   //@ send
      over[goal] += amount;                    //@ send
      for (const e of way) {
        room[e] -= amount;                     //@ send
        room[e ^ 1] += amount;                 //@ send
      }
    }
  }
  return pipes.map(([, , least], i) => least + room[2 * i + 1]);   //@ end
}
` } }],
}
