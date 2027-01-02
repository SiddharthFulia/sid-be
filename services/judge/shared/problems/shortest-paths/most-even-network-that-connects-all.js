// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[1, 3, 15], [0, 2, 18], [2, 4, 6], [0, 1, 16], [3, 2, 14], [3, 4, 9], [1, 2, 12]]
function park(r, n, m, length, far = false) {
  const inner = far ? n - 1 : n, bridges = range(0, m).map((i) => { const a = r.int(0, inner - 1); return [a, (a + r.int(1, inner - 1)) % inner, length(i)] })
  if (far) bridges[m - 1] = [0, n - 1, 1000000000]
  return { n, bridges: r.shuffle(bridges) }
}
export default {
  level: 'hard',
  sections: ['two-pointers', 'tree-techniques'],
  call: {
    name: 'smallestDifference',
    takes: {
      n: { type: 'int', label: 'Platforms', min: 1, max: 150, most: 7 },
      bridges: { type: 'int[][]', label: 'Bridges (two platforms, length)', min: 0, max: 1000000000, least: 0, upTo: 40000, most: 9 },
    },
    gives: 'int',
    valid({ n, bridges }) {
      for (const bridge of bridges) {
        if (bridge.length !== 3) return 'Each bridge needs two platforms and a length, such as [0, 2, 15].'
        if (bridge[0] >= n || bridge[1] >= n) return `There is no platform ${Math.max(bridge[0], bridge[1])}. With ${n} platforms the last one is ${n - 1}.`
        if (bridge[0] === bridge[1]) return `A bridge leads from platform ${bridge[0]} to itself.`
        if (bridge[2] < 1) return 'Each bridge is at least 1 long.'
      }
    },
  },
  examples: [
    { in: { n: 5, bridges: FIRST }, out: 7, why: 'The bridges with 9, 12, 14 and 16 connect all platforms, and 16 − 9 = 7. With the four shortest that fit, 6, 9, 12 and 16, the difference would be 10.' },
    { in: { n: 3, bridges: [[0, 1, 5], [1, 2, 20], [1, 0, 17]] }, out: 3, why: 'Platform 2 needs the bridge with 20. Between 0 and 1 the long draft with 17 fits better to it than the short one.' },
    { in: { n: 4, bridges: [[0, 1, 8], [2, 3, 8]] }, out: -1, why: 'Nobody gets from 0 to 2.' },
  ],
  hidden: [
    { name: 'One platform', in: { n: 1, bridges: [] }, breaks: 'Returning -1. One platform is connected with no bridge at all, so the difference is 0.' },
    { name: 'Two platforms, three drafts', in: { n: 2, bridges: [[0, 1, 7], [0, 1, 3], [1, 0, 9]] }, breaks: 'Comparing bridges that are not both needed. One bridge is enough, and its difference to itself is 0.' },
    { name: 'A platform without a bridge', in: { n: 4, bridges: [[0, 1, 5], [1, 2, 5], [2, 0, 5]] }, breaks: 'Counting bridges in place of platforms. There are three, but platform 3 has none of them.', catches: ['Takes the n − 1 lengths that are closest together'] },
    { name: 'The short one is a trap', in: { n: 4, bridges: [[0, 1, 2], [1, 2, 30], [2, 3, 33], [0, 1, 31]] }, breaks: 'Keeping the shortest bridge because it came first. With 30, 31 and 33 the difference is 3, with 2 it is 31.', catches: ['Takes the network with the shortest bridges'] },
    { name: 'The long one is a trap', in: { n: 4, bridges: [[0, 1, 40], [1, 2, 7], [2, 3, 9], [1, 0, 8]] }, breaks: 'Keeping the longest bridges. They end with a difference of 33, and 7, 8 and 9 do with 2.', catches: ['Takes the network with the longest bridges'] },
    { name: 'A ring in the middle', in: { n: 5, bridges: [[0, 1, 10], [1, 2, 11], [2, 3, 12], [3, 1, 13], [3, 4, 14]] }, breaks: 'Asking for four lengths in a row. Platform 0 needs the 10 and platform 4 the 14, and between them one bridge stays out.', catches: ['Takes the n − 1 lengths that are closest together', 'Allows no gap in the sorted lengths'] },
    { name: 'Not the shortest of all', in: { n: 5, bridges: [[0, 1, 3], [1, 2, 6], [2, 3, 7], [3, 1, 8], [3, 4, 9]] }, breaks: 'Throwing out the 3 as soon as a ring closes. It is not on the ring, and platform 0 needs it: 9 − 3 = 6.', catches: ['Throws out the shortest bridge of all'] },
    { name: 'All alike', in: { n: 4, bridges: [[0, 1, 6], [1, 2, 6], [2, 0, 6], [2, 3, 6], [3, 1, 6]] }, breaks: 'Going wrong with equal lengths. Any tree will do, and its difference is 0.' },
    { name: 'Two groups, joined late', in: { n: 6, bridges: [[0, 1, 4], [1, 2, 5], [3, 4, 4], [4, 5, 5], [0, 2, 21], [2, 1, 22], [3, 5, 23], [5, 4, 24], [2, 3, 25]] }, breaks: 'Measuring too early. Inside the groups all lengths are close, but only the 25 joins them, and then the long drafts are better: 25 − 21 = 4.', catches: ['Takes the network with the shortest bridges'] },
    { name: 'Sixty platforms', size: 400, make: (r, m) => park(r, Math.min(60, Math.max(3, m >> 2)), m, () => r.int(1, 5000)), breaks: 'Being right only in small parks. The best shortest bridge lies somewhere in the middle of the list.' },
    { name: 'Largest size, by chance', size: 40000, make: 'random', breaks: 'Sorting again for each start, or copying the whole list.', near: ['every-start'] },
    { name: 'Largest size, one lonely platform', size: 40000, make: (r, m) => park(r, 150, m, (i) => 20 * i + 1, true), breaks: 'Beginning anew with each bridge as the shortest. Platform 149 has only the longest bridge, so each time the whole list is looked through.', catches: ['every-start'] },
    { name: 'Largest size, round and round', size: 40000, make: 'worst', breaks: 'A ring that leads through all platforms, 39,851 times in a row. Calling a function inside itself goes 150 deep here, and the slow way takes long chains.', catches: ['every-start'] },
  ],
  random(r, n) {
    if (n) return park(r, Math.min(150, Math.max(3, n >> 3)), n, () => r.int(1, 1000000000))
    const size = r.int(2, 5), most = r.pick([4, 9, 30]), alike = ([a, b], [x, y]) => a + b === x + y && a * b === x * y
    return { n: size, bridges: r.list(r.int(size - 1, 9), (i) => { const a = i && i < size ? i : r.int(0, size - 1); return [a, (a + r.int(1, size - 1)) % size, r.int(1, most)] }).filter((x, i, all) => all.slice(0, i).filter((y) => alike(x, y)).length < 2) }
  },
  worst(m) {
    const n = Math.min(150, Math.max(4, m >> 2)), inner = n - 1
    return { n, bridges: range(0, m).map((i) => (i < m - 1 ? [(i + 1) % inner, i % inner, i + 1] : [0, inner, 1000000000])).reverse() }
  },
  approaches: [{ code: { js: `
function smallestDifference(n, bridges) {
  if (n === 1) return 0;                             //@ one
  bridges = [...bridges].sort((x, y) => x[2] - y[2]);          //@ sort
  // The next platform towards the top, and the bridge there
  const up = Array(n).fill(-1), by = Array(n).fill(-1);

  function makeTop(v) {
    let above = -1, bridge = -1;
    while (v !== -1) {
      const next = up[v], old = by[v];
      up[v] = above;
      by[v] = bridge;
      above = v;
      bridge = old;
      v = next;
    }
  }

  const kept = Array(bridges.length).fill(false);
  let pieces = n, low = 0, best = Infinity;
  for (let i = 0; i < bridges.length; i++) {
    const [a, b, length] = bridges[i];
    makeTop(a);
    let v = b, short = b;
    while (up[v] !== -1) {
      if (by[v] < by[short]) short = v;
      v = up[v];
    }
    if (v === a) {
      kept[by[short]] = false;                       //@ cut
      up[short] = -1;                                //@ cut
    } else {
      pieces--;                                      //@ join
    }
    makeTop(b);
    up[b] = a;                                       //@ keep
    by[b] = i;                                       //@ keep
    kept[i] = true;                                  //@ keep

    while (!kept[low]) low++;                        //@ low
    if (pieces === 1) {
      best = Math.min(best, length - bridges[low][2]);         //@ best
    }
  }
  return best < Infinity ? best : -1;                //@ end
}
` } }],
}
