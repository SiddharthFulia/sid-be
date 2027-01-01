// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'metresBetween',
    takes: {
      back: { type: 'int[]', label: 'Each chamber is reached from', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 },
      metres: { type: 'int[]', label: 'Metres of that passage', min: 0, max: 1000, least: 1, upTo: 50000, most: 8 },
      pairs: { type: 'int[][]', label: 'Pairs of chambers', min: 0, max: 49999, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[]',
    valid({ back, metres, pairs }) {
      const n = back.length
      if (back[0] !== -1) return 'Chamber 0 is the entrance, so its entry is -1.'
      const odd = back.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `Chamber ${odd} has to be reached from one with a smaller number, from 0 to ${odd - 1}.`
      if (metres.length !== n) return `There are ${n} chambers, so ${n} lengths are needed. The first is 0.`
      if (metres[0] !== 0 || metres.slice(1).some((x) => x < 1)) return 'The entrance has length 0, every passage at least 1 metre.'
      if (pairs.some((p) => p.length !== 2 || p.some((v) => v >= n))) return `Each pair names two chambers from 0 to ${n - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { back: [-1, 0, 1, 1, 2, 2, 3, 0], metres: [0, 4, 3, 5, 6, 2, 1, 8], pairs: [[4, 6], [5, 2], [6, 7]] }, out: [15, 2, 18], why: 'From 4 to 6 the way leads through 2, 1 and 3: 6 + 3 + 5 + 1 = 15 metres. It turns in chamber 1 and never comes to the entrance. Chamber 2 is right beside 5, 2 metres away.' },
    { in: { back: [-1, 0, 1, 2], metres: [0, 10, 20, 30], pairs: [[3, 1], [0, 3], [2, 2]] }, out: [50, 60, 0], why: 'A single long passage. From 3 to 1 it is 30 + 20. A chamber has no distance to itself.' },
    { in: { back: [-1, 0, 0, 0], metres: [0, 7, 7, 1], pairs: [[1, 2], [3, 1]] }, out: [14, 8], why: 'Chambers 1 and 2 are equally far from the entrance. Still it is 14 metres from one to the other.' },
  ],
  cases: [
    { name: 'Only the entrance', in: { back: [-1], metres: [0], pairs: [[0, 0]] } },
    { name: 'Two chambers, both directions', in: { back: [-1, 0], metres: [0, 9], pairs: [[0, 1], [1, 0], [1, 1]] } },
    { name: 'One lies on the way of the other', in: { back: [-1, 0, 1, 2, 3], metres: [0, 2, 4, 8, 16], pairs: [[4, 1], [1, 3], [2, 4]] } },
    { name: 'All passages begin at the entrance', in: { back: [-1, 0, 0, 0, 0], metres: [0, 1, 2, 3, 4], pairs: [[1, 4], [2, 3], [3, 0]] } },
    { name: 'They meet far from the entrance', in: { back: [-1, 0, 1, 2, 3, 3], metres: [0, 50, 40, 30, 2, 1], pairs: [[4, 5], [5, 4], [4, 3]] } },
    { name: 'All pairs of six chambers', in: { back: [-1, 0, 1, 0, 3, 3], metres: [0, 6, 1, 2, 9, 4], pairs: range(0, 6).flatMap((a) => range(0, 6).map((b) => [a, b])) } },
    { name: 'Longest passages', in: { back: range(-1, 11), metres: [0, ...Array(11).fill(1000)], pairs: [[0, 11], [11, 10], [3, 9]] } },
    { name: 'A main passage with side chambers', in: { back: [-1, 0, 0, 1, 1, 3, 3, 5, 5, 7, 7], metres: [0, 3, 1, 4, 1, 5, 9, 2, 6, 5, 3], pairs: [[10, 2], [6, 9], [8, 4], [10, 9]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const small = n === undefined, size = small ? r.int(1, 8) : n, near = r.chance(0.5)
    return {
      back: r.list(size, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)),
      metres: r.list(size, (i) => (i ? r.int(1, small ? 9 : 1000) : 0)),
      pairs: r.list(small ? r.int(1, 4) : n, () => [r.int(0, size - 1), r.int(0, size - 1)]),
    }
  },
  worst: (n) => ({ back: range(0, n).map((i) => (i < 2 ? i - 1 : i % 2 ? i - 2 : i - 1)), metres: range(0, n).map((i) => (i ? (i * 7) % 1000 + 1 : 0)), pairs: range(0, n).map((i) => [n - 1 - (i % 2), i % 5 % n]) }),
  approaches: [{ code: { js: `
function metresBetween(back, metres, pairs) {
  const n = back.length, far = Array(n).fill(0), size = Array(n).fill(1);
  for (let i = 1; i < n; i++) far[i] = far[back[i]] + metres[i];   //@ far
  for (let i = n - 1; i > 0; i--) size[back[i]] += size[i];        //@ size
  const main = Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const p = back[i];
    if (!main[p] || size[i] > size[main[p]]) main[p] = i;          //@ main
  }
  const head = Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    head[i] = main[back[i]] === i ? head[back[i]] : i;             //@ main
  }

  return pairs.map(([a, b]) => {                      //@ ask
    let x = a, y = b;
    while (head[x] !== head[y]) {
      if (head[x] > head[y]) x = back[head[x]];       //@ jump
      else y = back[head[y]];                                      //@ jump-y
    }
    const m = Math.min(x, y);                         //@ same
    return far[a] + far[b] - 2 * far[m];              //@ take-off
  });
}
` } }],
}
