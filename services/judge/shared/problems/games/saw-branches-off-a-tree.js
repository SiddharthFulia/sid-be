// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const kidsOf = (into) => { const kids = into.map(() => []); into.forEach((p, i) => { if (p >= 0) kids[p].push(i) }); return kids }
const walls = (into) => upTo(into.length).filter((i) => into[i] < 0)
function plan(into) {
  const kids = kidsOf(into), order = walls(into)
  for (const c of order) order.push(...kids[c])
  const worth = into.map(() => 1), inside = into.map(() => 0), wish = into.map(() => -1)
  let x = 0
  for (const c of [...order].reverse()) { worth[c] = inside[c] + 1; if (into[c] < 0) x ^= worth[c]; else inside[into[c]] ^= worth[c] }
  if (x) for (const c of order) { const p = into[c]; wish[c] = p < 0 ? worth[c] ^ x : wish[p] > 0 ? worth[c] ^ inside[p] ^ (wish[p] - 1) : -1 }
  return { order, worth, inside, x, wish, wins: upTo(into.length).filter((c) => wish[c] === 0) }
}
const best = ({ into }) => plan(into).wins[0] ?? -1
const renamed = (into, number) => { const out = []; into.forEach((p, i) => { out[number[i]] = p < 0 ? -1 : number[p] }); return out }
const twice = (into) => [...into, ...into.map((p) => (p < 0 ? -1 : p + into.length))]
export default {
  level: 'hard',
  sections: ['tree-techniques', 'binary-trees'],
  call: {
    name: 'firstPlug',
    takes: { into: { type: 'int[]', label: 'Plugged into (−1: the wall)', least: 1, upTo: 100000, min: -1, max: 99999, most: 9 } },
    gives: 'int',
    valid({ into }) {
      if (into.some((p) => p >= into.length)) return `There are only the chains 0 to ${into.length - 1}.`
      const kids = kidsOf(into), seen = walls(into)
      for (const c of seen) for (const k of kids[c]) seen.push(k)
      if (seen.length < into.length) return 'Every chain has to lead to the wall in the end.'
    },
  },
  examples: [
    { in: { into: [-1, 0, 1, -1, 2, 3, 2] }, out: 2, why: 'With plug 2 the chains 2, 4 and 6 go. What stays are two equal rows, 0 with 1 and 3 with 5. Whatever your neighbour pulls in one row, you pull in the other.' },
    { in: { into: [-1, -1, 0, 1, 1, 1] }, out: -1, why: 'One chain hangs on chain 0, and three hang on chain 1. Two of those three cancel each other out, so both sides are worth the same, and every pull of yours has an answer.' },
    { in: { into: [3, 3, -1, -1, 2] }, out: 0, why: 'Pull plug 0. Then only chain 1 hangs on 3, just as chain 4 hangs on 2, and the rows are equal. Plug 1 and plug 4 win too, but 0 is the smallest number.' },
  ],
  hidden: [
    { name: 'A single chain', in: { into: [-1] }, breaks: 'Calling a single chain lost. You pull its plug, and your neighbour finds nothing.' },
    { name: 'Four chains against two', in: { into: [-1, -1, 1, 0, 1, 1] }, breaks: 'Counting all chains behind a plug. Chain 1 has three chains on it, but two of them cancel out, and it is worth no more than chain 0.', catches: ['Counts all chains behind a plug'] },
    { name: 'The longest way is not enough', in: { into: [-1, 2, -1, 5, 2, -1, 0] }, breaks: 'Looking only at the longest way from the wall. Chain 2 has two single chains on it, and they cancel out, so it is worth 1.', catches: ['Counts only the longest way'] },
    { name: 'Not at the wall', in: { into: [-1, -1, 0, 2] }, breaks: 'Pulling only plugs in the wall. Here the plug in the middle of the long row leaves two single chains.', catches: ['Pulls plugs only at the wall'] },
    { name: 'The numbers run towards the wall', in: { into: [1, 2, -1] }, breaks: 'Believing that a chain hangs on one with a smaller number. Here chain 2 is in the wall, and the others hang on it in a row.', catches: ['Believes that numbers grow outwards'] },
    { name: 'Three plugs that win', in: { into: [5, -1, 1, 4, -1, -1] }, breaks: 'Returning any plug that wins. All three in the wall do, and 1 is the smallest number.', catches: ['Takes the first plug it finds from the wall'] },
    { name: 'A pull that makes a tree worth more', in: { into: [4, 0, 4, 2, -1, -1, 5, 6] }, breaks: 'Looking only for a smaller worth, as with piles. Two equal rows hang on chain 4. If one of them goes, the other one counts, and the tree is worth 3 instead of 1.' },
    { name: 'Three equal rows', in: { into: [-1, 0, -1, 2, -1, 4] }, breaks: 'Returning any plug that wins. Two of three equal rows cancel out, so you can take away any of the three.', catches: ['Takes the first plug it finds from the wall'] },
    { name: 'One long row, the wall at the end', size: 100000, make: (r, n) => ({ into: upTo(n).map((i) => (i < n - 1 ? i + 1 : -1)) }), want: ({ into }) => into.length - 1, breaks: 'A function that calls itself for every chain. And whoever tries the plugs one by one finds the right one last.', catches: ['every-set', 'pull-and-count-again', 'Calls itself for every chain', 'Believes that numbers grow outwards'] },
    { name: 'Everything twice', size: 100000, make: (r, n) => { const half = upTo(Math.max(1, n >> 1)).map((i) => (i < 40 ? -1 : Math.max(0, i - r.int(1, 60)))), all = twice(half); return { into: renamed(all, r.shuffle(upTo(all.length))) } }, want: () => -1, breaks: 'Trying every plug. Each tree has a partner that is just like it, so none of them wins, and every one has to be tried.', catches: ['every-set', 'pull-and-count-again'] },
    { name: 'Deep and by chance, the winners last', size: 100000, make: (r, n) => { const into = upTo(n).map((i) => (i < 3 ? -1 : i - r.int(1, Math.min(i, 4)))), wins = new Set(plan(into).wins), number = [], free = r.shuffle(upTo(n).filter((i) => !wins.has(i))); [...free, ...wins].forEach((i, k) => { number[i] = k }); return { into: renamed(into, number) } }, want: best, breaks: 'Calling a function for every chain from inside another one. The rows are some 40,000 chains long here.', catches: ['every-set', 'pull-and-count-again', 'Calls itself for every chain'] },
    { name: 'One row with side chains, one without', size: 100000, make: (r, n) => { const into = []; for (let i = 0; i < n; i++) into.push(i < 2 ? -1 : i % 3 === 2 ? Math.max(0, i - 2) : i - 3 < 0 ? 0 : i - 3); return { into: renamed(into, upTo(n).map((i) => n - 1 - i)) } }, want: best, breaks: 'Going down from the wall with a function that calls itself. Each place of the long row needs a call of its own.', catches: ['every-set', 'pull-and-count-again', 'Calls itself for every chain', 'Counts all chains behind a plug'] },
  ],
  random: (r, n) => {
    const k = n || r.int(1, 8), all = upTo(k).map((i) => (i === 0 || r.chance(n ? 0.001 : 0.3) ? -1 : r.int(0, i - 1)))
    return { into: renamed(all, r.shuffle(upTo(k))) }
  },
  worst: (n) => ({ into: upTo(n).map((i) => (i < n - 1 ? i + 1 : -1)) }),
  approaches: [{ code: { js: `
function firstPlug(into) {
  const n = into.length, open = new Int32Array(n), order = [];
  for (const p of into) if (p >= 0) open[p]++;
  for (let i = 0; i < n; i++) if (open[i] === 0) order.push(i);
  for (const c of order) {                            // from the free ends to the wall
    const p = into[c];
    if (p >= 0 && --open[p] === 0) order.push(p);     //@ order
  }
  const inside = new Int32Array(n);                   // XOR of all that hangs on a chain
  let x = 0;
  for (const c of order) {
    if (into[c] < 0) x ^= inside[c] + 1;
    else inside[into[c]] ^= inside[c] + 1;            //@ worth
  }
  if (x === 0) return -1;                             //@ none
  const wish = new Int32Array(n);                     // what a chain should be worth, or -1
  let best = n;
  for (const c of order.reverse()) {                  // from the wall to the free ends
    const p = into[c], worth = inside[c] + 1;
    if (p < 0) wish[c] = worth ^ x;                   //@ wall
    else wish[c] = wish[p] > 0 ? worth ^ inside[p] ^ (wish[p] - 1) : -1;   //@ down
    if (wish[c] === 0) best = Math.min(best, c);      //@ zero
  }
  return best;                                        //@ done
}
` } }],
}
