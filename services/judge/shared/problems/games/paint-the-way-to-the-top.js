// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'bits'],
  call: {
    name: 'picks',
    takes: {
      up: { type: 'int[]', label: 'Next post on the way up', min: -1, max: 99999, least: 1, upTo: 100000, most: 7 },
      painted: { type: 'int[]', label: 'Posts with a mark', min: 0, max: 99999, least: 0, upTo: 100000, most: 7 },
    },
    gives: 'int[]',
    valid: ({ up, painted }) => (up[0] !== -1 || up.some((p, i) => i && (p < 0 || p >= i)) ? 'The first entry is -1, and each other one is a smaller post number, from 0 on.' : painted.some((v) => v >= up.length) ? 'Only posts that exist can be painted.' : new Set(painted).size < painted.length ? 'Each painted post stands in the list only once.' : undefined),
  },
  examples: [
    { in: { up: [-1, 0, 0, 0, 3, 3], painted: [2] }, out: [4, 5], why: 'Pick 4: then 4, 3 and 0 are painted, and only 1 and 5 are left without a mark. Two single posts mean two more moves, and the other one loses. With 5 it is the same.' },
    { in: { up: [-1, 0, 0, 1, 1, 3, 5], painted: [0, 3, 5] }, out: [4, 6], why: 'Without a mark are 1, 2, 4 and 6. Picking 4 or 6 paints 1 as well, and two single posts are left.' },
    { in: { up: [-1, 0, 0], painted: [] }, out: [0], why: 'Pick the summit itself. Then 1 and 2 are left, one for each. If you pick 1 or 2, the other one takes the last post.' },
    { in: { up: [-1, 0, 0], painted: [0] }, out: [], why: 'Two single posts are left. Whoever begins takes one of them and loses.' },
  ],
  hidden: [
    { name: 'Only the summit', in: { up: [-1], painted: [] }, breaks: 'A mountain with a single post. Picking it wins at once.' },
    { name: 'One path', in: { up: [-1, 0, 1, 2, 3], painted: [] }, breaks: 'Picking in the middle. Only the lowest post leaves nothing for the other one.' },
    { name: 'Marks above posts without one', in: { up: [-1, 0, 1, 2, 0, 3, 2, 3], painted: [1, 3, 7] }, breaks: 'Ending a branch at a painted post. There are still posts without a mark below it.', catches: ['Ends a branch at a painted post', 'Lets painted posts be picked'] },
    { name: 'Branches of different size', in: { up: [-1, 0, 0, 1, 1, 2, 5], painted: [3] }, breaks: 'Looking only at what lies below the picked post. The other branch has to be balanced as well.', catches: ['Forgets the branches beside the way'] },
    { name: 'Two posts below a painted one', in: { up: [-1, 0, 1, 1, 0, 4, 5], painted: [1] }, breaks: 'Pouring numbers that were not turned. Posts 2 and 3 are equal, and each pick there leaves the other one.', catches: ['Forgets to turn the numbers'] },
    { name: 'Worth more than its branches', in: { up: [-1, 0, 0, 2, 1, 2, 5, 5], painted: [] }, breaks: 'Using the rule for sawing trees, where each step up adds 1. Here a pick changes the whole way.', catches: ['Adds 1 for each post'] },
    { name: 'Everything is painted', size: 100000, make: (r, n) => ({ up: upTo(n).map((i) => (i ? r.int(0, i - 1) : -1)), painted: upTo(n) }), breaks: 'Picking a post that has a mark. There is no move, so the list is empty.' },
    { name: 'Many short branches', size: 100000, make: 'random', breaks: 'Keeping all positions. Every mix of painted branches can turn up.', catches: ['try-all-positions', 'Forgets the branches beside the way', 'Forgets to turn the numbers'] },
    { name: 'One path with 100,000 posts', size: 100000, make: 'worst', breaks: 'Going over all lower posts again at each post. Here that makes five billion steps.', catches: ['try-all-positions', 'collect-all-moves-of-a-branch'] },
    { name: 'A path with a side post at each fork', size: 100000, make: (r, n) => ({ up: upTo(n).map((i) => (i ? (i % 2 ? i - 1 : i - 2) : -1)), painted: upTo(n).filter((i) => i % 6 === 3) }), breaks: 'Turning all numbers one by one at each fork. The long collection is turned 50,000 times here.', catches: ['try-all-positions', 'collect-all-moves-of-a-branch: python, js'], near: ['collect-all-moves-of-a-branch: java, cpp'] },
    { name: 'Each post with two below it', size: 100000, make: (r, n) => ({ up: upTo(n).map((i) => (i ? (i - 1) >> 1 : -1)), painted: upTo(n).filter(() => !r.int(0, 9)) }), breaks: 'Counting on one large and many small branches. At each fork two collections of about the same size meet here.', catches: ['try-all-positions', 'Adds 1 for each post'] },
  ],
  random: (r, n) => {
    const many = n || r.int(1, 6)
    return { up: upTo(many).map((i) => (i ? r.int(0, i - 1) : -1)), painted: upTo(many).filter(() => !r.int(0, 3)) }
  },
  worst: (n) => ({ up: upTo(n).map((i) => i - 1), painted: [] }),
  approaches: [{ code: { js: `
const BITS = 17;

function put(bag, x) {
  let block = (x ^ bag.turn) | (1 << BITS);
  if (bag.full.has(block)) return;
  bag.stored.push(x ^ bag.turn);
  bag.full.add(block);
  while (bag.full.has(block ^ 1)) {   // the other half is full too
    block >>= 1;
    bag.full.add(block);
  }
}

function picks(up, painted) {
  const n = up.length, marks = new Set(painted), below = up.map(() => []), bags = [];
  const worth = new Int32Array(n), rest = new Int32Array(n), left = new Int32Array(n);
  for (let v = 1; v < n; v++) below[up[v]].push(v);
  for (let v = n - 1; v >= 0; v--) {
    for (const c of below[v]) rest[v] ^= worth[c];   //@ rest
    let bag = { turn: 0, stored: [], full: new Set() };
    for (const c of below[v]) {
      let other = bags[c];
      bags[c] = null;
      other.turn ^= rest[v] ^ worth[c];              //@ turn
      if (other.stored.length > bag.stored.length) [bag, other] = [other, bag];
      for (const x of other.stored) put(bag, x ^ other.turn);   //@ pour
    }
    if (!marks.has(v)) put(bag, rest[v]);            //@ own
    let block = 1;
    for (let bit = BITS - 1; bit >= 0; bit--) {
      block = 2 * block + ((bag.turn >> bit) & 1);
      if (!bag.full.has(block)) continue;
      block ^= 1;
      worth[v] += 1 << bit;
    }
    bags[v] = bag;                                   //@ worth
  }
  for (let v = 1; v < n; v++) left[v] = left[up[v]] ^ rest[up[v]] ^ worth[v];   //@ left
  const out = [];
  for (let v = 0; v < n; v++) if (!marks.has(v) && left[v] === rest[v]) out.push(v);
  return out;                                        //@ end
}
` } }],
}
