// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
const nodesOf = (cells) => { const kids = kidsOf(cells), all = cells.map((v) => ({ v, l: null, r: null })); cells.forEach((v, i) => { if (v === null) return; const [l, r] = kids[i]; all[i].l = l === null ? null : all[l]; all[i].r = r === null ? null : all[r] }); return all.filter((t) => t.v !== null) }
const listed = (top) => { const cells = [], line = [top]; for (const t of line) { cells.push(t ? t.v : null); if (t) line.push(t.l, t.r) } while (cells.at(-1) === null) cells.pop(); return cells }
function withShared(r, n, most) {
  const a = nodesOf(r.tree(n, 1, most)), size = new Map([[null, 0]])
  for (const t of [...a].reverse()) size.set(t, 1 + size.get(t.l) + size.get(t.r))
  const part = a.filter((t) => size.get(t) <= Math.max(1, n / 3)).reduce((x, y) => (size.get(y) > size.get(x) ? y : x))
  const b = nodesOf(r.tree(Math.max(1, n - size.get(part)), 1, most)), place = r.pick(b.filter((t) => !t.l || !t.r))
  if (!place.l) place.l = part; else place.r = part
  return { first: listed(a[0]), second: listed(b[0]) }
}
const line = (values, sides) => { const cells = [values[0]]; values.slice(1).forEach((v, i) => cells.push(...(sides[i] ? [null, v] : [v, null]))); while (cells.at(-1) === null) cells.pop(); return cells }
export default {
  level: 'hard',
  sections: ['hashing'],
  call: {
    name: 'largestSharedSection',
    takes: {
      first: { type: 'tree', label: 'First menu, level by level', min: 1, max: 1000, least: 1, upTo: 50000, most: 8 },
      second: { type: 'tree', label: 'Second menu, level by level', min: 1, max: 1000, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: [7, 5, 2, 3, 8, 9], second: [5, 7, null, 5, 2, 3, 8, null, 9] }, out: 3, why: 'The 5 with the 3 and the 8 behind it is in both. The sections from the 7 on differ: after the 2 one menu plays the 9 on key 1, the other one on key 2.' },
    { in: { first: [6, 1], second: [1, null, 6] }, out: 0, why: 'Both messages are in both menus. But in the first one the call ends after the 1, in the second one after the 6.' },
    { in: { first: [4, 4, 4], second: [4, 4] }, out: 1, why: 'Only the 4 after which the call ends is in both.' },
  ],
  hidden: [
    { name: 'One message each, the same', in: { first: [3], second: [3] }, breaks: 'Starting to count at two messages. A single one is a section as well.' },
    { name: 'The whole second menu is in the first', in: { first: [1, 6, null, 2, 8], second: [6, 2, 8] }, breaks: 'Comparing only from the two roots on. The second menu begins one level further down in the first one.' },
    { name: 'Two menus with own numbers', in: { first: [5, 3], second: [8, 4] }, breaks: 'A new map for the second menu. Then the first section of each menu gets number 1, although one is a 3 and the other one a 4.', catches: ['Begins the numbers anew for the second menu'] },
    { name: 'The keys are swapped', in: { first: [5, 2, 9], second: [5, 9, 2] }, breaks: 'Sorting what is behind the keys. Whoever presses 1 hears the 2 in one menu and the 9 in the other.', catches: ['Takes key 1 and key 2 for the same'] },
    { name: 'One key leads nowhere', in: { first: [8, null, 4], second: [8, 4] }, breaks: 'Writing down what follows without saying on which key.', catches: ['Leaves out the keys that lead nowhere'] },
    { name: 'Twins in one menu', in: { first: [9, 6, 6, 1, null, 1], second: [3, 1] }, breaks: 'Asking only whether a section was there before. The 6 with the 1 comes twice, but both times in the first menu.', catches: ['Is content with two in one menu'] },
    { name: 'Twins in the second menu', in: { first: [5, 2], second: [1, 4, 4, 2, null, 2] }, breaks: 'Asking in the second menu whether the map has the section, when its own ones are in there too. Nobody in the first menu hears a 4.', catches: ['Is content with two in one menu'] },
    { name: 'The second 5 is the right one', in: { first: [5, 1, 2], second: [4, 5, 5, null, null, 1, 2] }, breaks: 'Stopping at the first place with the same message. The first 5 ends the call, the second one goes on like in the first menu.', catches: ['Tries only the first place with the same message'] },
    { name: 'One message more at the end', in: { first: [6, 3, null, 4], second: [6, 3, null, 4, null, 1] }, breaks: 'Being content when the smaller section is used up. In the second menu a 1 follows after the 4, so all three sections differ.' },
    { name: 'Equal size, equal message', in: { first: [2, 7, null, 1], second: [3, 7, null, 2] }, breaks: 'Comparing the message at the top and the number of messages behind it. They don\'t say what follows.', catches: ['Compares only the top message and the size'] },
    { name: 'Three numbers that run together', size: 21, make: (r, n) => ({ first: line([1, ...Array(n - 1).fill(2)], Array(n).fill(0)), second: [12] }), breaks: 'Joining message, left and right number to one text without a gap. 1, 20, 0 and 12, 0, 0 both read 1200.', catches: ['Writes the three numbers without a gap'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Comparing all pairs. Most of them differ at the top already, but 2.5 billion looks are too many.', catches: ['every-pair'] },
    { name: 'Largest size, one long line', size: 50000, make: (r, n) => { const a = r.ints(n, 1, 1000), sides = r.ints(n, 0, 1), cut = n >> 1; return { first: line(a, sides), second: line(a.map((v, i) => (i < cut ? r.int(1, 1000) : v)), sides) } }, breaks: 'A function that calls itself 50,000 levels deep, and texts for each section, which would have billions of letters together.', catches: ['every-pair'] },
    { name: 'Largest size, only the last one differs', size: 50000, make: (r, n) => ({ first: Array(n).fill(7), second: [...Array(n - 1).fill(7), 8] }), breaks: 'Comparing until the first difference. It is the last message of all, and everything else is alike.', catches: ['every-pair'] },
  ],
  random: (r, n) => {
    if (n) return withShared(r, n, 1000)
    return r.int(0, 2) ? withShared(r, r.int(2, 7), 3) : { first: r.tree(r.int(1, 7), 1, 2), second: r.tree(r.int(1, 7), 1, 2) }
  },
  approaches: [{ code: { js: `
function largestSharedSection(first, second) {
  const numbers = new Map(), sizes = [0];                           //@ begin
  const number = new Map([[null, 0]]);                              //@ begin
  let known = 0, best = 0;
  for (const top of [first, second]) {
    const nodes = [top];
    for (const node of nodes) {
      for (const child of [node.left, node.right]) if (child) nodes.push(child);
    }
    for (const node of nodes.reverse()) {
      const left = number.get(node.left), right = number.get(node.right);
      const key = \`\${node.value} \${left} \${right}\`;                  //@ key
      if (!numbers.has(key)) {
        numbers.set(key, sizes.length);                             //@ new
        sizes.push(1 + sizes[left] + sizes[right]);                 //@ new
      }
      const own = numbers.get(key);
      number.set(node, own);
      if (own <= known && sizes[own] > best) best = sizes[own];     //@ best
    }
    known = numbers.size;                                           //@ switch
  }
  return best;                                                      //@ end
}
` } }],
}
