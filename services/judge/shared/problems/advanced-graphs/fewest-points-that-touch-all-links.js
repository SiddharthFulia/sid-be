// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'very hard',
  call: {
    name: 'placeBoxes',
    takes: {
      north: { type: 'int', label: 'Houses on the north side', min: 1, max: 300, most: 5 },
      south: { type: 'int', label: 'Houses on the south side', min: 1, max: 300, most: 5 },
      strings: { type: 'int[][]', label: 'Strings (north, south)', min: 0, max: 299, least: 0, upTo: 1000, most: 9 },
    },
    gives: 'int[][]',
    valid({ north, south, strings }) {
      if (strings.some((s) => s.length !== 2)) return 'Each string needs a house on the north side and one on the south side, such as [0, 3].'
      const a = strings.find(([x]) => x >= north), b = strings.find(([, y]) => y >= south)
      if (a) return `There is no house ${a[0]} on the north side. The last one is ${north - 1}.`
      if (b) return `There is no house ${b[1]} on the south side. The last one is ${south - 1}.`
      if (new Set(strings.map(([x, y]) => x * 1000 + y)).size < strings.length) return 'Between two houses there is only one string.'
    },
  },
  same(got, want, { north, south, strings }) {
    if (!Array.isArray(got) || got.length !== 2 || !got.every(Array.isArray)) return false
    const [a, b] = got.map((xs) => new Set(xs)), fine = (xs, set, k) => set.size === xs.length && xs.every((x) => Number.isInteger(x) && x >= 0 && x < k)
    return fine(got[0], a, north) && fine(got[1], b, south) && a.size + b.size === want[0].length + want[1].length && strings.every(([x, y]) => a.has(x) || b.has(y))
  },
  examples: [
    { in: { north: 4, south: 4, strings: [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [2, 2], [3, 3]] }, out: [[0], [2, 3]], why: 'N0 supplies three strings, S2 and S3 the other four. Two boxes cannot do it: the strings N0–S0, N2–S2 and N3–S3 share no house, so each needs a box of its own.' },
    { in: { north: 3, south: 2, strings: [[0, 0], [2, 0], [1, 0]] }, out: [[], [0]], why: 'All three strings end at the same house on the south side.' },
    { in: { north: 2, south: 3, strings: [[0, 0], [1, 0], [1, 2]] }, out: [[1], [0]], why: 'House 1 on the north side takes two strings, and the one that is left needs one of its houses. So [[0, 1], []] is right as well.' },
  ],
  hidden: [
    { name: 'No strings', in: { north: 2, south: 3, strings: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A single string', in: { north: 1, south: 1, strings: [[0, 0]] }, breaks: 'Code that gives a box to both houses of a string that is still dark.', catches: ['Gives a box to both houses of a string that is still dark'] },
    { name: 'One string for each house', in: { north: 4, south: 4, strings: [[0, 2], [1, 0], [2, 3], [3, 1]] }, breaks: 'Code that gives a box to both houses of a string that is still dark.', catches: ['Gives a box to both houses of a string that is still dark'] },
    { name: 'The busiest house is not needed', in: { north: 4, south: 3, strings: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 1], [3, 2]] }, breaks: 'Code that always takes the house with the most dark strings.', catches: ['Always takes the house with the most dark strings', 'Gives the box to the house in the north of every pair', 'Gives a box to both houses of a string that is still dark'] },
    { name: 'A zigzag through all houses', in: { north: 4, south: 4, strings: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3]] }, breaks: 'Code that gives a box to both houses of a string that is still dark.', catches: ['Gives a box to both houses of a string that is still dark'] },
    { name: 'Two bunches', in: { north: 5, south: 5, strings: [[0, 0], [1, 0], [2, 0], [3, 1], [3, 2], [3, 3], [3, 4]] }, breaks: 'Code that puts all boxes on the side with fewer houses in use.', catches: ['Gives the box to the house in the north of every pair', 'Puts all boxes on the side with fewer houses in use', 'Gives a box to both houses of a string that is still dark'] },
    { name: 'Everybody with everybody', in: { north: 3, south: 3, strings: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]] }, breaks: 'Code that gives a box to both houses of a string that is still dark.', catches: ['Gives a box to both houses of a string that is still dark'] },
    { name: 'More houses in the north', in: { north: 5, south: 2, strings: [[0, 1], [1, 0], [2, 1], [3, 0], [3, 1], [4, 1]] }, breaks: 'Code that gives the box to the house in the north of every pair.', catches: ['Gives the box to the house in the north of every pair', 'Gives a box to both houses of a string that is still dark'] },
    { name: 'Partners change first', in: { north: 4, south: 5, strings: [[0, 0], [0, 1], [1, 0], [2, 1], [2, 2], [3, 2], [3, 3], [3, 4]] }, breaks: 'Code that gives a box to both houses of a string that is still dark.', catches: ['Gives a box to both houses of a string that is still dark'] },
    { name: 'Random, size 300', size: 300, make: 'random', breaks: 'Ways that are right but too slow. “Decide each string: its north or its south house” runs out of time here.', catches: ['decide-each-string', 'Always takes the house with the most dark strings', 'Gives the box to the house in the north of every pair', 'Puts all boxes on the side with fewer houses in use', 'Gives a box to both houses of a string that is still dark'] },
    { name: 'Hardest, size 300', size: 300, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Decide each string: its north or its south house” runs out of time here.', catches: ['decide-each-string', 'Always takes the house with the most dark strings', 'Gives the box to the house in the north of every pair', 'Gives a box to both houses of a string that is still dark'] },
  ],
  random(r, n) {
    const north = n || r.int(1, 5), south = n || r.int(1, 5), most = n ? Math.floor((10 * n) / 3) : 9, strings = new Map()
    for (let tries = n ? most : r.int(1, most); tries > 0; tries--) { const a = r.chance(0.4) ? r.int(0, Math.floor(north / 3)) : r.int(0, north - 1), b = r.chance(0.4) ? r.int(0, Math.floor(south / 3)) : r.int(0, south - 1); strings.set(a * 1000 + b, [a, b]) }
    while (n && strings.size < Math.min(most, n * n)) { const a = r.int(0, n - 1), b = r.int(0, n - 1); strings.set(a * 1000 + b, [a, b]) }
    return { north, south, strings: r.shuffle([...strings.values()]) }
  },
  worst(n) {
    const k = Math.max(1, n >> 1), strings = []
    for (let i = 0; i < k; i++) { strings.push([i, i]); if (i + 1 < k) strings.push([i, i + 1]) }
    for (let i = k; i < n; i++) strings.push([i, 0])
    return { north: n, south: n, strings }
  },
  approaches: [{ code: { js: `
function placeBoxes(north, south, strings) {
  const near = Array.from({ length: north }, () => []);
  for (const [a, b] of strings) near[a].push(b);
  const partner = Array(south).fill(-1);       //@ begin

  function find(a, asked) {
    for (const b of near[a]) {                 //@ pair
      if (asked.has(b)) continue;
      asked.add(b);
      if (partner[b] < 0 || find(partner[b], asked)) {   //@ pair
        partner[b] = a;                        //@ join
        return true;
      }
    }
    return false;
  }

  const line = [];
  for (let a = 0; a < north; a++) {
    if (!find(a, new Set())) line.push(a);     //@ alone
  }
  const boxed = new Set();
  for (const a of line) {
    for (const b of near[a]) {                 //@ walk
      if (boxed.has(b)) continue;
      boxed.add(b);                            //@ give
      line.push(partner[b]);                   //@ give
    }
  }
  const reached = new Set(line);
  return [[...near.keys()].filter((a) => !reached.has(a)), [...boxed]];   //@ end
}
` } }],
}
