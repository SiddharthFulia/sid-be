// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function kidsOf(cells) {
  const kids = cells.map(() => [null, null])
  let at = 1
  cells.forEach((v, i) => { if (v !== null) for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return kids
}
const arm = (leaves, side = 1) => { let t = 0; for (let i = 1; i < leaves; i++) t = side ? [0, t] : [t, 0]; return t }
const even = (leaves) => (leaves < 2 ? 0 : [even(leaves >> 1), even(leaves - (leaves >> 1))])
const bushy = (bowls, levels) => (bowls < 2 || levels < 1 ? 0 : [bushy(bowls - 1, levels - 1), bushy(bowls, levels - 1)])
const more = (t, levels) => { for (let i = 0; i < levels; i++) t = [t, 0]; return t }
function listed(shape, r) {
  const out = [], open = [shape]
  let n = 0
  for (const t of open) { out.push(t === null ? null : n++); if (t !== null) open.push(...(t === 0 ? [null, null] : t)) }
  while (out.at(-1) === null) out.pop()
  const numbers = r.shuffle(range(1, n + 1))
  return out.map((k) => (k === null ? null : numbers[k]))
}
function byChance(r, n) {
  const leaves = (n + 1) >> 1
  if (leaves < 2) return [1]
  const kids = kidsOf(r.tree(leaves - 1, 0, 0)), made = kids.map(() => [0, 0])
  kids.forEach((two, i) => two.forEach((k, side) => { if (k !== null) made[i][side] = made[k] }))
  return listed(made[0], r)
}
function bowlsFor(cells, kids) {
  const need = cells.map(() => 1)
  for (let i = cells.length - 1; i >= 0; i--) if (cells[i] !== null && kids[i][0] !== null) { const [a, b] = kids[i].map((k) => need[k]); need[i] = Math.min(Math.max(a, b + 1), Math.max(b, a + 1)) }
  return need
}
export default {
  level: 'hard',
  sections: ['stacks-and-queues', 'greedy'],
  call: {
    name: 'cook',
    takes: { recipe: { type: 'tree', label: 'Recipe, level by level', min: 1, max: 99999, least: 1, upTo: 99999, most: 17 } },
    gives: 'int[]',
    valid({ recipe }) {
      const values = recipe.filter((v) => v !== null), seen = new Set(values)
      if (seen.size !== values.length || values.some((v) => v > values.length)) return 'The parts need the numbers from 1 up to their count, each of them once.'
      return kidsOf(recipe).some(([a, b]) => (a === null) !== (b === null)) ? 'Every mixture needs exactly two parts.' : undefined
    },
  },
  same(got, want, { recipe }) {
    const kids = kidsOf(recipe), at = [], ready = recipe.map(() => false)
    let n = 0, used = 0, most = 0
    recipe.forEach((v, i) => { if (v !== null) { at[v] = i; n++ } })
    if (!Array.isArray(got) || got.length !== n) return false
    for (const v of got) {
      const i = at[v]
      if (i === undefined || ready[i]) return false
      ready[i] = true
      if (kids[i][0] === null) used++
      else if (ready[kids[i][0]] && ready[kids[i][1]]) used--
      else return false
      most = Math.max(most, used)
    }
    return most === bowlsFor(recipe, kids)[0]
  },
  examples: [
    { in: { recipe: [6, 2, 4, null, null, 9, 5, 1, 7, 3, 8] }, out: [1, 7, 9, 3, 8, 5, 4, 2, 6], why: '1 and 7 become 9, in one bowl. 3 and 8 need two more, which makes 3 in use. After 5 and 4 there is only one left, so there is room for 2. Whoever begins with 2 needs 4 bowls.' },
    { in: { recipe: [2, 7, 5, 4, 3, null, null, 1, 6] }, out: [1, 6, 4, 3, 7, 5, 2], why: 'One ingredient after the other is added to the same mixture. Two bowls are enough.' },
    { in: { recipe: [3, 1, 2] }, out: [1, 2, 3], why: 'Both ingredients need a bowl. 2, 1, 3 is right too.' },
  ],
  hidden: [
    { name: 'Only an ingredient', in: { recipe: [1] }, breaks: 'Expecting a mixture at the top. Here the single ingredient is the whole recipe.' },
    { name: 'The long side is on the right', in: { recipe: [4, 7, 1, null, null, 2, 6, null, null, 5, 3] }, breaks: 'Always beginning on the left. Then 7, 2 and 5 wait in three bowls, and the fourth is for 3.', catches: ['Always the left side first', 'The side with the smaller need first', 'All ingredients first'] },
    { name: 'Two equal sides', in: { recipe: [7, 3, 5, 6, 1, 2, 4] }, breaks: 'Preparing all ingredients first. That takes 4 bowls, but 3 are enough.', catches: ['All ingredients first'] },
    { name: 'Long side and full side', in: { recipe: [9, 4, 12, 16, 1, 7, 3, 10, 2, null, null, 5, 14, 8, 17, 13, 6, null, null, null, null, null, null, null, null, null, null, 11, 15] }, breaks: 'Taking the longer side or the one with more ingredients first. It gets by with 2 bowls, and the other one needs 3.', catches: ['Adds one bowl for every mixture', 'Adds the needs of both sides', 'The side with the smaller need first'] },
    { name: 'Equally many ingredients', in: { recipe: [8, 15, 2, 6, 11, 4, 13, 1, 9, 12, 3, 10, 7, null, null, null, null, null, null, null, null, null, null, 14, 5] }, breaks: 'Going by the number of levels. The right side has more of them, but it needs fewer bowls.', catches: ['Adds one bowl for every mixture', 'The side with the smaller need first'] },
    { name: 'More ingredients, fewer bowls', size: 41, make: (r) => ({ recipe: listed([bushy(3, 4), more(even(8), 2)], r) }), breaks: 'Going by the number of ingredients. 11 are on the left and get by with 3 bowls, 10 are on the right and need 4.', catches: ['Adds the needs of both sides', 'Always the left side first'] },
    { name: 'Largest size, one after the other', size: 99999, make: (r, n) => ({ recipe: listed(arm((n + 1) >> 1), r) }), breaks: 'Counting the needs again for each mixture. Together that is more than a billion looks at parts.', catches: ['ask-anew', 'Always the left side first', 'All ingredients first'] },
    { name: 'Largest size, by chance', size: 99999, make: 'random', breaks: 'Going by the size or the depth of a side somewhere in the middle of a large recipe.', catches: ['Always the left side first', 'The side with the smaller need first', 'All ingredients first'] },
    { name: 'Largest size, all levels full', size: 99999, make: (r, n) => ({ recipe: listed(even((n + 1) >> 1), r) }), breaks: 'Beginning with the side that needs less. Then one bowl more is lost on every level.', catches: ['All ingredients first'] },
    { name: 'Largest size, long side and full side', size: 99999, make: (r, n) => { const leaves = (n + 1) >> 1, full = 2 ** (31 - Math.clz32(leaves >> 1)); return { recipe: listed([arm(leaves - full, 0), even(full)], r) } }, breaks: 'Letting the longer and larger side go first. It needs 2 bowls, the other one 15.', catches: ['ask-anew', 'Adds one bowl for every mixture', 'Adds the needs of both sides', 'Always the left side first'] },
  ],
  random: (r, n = 2 * r.int(1, 7) - 1) => ({ recipe: byChance(r, n) }),
  worst: (n) => ({ recipe: listed(arm((n + 1) >> 1), { shuffle: (list) => list }) }),
  approaches: [{ code: { js: `
function cook(recipe) {
  const parts = [recipe], bowls = new Map();
  for (const part of parts) {
    if (part.left) parts.push(part.left, part.right);        //@ list
  }
  for (const part of [...parts].reverse()) {
    if (!part.left) {
      bowls.set(part, 1);                                    //@ leaf
      continue;
    }
    const a = bowls.get(part.left), b = bowls.get(part.right);
    if (a === b) {
      bowls.set(part, a + 1);                                //@ equal
    } else {
      bowls.set(part, Math.max(a, b));                       //@ larger
    }
  }
  const order = [], pile = [recipe];
  while (pile.length > 0) {
    const part = pile.pop();                                 //@ take
    order.push(part.value);                                  //@ take
    if (!part.left) continue;
    let first = part.left, second = part.right;
    if (bowls.get(first) < bowls.get(second)) {              //@ look
      [first, second] = [second, first];                     //@ swap
    }
    pile.push(first, second);                                //@ pile
  }
  return order.reverse();                                    //@ end
}
` } }],
}
