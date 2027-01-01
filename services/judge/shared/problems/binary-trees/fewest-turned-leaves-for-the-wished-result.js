// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const WORD = ['0', '1', 'and', 'or', 'xor', 'not']
function circuit(cells) {
  const kids = cells.map(() => [null, null]), all = []
  let at = 1
  cells.forEach((v, i) => { if (v === null) return; all.push(i); for (const side of [0, 1]) { if (at < cells.length && cells[at] !== null) kids[i][side] = at; at++ } })
  return { kids, all, words: cells.map((v) => (v === null ? null : WORD[v])) }
}
const gate = (kind, a, b) => (kind === 2 ? a & b : kind === 3 ? a | b : a ^ b)
function signals(kinds, { kids, all }) {
  const now = []
  for (const i of [...all].reverse()) { const [a, b] = kids[i]; now[i] = kinds[i] < 2 ? kinds[i] : kinds[i] === 5 ? 1 - now[a ?? b] : gate(kinds[i], now[a], now[b]) }
  return now
}
function known({ root: cells, wished }) {
  const { kids, all } = circuit(cells), price = []
  for (const i of [...all].reverse()) {
    const [a, b] = kids[i], kind = cells[i]
    price[i] = [0, 1].map((want) => {
      if (kind < 2) return kind === want ? 0 : 1
      if (kind === 5) return price[a ?? b][1 - want]
      let best = Infinity
      for (const x of [0, 1]) for (const y of [0, 1]) if (gate(kind, x, y) === want) best = Math.min(best, price[a][x] + price[b][y])
      return best
    })
  }
  return price[0][wished]
}
function wired(r, n, pick) {
  const cells = [], waiting = [() => {}]
  let made = 1, open = 1
  for (let k = 0; open > 0; k++) {
    let kind = pick(k)
    const left = n - made
    open--
    if (left && !open && kind < 2) kind = r.int(2, 4)
    if (kind > 1 && left < 2) kind = left ? 5 : r.int(0, 1)
    waiting[k] = kind
    const more = kind < 2 ? 0 : kind === 5 ? 1 : 2
    made += more
    open += more
  }
  // Written down with gaps: each part is followed, one level later, by its two sides.
  cells.push(waiting[0])
  let next = 1
  for (let k = 0; k < waiting.length; k++) {
    const kind = waiting[k]
    if (kind < 2) cells.push(null, null)
    else if (kind === 5) cells.push(...(r.chance(0.5) ? [waiting[next++], null] : [null, waiting[next++]]))
    else cells.push(waiting[next++], waiting[next++])
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
export default {
  level: 'hard',
  sections: ['dp-advanced'],
  call: {
    name: 'fewestFlips',
    takes: {
      root: { type: 'tree', label: 'Circuit, level by level', min: 0, max: 5, least: 1, upTo: 50000, most: 11 },
      wished: { type: 'int', label: 'Signal wished', min: 0, max: 1 },
    },
    gives: 'int',
    valid({ root }) {
      const { kids, all } = circuit(root)
      for (const i of all) {
        const below = kids[i].filter((k) => k !== null).length, kind = root[i]
        if (kind < 2 && below) return 'A switch, 0 or 1, has nothing below it.'
        if (kind === 5 && below !== 1) return 'The box 5, not, needs exactly one signal below it.'
        if (kind > 1 && kind < 5 && below !== 2) return 'The boxes 2, 3 and 4 need two signals below them.'
      }
      return undefined
    },
  },
  examples: [
    { in: { root: [2, 3, 5, 2, 4, 1, null, 0, 0, 1, 1], wished: 1 }, out: 2, why: 'The upper `and` needs two ones. The `not` on the right passes 1 if its switch goes off. On the left it is enough to flip one of the two switches below the `xor`.' },
    { in: { root: [4, 1, 0], wished: 1 }, out: 0, why: 'Exactly one signal is 1, so the `xor` passes 1 already.' },
    { in: { root: [5, null, 3, 1, 1], wished: 1 }, out: 2, why: 'The `or` below the `not` has to pass 0. For that both switches must be off.' },
  ],
  hidden: [
    { name: 'One switch', in: { root: [0], wished: 1 }, breaks: 'A circuit without any box. The switch itself is the result and has to be flipped.' },
    { name: 'The result is right', in: { root: [5, 2, null, 1, 0], wished: 1 }, breaks: 'Returning the price of turning the result, although nobody wants it turned.', catches: ['Pays even if the result is right'] },
    { name: 'The cheap way out of an xor', in: { root: [4, 3, 0, 1, 1], wished: 0 }, breaks: 'Switching the 1 off because the xor should pass 0. Here it is cheaper to make the other signal a 1 as well.', catches: ['Turns an xor off only by its 1'] },
    { name: 'One side is right', in: { root: [2, 1, 2, null, null, 0, 1], wished: 1 }, breaks: 'Adding up both sides of an and, although one of them passes 1 already and costs nothing.', catches: ['Pays for both sides of a box'] },
    { name: 'Not with its signal on the right', in: { root: [5, null, 5, null, 5, null, 0], wished: 0 }, breaks: 'Looking for the signal of a not on the left only. All three have it on the right.', catches: ['Looks for the signal of a not on the left'] },
    { name: 'Every switch counts', in: { root: [2, 2, 2, 0, 0, 0, 0], wished: 1 }, breaks: 'Taking the cheaper side at every box. An and needs both sides, so all four switches have to go on.', catches: ['Takes the cheaper side at every box'] },
    { name: 'Or to 0', in: { root: [3, 1, 3, null, null, 0, 1], wished: 0 }, breaks: 'Flipping one 1 and believing the or is off. It takes both of them, but not the 0.', catches: ['Takes the cheaper side at every box', 'Pays for both sides of a box'] },
    { name: 'Largest size, only and', size: 50000, make: (r, n) => ({ root: wired(r, n, () => 2).map((v, i, all) => (v === null || v > 1 ? v : all.length - i === 1 ? 1 : 0)), wished: 1 }), want: known, breaks: 'Trying sets of switches. Nearly all of the 25,000 switches must be flipped.', catches: ['try-sets-of-switches', 'Takes the cheaper side at every box'] },
    { name: 'Largest size, not after not', size: 50000, make: (r, n) => ({ root: wired(r, n, () => 5), wished: 0 }), want: ({ root }) => { const parts = root.filter((v) => v !== null), end = parts.at(-1); return (parts.length - 1) % 2 ? end ^ 1 : end }, breaks: 'A recursion with 50,000 calls inside each other. There is only one switch, at the very end.', catches: ['Looks for the signal of a not on the left'] },
    { name: 'Largest size, a switch at every level', size: 50000, make: (r, n) => { const kinds = wired(r, n, (k) => (k === 0 || k % 2 === 0 ? r.int(2, 4) : r.int(0, 1))); return { root: kinds, wished: 1 - signals(kinds, circuit(kinds))[0] } }, want: known, breaks: 'A recursion again, 25,000 levels deep, this time through and, or and xor in turn.' },
    { name: 'Largest size, by chance', size: 50000, make: 'random', want: known, breaks: 'A wrong rule for one of the four boxes. In a large circuit it does not stay hidden.', catches: ['try-sets-of-switches', 'Pays for both sides of a box'] },
  ],
  random(r, n = r.int(1, 11)) {
    const root = n > 11 ? wired(r, n, (k) => (k ? r.pick([2, 2, 3, 3, 4, 4, 4, 5]) : 4)) : wired(r, n, () => r.pick([0, 1, 2, 2, 3, 3, 4, 5]))
    return { root, wished: n > 11 || r.chance(0.7) ? 1 - signals(root, circuit(root))[0] : r.int(0, 1) }
  },
  worst(n) { const cells = [2]; while (cells.length < n) cells.push(...(cells.length * 2 + 2 < n ? [2, 2] : [0, 0])); const full = []; for (let i = 0; i < cells.length; i++) full.push(2 * i + 2 < cells.length ? 2 : 0); return { root: full, wished: 1 } },
  approaches: [{ code: { js: `
function fewestFlips(root, wished) {
  const boxes = [root], left = [], right = [];
  for (const box of boxes) {
    for (const [side, below] of [[left, box.left], [right, box.right]]) {
      side.push(below ? boxes.length : 0);
      if (below) boxes.push(below);
    }
  }
  const now = boxes.map((box) => box.value), turn = boxes.map(() => 1);      //@ switch
  for (let i = boxes.length - 1; i >= 0; i--) {
    const kind = boxes[i].value, a = left[i], b = right[i];
    if (kind === 5) {
      [now[i], turn[i]] = [1 - now[a || b], turn[a || b]];                   //@ not
    } else if (kind === 4) {
      [now[i], turn[i]] = [now[a] ^ now[b], Math.min(turn[a], turn[b])];     //@ xor
    } else if (kind > 1) {
      const decides = kind - 2;
      let price = 0;
      if (now[a] === decides) price += turn[a];
      if (now[b] === decides) price += turn[b];
      if (price > 0) {
        [now[i], turn[i]] = [decides, price];                                //@ decided
      } else {
        [now[i], turn[i]] = [1 - decides, Math.min(turn[a], turn[b])];       //@ open
      }
    }
  }
  return now[0] === wished ? 0 : turn[0];                                    //@ end
}
` } }],
}
