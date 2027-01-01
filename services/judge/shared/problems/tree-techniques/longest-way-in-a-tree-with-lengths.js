// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const linksOf = (strings) => { const links = range(0, strings.length + 1).map(() => []); for (const [a, b, cm] of strings) { links[a]?.push([b, cm]); links[b]?.push([a, cm]) } return links }
function hangBy(links, start) {
  const deep = links.map(() => -1), from = links.map(() => -1), order = [start]
  deep[start] = 0
  for (let i = 0; i < order.length; i++) for (const [w, cm] of links[order[i]]) if (deep[w] < 0) { deep[w] = deep[order[i]] + cm; from[w] = order[i]; order.push(w) }
  return { deep, from, order }
}
export default {
  level: 'medium',
  sections: ['dp-advanced'],
  call: {
    name: 'longestWay',
    takes: { strings: { type: 'int[][]', label: 'Strings: bead, bead, length', min: 0, max: 49999, least: 0, upTo: 49999, most: 8 } },
    gives: 'int',
    valid({ strings }) {
      const n = strings.length + 1
      if (strings.some((s) => s.length !== 3)) return 'Each string has three numbers: two beads and a length.'
      if (strings.some(([a, b]) => a >= n || b >= n)) return `With ${n - 1} strings there are only the beads 0 to ${n - 1}.`
      if (strings.some((s) => s[2] > 1000)) return 'A string has at most 1,000 centimetres.'
      if (hangBy(linksOf(strings), 0).order.length < n) return 'The strings form a loop somewhere, or leave out a bead. All beads have to hang together.'
      return undefined
    },
  },
  examples: [
    { in: { strings: [[0, 1, 4], [1, 2, 9], [1, 3, 2], [3, 4, 3], [3, 5, 7], [5, 6, 1], [0, 7, 3]] }, out: 19, why: 'From bead 2 to bead 6 it is 9 + 2 + 7 + 1 = 19. The way from 7 to 6 uses five strings and not four, but has only 17 centimetres.' },
    { in: { strings: [[2, 0, 5], [0, 3, 5], [1, 0, 8]] }, out: 13, why: 'All strings are tied to bead 0. The two longest are 8 and 5.' },
    { in: { strings: [[1, 0, 2], [1, 2, 30], [2, 3, 40]] }, out: 72, why: 'A single row of beads. The ends are 0 and 3, and everything lies between them.' },
  ],
  cases: [
    { name: 'A single bead', in: { strings: [] } },
    { name: 'One string', in: { strings: [[1, 0, 6]] } },
    { name: 'Two short strings, one long', in: { strings: [[0, 1, 1], [1, 2, 1], [1, 3, 50]] } },
    { name: 'Bead 0 at the end of a short string', in: { strings: [[0, 1, 1], [1, 2, 20], [1, 3, 20], [3, 4, 5]] } },
    { name: 'Longest way far away from bead 0', in: { strings: [[0, 1, 9], [1, 2, 9], [2, 3, 30], [2, 4, 31]] } },
    { name: 'Strings of length 0', in: { strings: [[0, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 0]] } },
    { name: 'All strings equally long', in: { strings: [[4, 2, 1], [2, 0, 1], [0, 1, 1], [1, 3, 1], [3, 5, 1]] } },
    { name: 'Many short strings against two long', in: { strings: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [2, 6, 7], [2, 7, 8]] } },
    { name: 'Longest strings', in: { strings: range(0, 12).map((i) => [i, i + 1, 1000]) } },
  ],
  large: [1000, 49999],
  random(r, n) {
    const small = n === undefined, count = small ? r.int(0, 8) : n, near = r.chance(0.5), names = r.shuffle(range(0, count + 1))
    return { strings: r.shuffle(r.list(count, (i) => { const other = r.int(near ? Math.max(0, i - 2) : 0, i), cm = r.chance(0.1) ? 0 : r.int(1, small ? 9 : 1000); return r.chance(0.5) ? [names[i + 1], names[other], cm] : [names[other], names[i + 1], cm] })) }
  },
  worst: (n) => ({ strings: range(0, n).map((i) => [Math.max(0, i - 1), i + 1, (i * 37) % 1000]) }),
  approaches: [{ code: { js: `
function longestWay(strings) {
  const n = strings.length + 1, links = Array.from({ length: n }, () => []);
  for (const [a, b, cm] of strings) {
    links[a].push([b, cm]);
    links[b].push([a, cm]);
  }

  function hold(start) {
    const deep = Array(n).fill(-1), waiting = [start];   //@ hang
    let low = start;
    deep[start] = 0;                          //@ hang
    for (let i = 0; i < waiting.length; i++) {
      const v = waiting[i];
      if (deep[v] > deep[low]) low = v;
      for (const [w, cm] of links[v]) {
        if (deep[w] >= 0) continue;
        deep[w] = deep[v] + cm;               //@ measure
        waiting.push(w);
      }
    }
    return [low, deep[low]];
  }

  const [low] = hold(0);                      //@ lowest
  return hold(low)[1];                        //@ answer
}
` } }],
}
