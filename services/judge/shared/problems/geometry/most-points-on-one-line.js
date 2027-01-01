// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (p) => `(${p[0]}, ${p[1]})`
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'longestWall',
    takes: { posts: { type: 'int[][]', label: 'Places of the posts', min: -30000000, max: 30000000, least: 1, upTo: 1000, wide: 2, most: 8 } },
    gives: 'int',
    valid: ({ posts }) => (posts.some((p) => p.length !== 2) ? 'Every place needs exactly two numbers, x and y.' : undefined),
  },
  examples: [
    { in: { posts: [[5, 3], [2, 6], [1, 1], [8, 1], [9, 5], [6, 7], [3, 2]] }, out: 4, why: '(1, 1), (3, 2), (5, 3) and (9, 5) lie on a line that rises by 1 on every 2. No line hits five posts.' },
    { in: { posts: [[4, 0], [4, 7], [1, 3], [4, 4], [8, 5]] }, out: 3, why: 'Three posts stand at x = 4, on an upright line.' },
    { in: { posts: [[2, 2], [6, 5], [2, 2]] }, out: 3, why: 'Two posts share the place (2, 2). The line from there to (6, 5) hits all three.' },
  ],
  cases: [
    { name: 'A single post', in: { posts: [[7, 7]] } },
    { name: 'All at one place', in: { posts: [[3, 4], [3, 4], [3, 4], [3, 4]] } },
    { name: 'Two places, both found twice', in: { posts: [[1, 6], [5, 2], [1, 6], [5, 2], [4, 9]] } },
    { name: 'Falling lines, first post in the middle', in: { posts: [[4, 4], [2, 5], [8, 2], [6, 3], [0, 6], [4, 0]] } },
    { name: 'Upright and level, crossing in one post', in: { posts: [[3, 3], [3, 0], [0, 3], [7, 3], [3, 8], [3, 6]] } },
    { name: 'Steep steps from the first post', in: { posts: [[0, 0], [1, 2001], [2, 1001], [3, 1]] } },
    { name: 'A grid of three by three, one missing', in: { posts: [[0, 0], [4, 0], [8, 4], [0, 4], [4, 4], [8, 8], [0, 8], [4, 8]] } },
    { name: 'Nearly one direction', in: { posts: [[0, 0], [2000, 2001], [2001, 2002], [2002, 2003]] } },
    { name: 'The smallest difference of all', in: { posts: [[-30000000, -30000000], [30000000, 29999999], [29999999, 29999998], [0, 5]] } },
    { name: 'Nearly level', in: { posts: [[0, 0], [9000000, 1], [8000000, 1], [7000000, 1], [-9000000, -1]] } },
  ],
  large: [300, 1000],
  random(r, n) {
    if (n) {
      const step = [r.int(1, 90), r.int(-90, 90)], from = [r.int(-900, 900), r.int(-900, 900)], wall = r.int(Math.floor(n / 5), Math.floor(n / 3))
      return { posts: r.shuffle(range(0, n).map((i) => { if (i >= wall) return [r.int(-30000000, 30000000), r.int(-30000000, 30000000)]; const k = r.int(-300000, 300000); return [from[0] + k * step[0], from[1] + k * step[1]] })) }
    }
    const posts = r.list(r.int(2, 8), () => [r.int(0, 9), r.int(0, 8)])
    if (posts.length > 4 && r.chance(0.6)) {
      const [a, step] = [[r.int(0, 3), r.int(0, 4)], r.pick([[2, 1], [1, 1], [3, 2], [1, 0], [0, 1], [2, -1], [3, 1]])]
      for (const [i, k] of [0, 1, 2, 3].entries()) { const p = [a[0] + k * step[0], a[1] + k * step[1]]; if (p[0] < 10 && p[1] >= 0 && p[1] < 10) posts[i] = p }
    }
    if (r.chance(0.25)) posts[posts.length - 1] = [...posts[0]]
    return { posts: r.shuffle(posts) }
  },
  worst: (n) => ({ posts: range(0, n).map((i) => [((i * 7919 + 13) % 30011) * 1999 - 29990000, ((i * i * 31 + i * 577) % 29989) * 1997 - 29940000]) }),
  approaches: [{ code: { js: `
function gcd(a, b) {
  while (b !== 0) {
    const rest = a % b;
    a = b;
    b = rest;
  }
  return Math.abs(a);
}

function longestWall(posts) {
  let best = 1;                              //@ start
  for (let i = 0; i < posts.length; i++) {
    const [ax, ay] = posts[i], seen = new Map();
    let here = 1, most = 0;
    for (let j = i + 1; j < posts.length; j++) {
      const dx = posts[j][0] - ax, dy = posts[j][1] - ay;
      if (dx === 0 && dy === 0) {
        here++;                              //@ here
        continue;
      }
      let g = gcd(dx, dy);
      if (dx < 0 || (dx === 0 && dy < 0)) g = -g;
      const name = (dx / g) * 120000001 + dy / g;   //@ name
      const count = (seen.get(name) ?? 0) + 1;
      seen.set(name, count);                 //@ count
      if (count > most) most = count;
    }
    best = Math.max(best, here + most);      //@ best
  }
  return best;                               //@ end
}
` } }],
}
