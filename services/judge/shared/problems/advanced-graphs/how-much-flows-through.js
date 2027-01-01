// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  call: {
    name: 'mostWater',
    takes: {
      n: { type: 'int', label: 'Junctions', min: 2, max: 500, most: 7 },
      pipes: { type: 'int[][]', label: 'Pipes (from, to, limit)', min: 0, max: 1000, least: 0, upTo: 5000, most: 10 },
      spring: { type: 'int', label: 'Spring', min: 0, max: 499, most: 6 },
      village: { type: 'int', label: 'Village', min: 0, max: 499, most: 6 },
    },
    gives: 'int',
    valid({ n, pipes, spring, village }) {
      if (pipes.some((p) => p.length !== 3)) return 'Each pipe needs two junctions and a limit, such as [0, 3, 5].'
      if (pipes.some(([a, b]) => a === b)) return 'A pipe has to lead to another junction.'
      const far = [...pipes.flatMap(([a, b]) => [a, b]), spring, village].find((x) => x >= n)
      if (far !== undefined) return `There is no junction ${far}. With ${n} junctions the last one is ${n - 1}.`
      if (pipes.some((p) => p[2] < 1)) return 'A pipe has to let through at least 1 litre.'
      if (spring === village) return 'Spring and village have to be two different junctions.'
      if (new Set(pipes.map(([a, b]) => a * n + b)).size < pipes.length) return 'There may be only one pipe from one junction to the same other one.'
    },
  },
  examples: [
    { in: { n: 6, pipes: [[2, 0, 4], [0, 1, 3], [2, 5, 3], [0, 3, 2], [5, 1, 3], [1, 4, 3], [3, 4, 3]], spring: 2, village: 4 }, out: 5, why: '2 litres run over 0 and 3, and 3 litres over 5 and 1. More is impossible: all water has to go through 0 → 3 or 1 → 4, and these take 2 and 3.' },
    { in: { n: 3, pipes: [[1, 0, 7], [0, 2, 5], [1, 2, 4]], spring: 1, village: 2 }, out: 9, why: '5 litres go over 0, because the second pipe is narrower than the first, and 4 go directly.' },
    { in: { n: 4, pipes: [[0, 1, 6], [2, 1, 3], [2, 3, 8]], spring: 0, village: 3 }, out: 0, why: 'Water gets as far as 1, but the pipe between 1 and 2 leads in the wrong direction.' },
  ],
  hidden: [
    { name: 'No pipes', in: { n: 2, pipes: [], spring: 0, village: 1 }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A single pipe', in: { n: 2, pipes: [[1, 0, 8]], spring: 1, village: 0 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One narrow place for all', in: { n: 6, pipes: [[0, 1, 9], [0, 2, 9], [1, 3, 9], [2, 3, 9], [3, 4, 4], [4, 5, 20]], spring: 0, village: 5 }, breaks: 'Code that compares only what leaves the spring and what enters the village.', catches: ['Compares only what leaves the spring and what enters the village'] },
    { name: 'A narrow pipe leads across', in: { n: 4, pipes: [[0, 1, 50], [0, 2, 50], [1, 2, 1], [1, 3, 50], [2, 3, 50]], spring: 0, village: 3 }, breaks: 'Code that never takes anything back.', catches: ['Never takes anything back', 'Uses only the widest single way'] },
    { name: 'Water in a circle does not help', in: { n: 5, pipes: [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 1, 5], [2, 4, 3]], spring: 0, village: 4 }, breaks: '“And” where “or” is meant, or the other way round, in the one condition that matters here.' },
    { name: 'Two decisions have to be taken back', in: { n: 7, pipes: [[0, 1, 1], [1, 2, 1], [2, 6, 1], [0, 3, 1], [3, 2, 1], [1, 4, 1], [4, 5, 1], [5, 6, 1]], spring: 0, village: 6 }, breaks: 'Code that uses every pipe for one way only.', catches: ['Never takes anything back', 'Uses only the widest single way', 'Uses every pipe for one way only'] },
    { name: 'Pipes in both directions', in: { n: 4, pipes: [[0, 1, 3], [0, 2, 2], [1, 2, 4], [2, 1, 4], [1, 3, 1], [2, 3, 6]], spring: 0, village: 3 }, breaks: 'Code that uses only the widest single way.', catches: ['Uses only the widest single way', 'Uses every pipe for one way only'] },
    { name: 'More comes in than goes out', in: { n: 5, pipes: [[4, 0, 6], [4, 1, 7], [4, 2, 5], [0, 3, 2], [1, 3, 3], [2, 3, 4]], spring: 4, village: 3 }, breaks: 'Code that uses only the widest single way.', catches: ['Uses only the widest single way'] },
    { name: 'Random, size 500', size: 500, make: 'random', breaks: 'Code that uses every pipe for one way only, or that uses only the widest single way.', catches: ['Uses only the widest single way', 'Uses every pipe for one way only'] },
    { name: 'Hardest, size 500', size: 500, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Send water along any way with room” runs out of time here in Python.', catches: ['any-way-with-room: python', 'Never takes anything back', 'Compares only what leaves the spring and what enters the village', 'Uses only the widest single way', 'Uses every pipe for one way only'], near: ['any-way-with-room: js, java, cpp'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 7), pipes = new Map(), mix = r.shuffle(upTo(size))
    const add = (a, b, limit) => { if (a !== b) pipes.set(a * size + b, [mix[a], mix[b], limit]) }
    if (n) {
      const reach = Math.ceil(n / 12) + 12
      while (pipes.size < Math.min(10 * n, (n * (n - 1)) / 2)) { const a = r.int(0, n - 1); add(a, Math.min(n - 1, Math.max(0, a + r.int(-2, reach))), r.int(1, 1000)) }
    } else {
      for (let tries = r.int(size, 10); tries > 0; tries--) { const a = r.int(0, size - 1), b = r.int(0, size - 1); add(r.chance(0.8) ? Math.min(a, b) : a, r.chance(0.8) ? Math.max(a, b) : b, r.int(1, 9)) }
    }
    return { n: size, pipes: r.shuffle([...pipes.values()]), spring: mix[0], village: mix[size - 1] }
  },
  worst(n) {
    const wide = Math.max(1, Math.floor(Math.sqrt(n - 2))), rows = Math.max(1, Math.floor((n - 2) / wide)), pipes = [], at = (i, k) => 1 + i * wide + k
    for (let k = 0; k < wide; k++) {
      pipes.push([0, at(0, k), 1000], [at(rows - 1, k), n - 1, 1000])
      for (let i = 0; i + 1 < rows; i++) for (let s = 0; s < Math.min(wide, 8); s++) pipes.push([at(i, k), at(i + 1, (k + s) % wide), 1 + ((i * 131 + k * 37 + s * 71) % 300)])
    }
    return { n, pipes, spring: 0, village: n - 1 }
  },
  approaches: [{ code: { js: `
function mostWater(n, pipes, spring, village) {
  const out = Array.from({ length: n }, () => []);
  const to = [], room = [];
  for (const [a, b, limit] of pipes) {
    for (const [start, end, free] of [[a, b, limit], [b, a, 0]]) {
      out[start].push(to.length);
      to.push(end);
      room.push(free);
    }
  }
  let level, turn, total = 0;

  function push(at, amount) {
    if (at === village) return amount;
    for (; turn[at] < out[at].length; turn[at]++) {   //@ push
      const e = out[at][turn[at]];
      if (room[e] === 0 || level[to[e]] !== level[at] + 1) continue;   //@ push
      const sent = push(to[e], Math.min(amount, room[e]));   //@ push
      if (sent > 0) {
        room[e] -= sent;                       //@ send
        room[e ^ 1] += sent;                   //@ send
        return sent;
      }
    }
    return 0;
  }

  while (true) {                               //@ begin
    level = Array(n).fill(-1);
    level[spring] = 0;
    const line = [spring];
    for (const at of line) {
      for (const e of out[at]) {
        if (room[e] === 0 || level[to[e]] >= 0) continue;   //@ level
        level[to[e]] = level[at] + 1;          //@ level
        line.push(to[e]);
      }
    }
    if (level[village] < 0) return total;      //@ end

    turn = Array(n).fill(0);
    for (let sent = push(spring, Infinity); sent > 0; sent = push(spring, Infinity)) {
      total += sent;
    }
  }
}
` } }],
}
