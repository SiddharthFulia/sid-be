// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  call: {
    name: 'longestStages',
    takes: {
      back: { type: 'int[]', label: 'Trail back to well', min: -1, max: 29999, least: 1, upTo: 30000, most: 8 },
      km: { type: 'int[]', label: 'Length of this trail in km', min: 0, max: 10000, least: 1, upTo: 30000, most: 8 },
      trips: { type: 'int[][]', label: 'Trips: from, to', min: 0, max: 29999, least: 1, upTo: 30000, most: 4 },
    },
    gives: 'int[]',
    valid({ back, km, trips }) {
      if (km.length !== back.length) return 'Both lists need one entry for each well.'
      if (back[0] !== -1 || km[0] !== 0) return 'No trail leads back from well 0, so the first entries are -1 and 0.'
      const odd = back.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The trail from well ${odd} has to lead back to a smaller number, 0 to ${odd - 1}.`
      if (km.some((x, i) => i && x < 1)) return 'Each trail is at least 1 km long.'
      if (trips.some((t) => t.length !== 2)) return 'Each trip names two wells.'
      if (trips.some((t) => t.some((v) => v >= back.length))) return `Trips: the last well is number ${back.length - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { back: [-1, 0, 0, 1, 1, 2, 2], km: [0, 30, 45, 20, 15, 10, 25], trips: [[3, 4], [5, 3], [0, 4]] }, out: [20, 45, 30], why: 'From 3 to 4 it goes over well 1, with trails of 20 and 15 km. From 5 to 3 the trails have 10, 45, 30 and 20 km. From 0 to 4 they have 30 and 15 km.' },
    { in: { back: [-1, 0, 1, 2], km: [0, 8, 3, 5], trips: [[3, 1], [2, 2], [0, 3]] }, out: [5, 0, 8], why: 'The trails of the first trip have 5 and 3 km. The second trip stays at its well.' },
    { in: { back: [-1, 0, 0, 0], km: [0, 12, 12, 7], trips: [[1, 2], [3, 1]] }, out: [12, 12], why: 'Two trails of the same length are no problem, the answer is that length.' },
  ],
  cases: [
    { name: 'One well', in: { back: [-1], km: [0], trips: [[0, 0]] } },
    { name: 'One long trail', in: { back: [-1, 0], km: [0, 10000], trips: [[0, 1], [1, 1]] } },
    { name: 'Short and long trails in turn', in: { back: [-1, 0, 1, 2, 3, 4, 5, 6], km: [0, 1, 5, 2, 9, 1, 6, 2], trips: [[0, 3], [1, 2], [4, 6], [3, 7]] } },
    { name: 'Two groups that join late', in: { back: [-1, 0, 0, 2, 0, 4, 4, 6], km: [0, 2, 6, 3, 20, 1, 7, 4], trips: [[1, 3], [2, 0], [5, 7], [3, 6]] } },
    { name: 'All trails equally long', in: { back: [-1, 0, 1, 1, 0], km: [0, 4, 4, 4, 4], trips: [[2, 3], [3, 4], [4, 4]] } },
    { name: 'The longest trail is not used', in: { back: [-1, 0, 1, 1, 2, 3], km: [0, 99, 3, 6, 8, 2], trips: [[4, 5], [2, 3], [5, 1]] } },
    { name: 'One end lies on the way of the other', in: { back: [-1, 0, 1, 2, 3], km: [0, 9, 4, 6, 5], trips: [[1, 4], [4, 2], [0, 2]] } },
    { name: 'Pairs, then pairs of pairs', in: { back: [-1, 0, 1, 2, 0, 4, 5, 6], km: [0, 1, 3, 2, 8, 2, 4, 1], trips: [[0, 3], [2, 1], [4, 7], [5, 6]] } },
  ],
  large: [1000, 30000],
  random(r, n) {
    const count = n === undefined ? r.int(2, 8) : n, near = r.chance(0.5), long = n === undefined ? 30 : 10000
    return {
      back: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)),
      km: r.list(count, (i) => (i ? r.int(1, long) : 0)),
      trips: r.list(n === undefined ? r.int(1, 4) : n, () => [r.int(0, count - 1), r.int(0, count - 1)]),
    }
  },
  worst: (n) => ({ back: range(-1, n - 1), km: range(0, n).map((i) => (i ? 1 + ((i * 7919) % 9973) : 0)), trips: range(0, n).map((i) => [Math.min(i % 7, n - 1), Math.max(0, n - 1 - (i % 5))]) }),
  approaches: [{ code: { js: `
function longestStages(back, km, trips) {
  const n = back.length, size = Array(n).fill(1), since = Array(n).fill(0);
  const above = back.map((_, v) => v);        //@ begin
  const leader = (v) => {
    while (above[v] !== v) v = above[v];
    return v;
  };

  const order = above.slice(1).sort((x, y) => km[x] - km[y]);
  for (const i of order) {                    //@ open
    let a = leader(i), b = leader(back[i]);
    if (size[a] > size[b]) [a, b] = [b, a];
    above[a] = b;                             //@ join
    since[a] = km[i];                         //@ join
    size[b] += size[a];
  }
  since[leader(0)] = Infinity;

  return trips.map(([a, b]) => {
    let longest = 0;
    while (a !== b) {
      if (since[a] > since[b]) [a, b] = [b, a];
      longest = since[a];                     //@ climb
      a = above[a];                           //@ climb
    }
    return longest;                           //@ note
  });                                         //@ end
}
` } }],
}
