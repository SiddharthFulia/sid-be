// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'roundTripGroups',
    takes: {
      n: { type: 'int', label: 'Squares', min: 1, max: 50000, most: 8 },
      streets: { type: 'int[][]', label: 'Streets (from, to)', min: 0, max: 49999, least: 0, upTo: 100000, most: 12 },
    },
    gives: 'int[][]',
    valid({ n, streets }) {
      if (streets.some((s) => s.length !== 2)) return 'Each street needs two squares, such as [0, 3].'
      if (streets.some(([a, b]) => a === b)) return 'A street has to lead to another square.'
      const far = streets.flat().find((x) => x >= n)
      if (far !== undefined) return `There is no square ${far}. With ${n} ${n === 1 ? 'square' : 'squares'} the last one is ${n - 1}.`
    },
  },
  same: 'any order inside too',
  examples: [
    { in: { n: 8, streets: [[0, 5], [5, 3], [3, 0], [5, 6], [0, 1], [6, 1], [1, 4], [4, 2], [4, 7], [7, 6], [7, 2]] }, out: [[0, 3, 5], [1, 4, 6, 7], [2]], why: 'Two loops, with streets that lead from the first to the second but never back. From 2 no street leads away, so it stays alone.' },
    { in: { n: 4, streets: [[2, 0], [0, 3], [3, 1], [2, 1]] }, out: [[0], [1], [2], [3]], why: 'There is no loop at all. Wherever you drive, you never come back.' },
    { in: { n: 5, streets: [[1, 3], [3, 1], [3, 4], [4, 0], [0, 3], [2, 4]] }, out: [[0, 1, 3, 4], [2]], why: 'The short loop of 1 and 3 and the loop of 3, 4 and 0 share square 3, so all four reach each other. Nobody comes back to 2.' },
  ],
  hidden: [
    { name: 'One square', in: { n: 1, streets: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'No streets', in: { n: 4, streets: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'One loop through all', in: { n: 6, streets: [[4, 2], [2, 0], [0, 5], [5, 1], [1, 3], [3, 4]] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'There and back', in: { n: 4, streets: [[0, 1], [1, 0], [2, 3], [3, 2], [1, 2]] }, breaks: 'Code that ignores the direction of the streets.', catches: ['Ignores the direction of the streets', 'Takes everybody who can be reached into the group', 'Reads the order from the front in the second walk'] },
    { name: 'A loop with a tail at each end', in: { n: 6, streets: [[5, 1], [1, 2], [2, 4], [4, 1], [4, 0], [0, 3]] }, breaks: 'Code that looks at closed squares too when it takes the lowest number.', catches: ['Ignores the direction of the streets', 'Takes everybody who can be reached into the group', 'Reads the order from the front in the second walk', 'Looks at closed squares too when it takes the lowest number'] },
    { name: 'Two loops that meet in one square', in: { n: 5, streets: [[2, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 2]] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'The late walk meets a finished group', in: { n: 5, streets: [[0, 1], [1, 2], [2, 0], [3, 4], [4, 1], [3, 0]] }, breaks: 'Code that takes everybody who can be reached into the group.', catches: ['Ignores the direction of the streets', 'Takes everybody who can be reached into the group', 'Reads the order from the front in the second walk', 'Looks at closed squares too when it takes the lowest number'] },
    { name: 'A shortcut across the loop', in: { n: 5, streets: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 3], [3, 0]] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'The loop closes at the very end', in: { n: 6, streets: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [4, 1]] }, breaks: 'Code that reads the order from the front in the second walk.', catches: ['Ignores the direction of the streets', 'Takes everybody who can be reached into the group', 'Reads the order from the front in the second walk'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Search from each square in both directions” runs out of time here.', catches: ['search-in-both-directions', 'Ignores the direction of the streets', 'Takes everybody who can be reached into the group', 'Reads the order from the front in the second walk', 'Looks at closed squares too when it takes the lowest number'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Search from each square in both directions” runs out of time here.', catches: ['search-in-both-directions', 'Ignores the direction of the streets', 'Takes everybody who can be reached into the group', 'Reads the order from the front in the second walk', 'Looks at closed squares too when it takes the lowest number'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 8)
    if (n && r.chance(0.5)) {
      // Loops of all sizes, one after the other, with streets that only lead on
      const mix = r.shuffle(upTo(n)), streets = []
      for (let i = 0; i < n;) { const k = Math.min(n - i, r.int(1, 40)); for (let j = 0; k > 1 && j < k; j++) streets.push([mix[i + j], mix[i + ((j + 1) % k)]]); i += k }
      while (streets.length < 2 * n) { const a = r.int(0, n - 2); streets.push([mix[a], mix[r.int(a + 1, n - 1)]]) }
      return { n, streets: r.shuffle(streets) }
    }
    const street = () => { const a = r.int(0, size - 1), b = r.int(0, size - 2); return [a, b >= a ? b + 1 : b] }
    return { n: size, streets: r.list(n ? 2 * n : r.int(1, 12), street) }
  },
  worst(n) {
    const streets = [], from = n - Math.ceil(n / 4)
    for (let i = 0; i + 1 < n; i++) streets.push([i, i + 1])
    for (let i = 0; i + 2 < from; i++) streets.push([i, i + 2])
    streets.push([n - 1, from])
    return { n, streets: streets.filter(([a, b]) => a !== b) }
  },
  approaches: [{ code: { js: `
function roundTripGroups(n, streets) {
  const out = Array.from({ length: n }, () => []);
  for (const [a, b] of streets) out[a].push(b);

  const number = Array(n).fill(0), low = Array(n).fill(0);   //@ begin
  const turn = Array(n).fill(0);   // which street of a square is next
  const closed = Array(n).fill(false);
  const open = [], groups = [];
  let count = 0;
  for (let start = 0; start < n; start++) {
    const path = number[start] ? [] : [start];
    while (path.length > 0) {
      const square = path.at(-1);
      if (number[square] === 0) {
        number[square] = low[square] = ++count;   //@ enter
        open.push(square);                     //@ enter
      }
      if (turn[square] < out[square].length) {
        const other = out[square][turn[square]++];
        if (number[other] === 0) {
          path.push(other);
        } else if (!closed[other]) {           //@ back
          low[square] = Math.min(low[square], number[other]);   //@ lower
        }
        continue;
      }

      path.pop();
      if (path.length > 0) {                   //@ leave
        low[path.at(-1)] = Math.min(low[path.at(-1)], low[square]);   //@ leave
      }
      if (low[square] === number[square]) {    //@ close test
        const group = [];
        do {
          group.push(open.pop());              //@ close
          closed[group.at(-1)] = true;
        } while (group.at(-1) !== square);     //@ close
        groups.push(group);
      }
    }
  }
  return groups;                               //@ end
}
` } }],
}
