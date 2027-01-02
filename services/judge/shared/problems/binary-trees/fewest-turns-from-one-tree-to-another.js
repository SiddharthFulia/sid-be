// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const sizeOf = (cells) => cells.filter((v) => v !== null).length
function endsOf(cells) {
  const ends = Array(2 * sizeOf(cells) + 4).fill(0), open = [[0, ends.length / 2 - 1]]
  for (const v of cells) { const at = open.shift(); if (v !== null && at) { ends[2 * v] = at[0]; ends[2 * v + 1] = at[1]; open.push([at[0], v], [v, at[1]]) } }
  return ends
}
const rodsOf = (ends) => range(1, ends.length / 2 - 1)
const byEnds = (ends) => new Map(rodsOf(ends).map((v) => [`${ends[2 * v]}-${ends[2 * v + 1]}`, v]))
function cellsOf(ends) {
  const at = byEnds(ends), open = [[0, ends.length / 2 - 1]], out = []
  while (open.length) { const [l, r] = open.shift(), v = at.get(`${l}-${r}`) ?? null; out.push(v); if (v) open.push([l, v], [v, r]) }
  while (out.at(-1) === null) out.pop()
  return out
}
function lift(ends, v) {
  const l = ends[2 * v], r = ends[2 * v + 1]
  if (ends[2 * r] === l) { ends[2 * v + 1] = ends[2 * r + 1]; ends[2 * r] = v } else { ends[2 * v] = ends[2 * l]; ends[2 * l + 1] = v }
}
const wrongIn = (ends, wished) => rodsOf(ends).filter((v) => !wished.has(`${ends[2 * v]}-${ends[2 * v + 1]}`))
const differ = ({ now, wish }) => wrongIn(endsOf(now), byEnds(endsOf(wish))).length
const HARD = [
  ['0 1 2 2 1 0 0 7 8 8 8 11 0', '0 1 2 3 4 5 6 7 4 4 3 3 12'],
  ['0 1 1 3 4 3 0', '0 0 2 2 0 5 6'],
  ['0 0 0 0 4 5 6 6 5 5 10 10', '0 1 1 3 4 4 3 7 8 9 7 1'],
].map((pair) => pair.map((text) => {
  const left = [0, ...text.split(' ').map(Number), 0], n = left.length - 2, ends = Array(2 * n + 4).fill(0)
  const fill = (l, r) => { if (r - l < 2) return; const v = left.lastIndexOf(l, r - 1); ends[2 * v] = l; ends[2 * v + 1] = r; fill(l, v); fill(v, r) }
  fill(0, n + 1)
  return ends
}))
const KNOT = HARD[0], HALF = HARD[1], DETOUR = HARD[2], STEP = [[0, 0, 0, 2, 0, 3, 0, 0], [0, 0, 0, 3, 1, 3, 0, 0]]
function around(r, n, knots) {
  const rods = (k) => k[0].length / 2 - 2, room = (list) => list.reduce((s, k) => s + rods(k), 0) + Math.max(0, list.length - 1)
  while (room(knots) > n) knots = knots.slice(1)
  const pair = [Array(2 * n + 4).fill(0), Array(2 * n + 4).fill(0)]
  const both = (v, l, h) => pair.forEach((ends) => { ends[2 * v] = l; ends[2 * v + 1] = h })
  const lay = (l, h, list) => {
    const free = h - l - 1
    if (free < 1) return
    if (list.length === 1 && (free === rods(list[0]) || r.chance(0.3))) {
      const corners = [l, ...r.shuffle(range(l + 1, h)).slice(0, rods(list[0])).sort((a, b) => a - b), h]
      pair.forEach((ends, side) => { for (let v = 1; v < corners.length - 1; v++) for (const e of [0, 1]) ends[2 * corners[v] + e] = corners[list[0][side][2 * v + e]] })
      for (let i = 1; i < corners.length; i++) lay(corners[i - 1], corners[i], [])
      return
    }
    const cut = list.length > 1 ? list.length >> 1 : r.int(0, list.length), a = list.slice(0, cut), b = list.slice(cut), v = r.int(l + 1 + room(a), h - 1 - room(b))
    both(v, l, h)
    lay(l, v, a)
    lay(v, h, b)
  }
  lay(0, n + 1, knots)
  return { now: cellsOf(pair[0]), wish: cellsOf(pair[1]) }
}
const JS = `function read(top) {
  const ends = [];
  const walk = (rod, left, right) => {
    if (!rod) return;
    ends[rod.value] = [left, right];                 //@ read
    walk(rod.left, left, rod.value);
    walk(rod.right, rod.value, right);
  };
  let last = 0;
  for (let rod = top; rod; rod = rod.right) last = rod.value;
  walk(top, 0, last + 1);
  ends[0] = ends[last + 1] = [0, 0];
  return ends.flat();
}

function lift(ends, rod) {
  const left = ends[2 * rod], right = ends[2 * rod + 1];
  if (ends[2 * right] === left) {                    //@ turn
    ends[2 * rod + 1] = ends[2 * right + 1];
    ends[2 * right] = rod;
  } else {
    ends[2 * rod] = ends[2 * left];
    ends[2 * left + 1] = rod;
  }
}`
export default {
  level: 'very hard',
  sections: ['search-trees', 'graph-search'],
  call: {
    name: 'fewestTurns',
    takes: {
      now: { type: 'tree', label: 'Mobile now, level by level', min: 1, max: 40, least: 1, upTo: 40, most: 8 },
      wish: { type: 'tree', label: 'Wished mobile, level by level', min: 1, max: 40, least: 1, upTo: 40, most: 8 },
    },
    gives: 'int',
    valid({ now, wish }) {
      if (sizeOf(now) !== sizeOf(wish)) return 'Both mobiles need the same number of rods.'
      for (const cells of [now, wish]) { const ends = endsOf(cells); if (cells.some((v) => v !== null && !(ends[2 * v] < v && v < ends[2 * v + 1]))) return 'In both mobiles the rods from left to right have to be 1, 2, 3 and so on.' }
      return differ({ now, wish }) > 12 ? 'More than 12 branches of the first mobile are not in the second one.' : undefined
    },
  },
  examples: [
    { in: { now: [8, 1, null, null, 2, null, 6, 5, 7, 4, null, null, null, 3], wish: [1, null, 4, 2, 7, null, 3, 5, 8, null, null, null, 6] }, out: 8, why: 'Six branches of the first mobile are not in the second one, so at least six turns are needed. Two more only make room. One way is to lift 1, 2, 7, 5, 4, 7, 4 and 4, in this order.' },
    { in: { now: [4, 2, null, 1, 3], wish: [1, null, 3, 2, 4] }, out: 4, why: 'Three branches differ, but no turn makes one of the wished ones at once. So one turn goes before the three.' },
    { in: { now: [2, 1, 3], wish: [1, null, 2, null, 3] }, out: 1, why: 'Lift 1 above 2. The 3 stays below the 2.' },
  ],
  hidden: [
    { name: 'One rod', in: { now: [1], wish: [1] }, breaks: 'Looking for a turn first and comparing afterwards. Here nothing can be lifted, and the answer is 0.' },
    { name: 'Nothing to do', in: { now: [3, 2, 5, 1, null, 4], wish: [3, 2, 5, 1, null, 4] }, breaks: 'Bringing both mobiles into some third shape. They hang alike already, so 0 turns are enough.', catches: ['Straightens both mobiles'] },
    { name: 'A rod on the right', in: { now: [1, null, 2, null, 3], wish: [3, 2, null, 1] }, breaks: 'Lifting only rods that hang on the left. Here 2 and then 3 have to rise from the right.', catches: ['Lifts only rods on the left'] },
    { name: 'One turn that brings nothing', in: { now: [3, 2, 4, 1], wish: [1, null, 4, 2, null, null, 3] }, breaks: 'Counting the branches that differ. There are three, but none of them can be made in the first turn.', catches: ['Counts the branches that differ'] },
    { name: 'Two turns that bring nothing', in: { now: [1, null, 6, 5, null, 2, null, null, 3, null, 4], wish: [4, 3, 6, 2, null, 5, null, 1] }, breaks: 'Adding one turn at most. Here the first one still opens no way, and a second one has to follow.', catches: ['Adds one turn if none is free', 'Takes the turn that looks best'] },
    { name: 'The best looking turn is a trap', in: { now: [3, 1, 5, null, 2, 4, 6, null, null, null, null, null, 7], wish: [7, 1, null, null, 6, 2, null, null, 4, 3, 5] }, breaks: 'Choosing the turn after which the fewest branches are wrong. Another one leaves more of them at first and is shorter in the end.', catches: ['Takes the turn that looks best'] },
    { name: 'Once more a trap', in: { now: [7, 4, null, 2, 5, 1, 3, null, 6], wish: [1, null, 3, 2, 6, null, null, 5, 7, 4] }, breaks: 'Trusting a turn because it helped last time. All of them have to be tried out, side by side.', catches: ['Takes the turn that looks best'] },
    { name: 'Two knots below one rod', in: { now: [5, 3, 8, 2, 4, 7, 9, 1, null, null, null, 6], wish: [5, 1, 6, null, 4, null, 9, 2, null, 7, null, null, 3, null, 8] }, breaks: 'Adding a single turn for both sides. Left and right know nothing of each other, and each needs one that brings nothing.', catches: ['Adds one turn if none is free'] },
    { name: 'Alike at first sight', in: { now: [1, null, 3, 2], wish: [3, 1, null, null, 2] }, breaks: 'Naming a shape by how many rods hang directly below each one. Here these numbers are 1, 0 and 1 in both, and still one turn is needed.', catches: ['Mixes up two shapes'] },
    { name: 'Ten rods, fifteen turns', in: { now: [10, 1, null, null, 9, 8, null, 2, null, null, 7, 3, null, null, 4, null, 6, 5], wish: [3, 2, 4, 1, null, null, 5, null, null, null, 10, 9, null, 6, null, null, 8, 7] }, breaks: 'Believing that a mobile of ten rods is done in ten turns. Nine branches differ, and six more turns bring nothing.', catches: ['Counts the branches that differ', 'Adds one turn if none is free'] },
    { name: 'Largest size, by chance', size: 40, make: 'random', breaks: 'Searching through all shapes. Each of 39 rods can be lifted at any time, and that grows too fast after a few turns.', catches: ['every-shape'], near: ['leave-shared-branches'] },
    { name: 'Largest size, one large knot', size: 40, make: (r, n) => around(r, n, [KNOT]), want: ({ now }) => (sizeOf(now) < 13 ? 0 : 20), breaks: 'Searching by the number of turns even inside the knot. Twenty are needed there, and nearly all of its 742,900 shapes come before the last one.', catches: ['every-shape', 'leave-shared-branches: cpp, js', 'Takes the turn that looks best'], near: ['leave-shared-branches: python, java'] },
    { name: 'Largest size, a knot with a detour', size: 40, make: (r, n) => around(r, n, [DETOUR]), want: ({ now }) => (sizeOf(now) < 12 ? 0 : 16), breaks: 'Going on with the shapes that look best and dropping the rest. Even if a hundred are kept each time, 17 comes out, and 16 turns are enough.', catches: ['every-shape', 'Keeps only the best hundred shapes'], near: ['leave-shared-branches'] },
    { name: 'Largest size, two knots', size: 40, make: (r, n) => around(r, n, [HALF, HALF]), want: ({ now }) => (sizeOf(now) < 7 ? 0 : sizeOf(now) < 15 ? 9 : 18), breaks: 'Going through all rods again and again. In two places at once something has to happen, and nowhere else.', catches: ['every-shape', 'Adds one turn if none is free'], near: ['leave-shared-branches'] },
    { name: 'Largest size, twelve single turns', size: 40, make: (r, n) => around(r, n, Array(12).fill(STEP)), want: (input) => differ(input), breaks: 'Searching at all. Each of the twelve turns makes a wished branch, so nothing has to be tried out.', catches: ['every-shape'] },
  ],
  random(r, n = r.int(1, 7)) {
    const grow = (ends, l, h) => { if (h - l > 1) { const v = r.int(l + 1, h - 1); ends[2 * v] = l; ends[2 * v + 1] = h; grow(ends, l, v); grow(ends, v, h) } return ends }
    const now = grow(Array(2 * n + 4).fill(0), 0, n + 1)
    if (n < 14) return { now: cellsOf(now), wish: cellsOf(grow(Array(2 * n + 4).fill(0), 0, n + 1)) }
    // From one mobile to the other by turns, as long as no more than twelve branches differ.
    const wished = byEnds(now), wish = [...now]
    for (let i = 0; i < 300; i++) {
      const v = r.int(1, n), last = [...wish]
      if (wish[2 * v] === 0 && wish[2 * v + 1] === n + 1) continue
      lift(wish, v)
      if (wrongIn(wish, wished).length > 12) wish.splice(0, wish.length, ...last)
    }
    return { now: cellsOf(now), wish: cellsOf(wish) }
  },
  worst: (n) => ({ now: range(0, 2 * Math.min(n, 13) - 1).map((i) => (i % 2 ? null : i / 2 + 1)), wish: range(0, 2 * Math.min(n, 13) - 1).map((i) => (i % 2 ? Math.min(n, 13) - (i + 1) / 2 : i ? null : Math.min(n, 13))) }),
  approaches: [{ code: { js: `
${JS}

function fewestTurns(now, wish) {
  const start = read(now), goal = read(wish), n = start.length / 2 - 2;   //@ read
  const wished = start.map(() => []), busy = [];
  for (let rod = 1; rod <= n; rod++) {
    const left = goal[2 * rod], right = goal[2 * rod + 1];
    wished[left][right] = true;                      //@ wished
    if (start[2 * rod] !== left || start[2 * rod + 1] !== right) busy.push(rod);
  }
  const good = (ends, rod) => wished[ends[2 * rod]][ends[2 * rod + 1]];
  const settle = (ends) => {
    for (;;) {
      let missing = 0, again = false;
      for (const rod of busy) {
        if (good(ends, rod)) continue;
        missing++;                                   //@ count
        const left = ends[2 * rod], right = ends[2 * rod + 1];
        const hangsLeft = ends[2 * right] === left;
        if (hangsLeft ? wished[rod][ends[2 * right + 1]] : wished[ends[2 * left]][rod]) {
          lift(ends, rod);                           //@ free
          again = true;                              //@ free
        }
      }
      if (!again) return missing;                    //@ count
    }
  };
  const missing = busy.filter((rod) => !good(start, rod)).length;   //@ begin
  let wasted = 0;                                    //@ begin
  if (settle(start) === 0) return missing;           //@ none
  const seen = new Set([start.join()]);              //@ stuck
  for (let level = [start]; ;) {                     //@ stuck
    wasted++;                                        //@ waste
    const next = [];
    for (const ends of level) {
      for (const rod of busy) {
        if (good(ends, rod)) continue;
        const other = ends.slice();                  //@ try
        lift(other, rod);                            //@ try
        if (settle(other) === 0) return missing + wasted;   //@ try end
        const name = other.join();
        if (seen.has(name)) continue;
        seen.add(name);                              //@ keep
        next.push(other);                            //@ keep
      }
    }
    level = next;
  }
}
` } }],
}
