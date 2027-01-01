// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const turned = (pairs) => pairs.map(([a, b]) => [b, a])
const listsOf = (n, pairs) => { const out = upTo(n).map(() => []); for (const [a, b] of pairs) out[a].push(b); return out }
function begun(n, order, next) {
  const seen = Array(n).fill(false), from = []
  for (const start of order) {
    if (seen[start]) continue
    from.push(start)
    seen[start] = true
    const todo = [start]
    while (todo.length) for (const y of next[todo.pop()]) if (!seen[y]) { seen[y] = true; todo.push(y) }
  }
  return from
}
function needed(n, pigeons) {
  const forth = listsOf(n, pigeons), back = listsOf(n, turned(pigeons)), a = begun(n, upTo(n), forth), b = begun(n, upTo(n), back)
  return a.length === 1 && b.length === 1 ? 0 : Math.max(begun(n, a.reverse(), forth).length, begun(n, b.reverse(), back).length)
}
export default {
  level: 'very hard',
  call: {
    name: 'newPigeons',
    takes: {
      islands: { type: 'int', label: 'Islands', min: 1, max: 50000, most: 8 },
      pigeons: { type: 'int[][]', label: 'Pigeons (sits on, flies to)', min: 0, max: 49999, least: 0, upTo: 100000, most: 14 },
    },
    gives: 'int',
    valid({ islands, pigeons }) {
      if (pigeons.some((p) => p.length !== 2)) return 'Each pigeon needs two islands, such as [0, 3].'
      if (pigeons.some(([a, b]) => a === b)) return 'A pigeon has to fly to another island.'
      const far = pigeons.flat().find((x) => x >= islands)
      if (far !== undefined) return `There is no island ${far}. With ${islands} ${islands === 1 ? 'island' : 'islands'} the last one is ${islands - 1}.`
      if (new Set(pigeons.map(([a, b]) => a * islands + b)).size < pigeons.length) return 'Name each pigeon only once.'
    },
  },
  examples: [
    { in: { islands: 8, pigeons: [[0, 3], [3, 0], [3, 1], [5, 1], [1, 2], [1, 7], [5, 4], [4, 6], [6, 4]] }, out: 3, why: 'With new pigeons from 2 to 5, from 6 to 0 and from 7 to 0 all can write to all. Two are not enough: 2, 7 and the pair 4 and 6 each need a pigeon that flies out.' },
    { in: { islands: 4, pigeons: [[2, 0], [0, 1], [1, 3]] }, out: 1, why: 'A pigeon from 3 to 2 closes the circle.' },
    { in: { islands: 3, pigeons: [[1, 0], [0, 2], [2, 1]] }, out: 0, why: 'The three islands form a circle already, so everybody can write to everybody.' },
    { in: { islands: 4, pigeons: [] }, out: 4, why: 'Each island needs a pigeon that flies in, and with four pigeons in a circle that works out.' },
  ],
  hidden: [
    { name: 'One island', in: { islands: 1, pigeons: [] }, breaks: 'Code that forgets that a single group needs nothing.', catches: ['Forgets that a single group needs nothing', 'Counts islands without a pigeon in or out, not groups'] },
    { name: 'Two islands and one pigeon', in: { islands: 2, pigeons: [[1, 0]] }, breaks: 'Code that leaves out the second round.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'Two circles without a link', in: { islands: 6, pigeons: [[0, 1], [1, 2], [2, 0], [3, 5], [5, 4], [4, 3]] }, breaks: 'Code that counts islands without a pigeon in or out, not groups.', catches: ['Adds up both numbers', 'Counts islands without a pigeon in or out, not groups'] },
    { name: 'All write to one', in: { islands: 5, pigeons: [[1, 0], [2, 0], [3, 0], [4, 0]] }, breaks: 'Code that adds up both numbers.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'One writes to all', in: { islands: 5, pigeons: [[4, 0], [4, 1], [4, 2], [4, 3]] }, breaks: 'Code that leaves out the second round, or that adds up both numbers.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'One alone, the others in a circle', in: { islands: 5, pigeons: [[0, 1], [1, 3], [3, 4], [4, 0]] }, breaks: 'Code that counts islands without a pigeon in or out, not groups.', catches: ['Adds up both numbers', 'Counts islands without a pigeon in or out, not groups'] },
    { name: 'The one that all begin from comes last', in: { islands: 6, pigeons: [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]] }, breaks: 'Code that leaves out the second round, or that adds up both numbers.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'One long way that begins at 0', in: { islands: 5, pigeons: [[0, 1], [1, 2], [2, 3], [3, 4]] }, breaks: 'Code that leaves out the second round, or that adds up both numbers.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'Two ways in, two ways out', in: { islands: 6, pigeons: [[0, 2], [1, 2], [2, 3], [3, 4], [3, 5]] }, breaks: 'Code that leaves out the second round, or that adds up both numbers.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'A circle that a way leads out of', in: { islands: 5, pigeons: [[2, 3], [3, 4], [4, 2], [4, 1], [1, 0]] }, breaks: 'Code that leaves out the second round, or that adds up both numbers.', catches: ['Adds up both numbers', 'Leaves out the second round'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Try it out, with one more each time” runs out of time here.', catches: ['try-new-pigeons', 'Adds up both numbers', 'Counts islands without a pigeon in or out, not groups', 'Leaves out the second round'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try it out, with one more each time” runs out of time here.', catches: ['try-new-pigeons', 'Adds up both numbers', 'Leaves out the second round'] },
  ],
  random(r, n) {
    const size = n || r.int(2, 7), pigeons = [], seen = new Set()
    const add = (a, b) => { const key = a * size + b; if (a !== b && !seen.has(key) && pigeons.length < (n ? 100000 : 14)) { seen.add(key); pigeons.push([a, b]) } }
    // Circles of several sizes, and pigeons that only lead on; every now and then all of it closes to one group
    const mix = r.shuffle(upTo(size)), long = r.pick([1, 3, 40])
    for (let i = 0; i < size;) { const k = Math.min(size - i, r.int(1, n ? long : 3)); for (let j = 0; k > 1 && j < k; j++) add(mix[i + j], mix[i + ((j + 1) % k)]); i += k }
    for (let k = n ? Math.floor(n * r.pick([0.3, 0.8, 0.95])) : r.int(0, size); k > 0; k--) { const a = r.int(0, size - 2); add(mix[a], mix[r.int(a + 1, size - 1)]) }
    if (r.chance(0.15)) for (let i = 0; i < size; i++) add(mix[i], mix[(i + 1) % size])
    // Small ones only as far from the goal as trying out can manage
    const most = [0, 1, 2, 3, 4, 4, 3, 3][size] ?? 0
    while (!n && needed(size, pigeons) > most) add(r.int(0, size - 1), r.int(0, size - 1))
    return { islands: size, pigeons: r.shuffle(pigeons) }
  },
  worst: (n) => ({ islands: n, pigeons: [...upTo(n - 1).map((i) => [i + 1, i]), ...upTo(Math.max(0, n - 2)).map((i) => [i + 2, i]), ...upTo(n > 6 ? 3 : 0).map((i) => [i + 3, i])] }),
  approaches: [{ code: { js: `
function newPigeons(islands, pigeons) {
  const forth = Array.from({ length: islands }, () => []);
  const back = Array.from({ length: islands }, () => []);
  for (const [a, b] of pigeons) {
    forth[a].push(b);
    back[b].push(a);
  }

  function begun(order, flights) {
    const letter = Array(islands).fill(false), starts = [];//@ fresh
    for (const start of order) {
      if (letter[start]) continue;             //@ skip
      starts.push(start);                      //@ start
      letter[start] = true;
      const todo = [start];
      while (todo.length > 0) {
        for (const other of flights[todo.pop()]) {
          if (letter[other]) continue;
          letter[other] = true;
          todo.push(other);
        }
      }
    }
    return starts;
  }

  const everybody = Array.from({ length: islands }, (_, i) => i);
  if (begun(everybody, forth).length === 1 && begun(everybody, back).length === 1) return 0;  //@ one
  const needIn = begun(begun(everybody, forth).reverse(), forth).length;   //@ in
  const needOut = begun(begun(everybody, back).reverse(), back).length;    //@ turn out
  return Math.max(needIn, needOut);            //@ end
}
` } }],
}
