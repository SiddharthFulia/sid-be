// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const walkTo = (side, [x, y]) => (y === 0 ? x : x === side ? side + y : y === side ? 3 * side - x : 4 * side - y)
const placeAt = (side, far) => { const s = Math.floor(far / side), r = far - s * side; return s === 0 ? [r, 0] : s === 1 ? [side, r] : s === 2 ? [side - r, side] : [0, side - r] }
function some(r, side, n) {
  if (4 * side < 3 * n) return r.shuffle(range(0, 4 * side)).slice(0, n).map((far) => placeAt(side, far))
  const seen = new Set()
  while (seen.size < n) seen.add(r.int(0, 3) * side + r.int(0, side - 1))
  return [...seen].map((far) => placeAt(side, far))
}
export default {
  level: 'very hard',
  sections: ['geometry', 'two-pointers'],
  call: {
    name: 'widestChoice',
    takes: {
      side: { type: 'int', label: 'Length of a side', min: 1, max: 1000000000, most: 8 },
      places: { type: 'int[][]', label: 'Places on the edge, x and y', min: 0, max: 1000000000, least: 4, upTo: 40000, most: 8 },
      k: { type: 'int', label: 'Number of carts', min: 4, max: 40000, most: 8 },
    },
    gives: 'int',
    valid({ side, places, k }) {
      if (places.some((p) => p.length !== 2)) return 'Places: each one needs two numbers, x and y.'
      if (places.some(([x, y]) => x > side || y > side || (x !== 0 && x !== side && y !== 0 && y !== side))) return `Places: each one has to lie on the edge, so x or y is 0 or ${side}, and none is larger than ${side}.`
      if (new Set(places.map((p) => p.join())).size < places.length) return 'Places: no two of them may be the same.'
      return k > places.length ? 'There are more carts than places.' : undefined
    },
  },
  examples: [
    { in: { side: 6, places: [[6, 1], [0, 0], [5, 6], [1, 0], [0, 4], [6, 0], [1, 6]], k: 4 }, out: 5, why: 'Take (1, 0), (6, 0), (5, 6) and (0, 4). The closest are (1, 0) and (6, 0), and (0, 4) and (1, 0), with 5 steps each. With the corner (0, 0) instead of (1, 0) the cart at (0, 4) would be only 4 steps away.' },
    { in: { side: 8, places: [[8, 8], [2, 0], [0, 5], [8, 3], [7, 0]], k: 5 }, out: 4, why: 'Every place is needed. From (7, 0) to (8, 3) it is 1 step across and 3 up.' },
    { in: { side: 8, places: [[5, 0], [0, 0], [8, 0], [2, 0], [6, 0]], k: 4 }, out: 2, why: 'All places lie on one side of the town. (0, 0), (2, 0), (5, 0) and (8, 0) are at least 2 steps apart. Four carts on 8 steps can’t all keep 3.' },
  ],
  hidden: [
    { name: 'One place on each side', in: { side: 7, places: [[0, 4], [3, 0], [4, 7], [7, 3]], k: 4 }, breaks: 'Noting the places of the upper side in the wrong order. Once around it goes from right to left there.', catches: ['Goes along the third and fourth side backwards'] },
    { name: 'The first place is a trap', in: { side: 6, places: [[0, 0], [3, 0], [6, 5], [2, 6], [0, 6], [0, 3], [0, 2]], k: 4 }, breaks: 'Always taking the first place. Beginning at (0, 0) gives 3, without it there are 5 steps between any two.', catches: ['Always takes the first place', 'Always adds the place farthest away'] },
    { name: 'The ring closes', in: { side: 6, places: [[1, 0], [6, 4], [0, 0], [6, 6], [0, 2], [6, 5], [5, 6], [3, 6]], k: 4 }, breaks: 'Forgetting the way from the last cart to the first. The edge has no end at (0, 0).', catches: ['Forgets the way from the last to the first', 'Shares the edge evenly'] },
    { name: 'Five carts, six places', in: { side: 7, places: [[7, 7], [2, 0], [0, 2], [3, 0], [1, 7], [7, 2]], k: 5 }, breaks: 'Keeping both places that stand side by side. One has to go, and it matters which one.', catches: ['Always takes the first place', 'Goes along the third and fourth side backwards'] },
    { name: 'The smallest town', in: { side: 1, places: [[1, 1], [0, 0], [0, 1], [1, 0]], k: 4 }, breaks: 'A search that begins with 0 or ends below 1. All four corners are taken, one step apart.' },
    { name: 'Far from even', in: { side: 5, places: [[1, 5], [1, 0], [0, 2], [2, 0], [5, 5], [0, 5], [2, 5]], k: 4 }, breaks: 'Dividing the way around by the number of carts. 20 divided by 4 is 5, but no four places are that far apart.', catches: ['Shares the edge evenly', 'Always takes the first place'] },
    { name: 'A very large town', in: { side: 1000000000, places: [[500000000, 0], [400000000, 1000000000], [0, 300000000], [1000000000, 400000000], [100000000, 0], [0, 900000000]], k: 4 }, breaks: 'Noting the way around in 32 bits. The fourth side begins at 3 billion, and there the numbers become negative.', catches: ['Notes the way around in 32 bits', 'Forgets the way from the last to the first', 'Shares the edge evenly'] },
    { name: 'A large town, all corners and one more', in: { side: 900000000, places: [[0, 900000000], [900000000, 900000000], [0, 0], [900000000, 0], [450000000, 900000000]], k: 5 }, breaks: 'Noting the way around in 32 bits. The upper left corner is 2.7 billion steps away from the start.', catches: ['Notes the way around in 32 bits'] },
    { name: 'Largest size, four carts', size: 40000, make: (r, n) => ({ side: 1000000000, places: some(r, 1000000000, n), k: 4 }), breaks: 'Trying all choices of four places. There are more than a hundred quadrillion of them.', catches: ['try-all-choices', 'Notes the way around in 32 bits'] },
    { name: 'Largest size, ten thousand carts', size: 40000, make: 'worst', breaks: 'Walking around from every place. For one guess that is 40,000 walks with up to 10,000 jumps each.', catches: ['try-all-choices', 'walk-from-every-place', 'Shares the edge evenly'] },
    { name: 'Largest size, only few starts are good', size: 40000, make(r, n) { const k = n >= 8000 ? 8000 : Math.max(4, n >> 2), each = 100000, side = (k * each) / 4, off = r.int(1, each - 1), kept = range(0, k).map((i) => i * each + off), seen = new Set(kept); while (seen.size < n) seen.add(r.int(0, 4 * side - 1)); return { side, places: r.shuffle([...seen]).map((far) => placeAt(side, far)), k } }, want: () => 100000, breaks: 'Trying one start or a few. Only 8,000 of the 40,000 places belong to the best choice, in which all distances are equal.', catches: ['try-all-choices', 'Always takes the first place'] },
    { name: 'Largest size, every place is taken', size: 40000, make: (r, n) => ({ side: 1000000000, places: some(r, 1000000000, n), k: n }), want({ side, places }) { const ring = places.map((p) => walkTo(side, p)).sort((a, b) => a - b); return ring.reduce((m, p, i) => Math.min(m, i ? p - ring[i - 1] : p + 4 * side - ring.at(-1)), side) }, breaks: 'Walking around from every place with 40,000 jumps each time, although nothing can be chosen.', catches: ['try-all-choices', 'walk-from-every-place'] },
    { name: 'Places without gaps', size: 40000, make(r, n) { const side = Math.max(1, n >> 2); return { side, places: r.shuffle(range(0, 4 * side)).map((far) => placeAt(side, far)), k: Math.min(7, 4 * side) } }, want: ({ side, k }) => Math.floor((4 * side) / k), breaks: 'Losing one step at a corner. All 40,000 steps of the edge are places, and seven carts share them as evenly as whole numbers allow.', catches: ['try-all-choices'] },
  ],
  random(r, n) {
    if (n > 8) return { side: 1000000000, places: some(r, 1000000000, n), k: r.int(4, Math.max(4, n >> 2)) }
    const side = r.int(2, 8), count = Math.max(4, n ?? r.int(4, 8))
    return { side, places: some(r, side, count), k: r.int(4, Math.min(count, 6)) }
  },
  worst(n) { const size = Math.max(4, n), side = 1000000000; return { side, places: range(0, size).map((i) => placeAt(side, Math.floor((4 * side * i) / size) + ((i * 7919) % 50000))), k: Math.max(4, size >> 2) } },
  approaches: [{ code: { js: `
function widestChoice(side, places, k) {
  const around = 4 * side;
  const ring = places.map(([x, y]) => wayTo(side, x, y)).sort((a, b) => a - b);   //@ unroll
  let lo = 1, hi = Math.floor(around / k);        //@ begin
  while (lo < hi) {
    const guess = Math.floor((lo + hi + 1) / 2);  //@ guess
    if (fits(ring, around, k, guess)) lo = guess; //@ yes
    else hi = guess - 1;                          //@ no
  }
  return lo;                                      //@ done
}

function wayTo(side, x, y) {
  if (y === 0) return x;
  if (x === side) return side + y;
  return y === side ? 3 * side - x : 4 * side - y;
}

function fits(ring, around, k, guess) {
  const n = ring.length, jump = nextFarEnough(ring, around, guess);   //@ jump
  let cut = 0, thinnest = 0, size = n;
  for (let i = 1; i < k; i++) {
    if (jump[cut] - cut < size) {
      thinnest = cut;                             //@ thin
      size = jump[cut] - cut;                     //@ thin
    }
    cut = jump[cut];                              //@ cut
  }
  if (cut >= n) return false;                     //@ short
  for (let first = thinnest; first < thinnest + size; first++) {
    let at = first;                               //@ start
    for (let i = 0; i < k; i++) at = jump[at];    //@ step
    if (at <= first + n) return true;             //@ round
  }
  return false;                                   //@ none
}

function nextFarEnough(ring, around, guess) {
  const n = ring.length, jump = new Int32Array(2 * n + 1);
  const twice = new Float64Array(2 * n);
  for (let i = 0; i < 2 * n; i++) twice[i] = i < n ? ring[i] : ring[i - n] + around;
  let to = 0;
  for (let i = 0; i < 2 * n; i++) {
    while (to < 2 * n && twice[to] < twice[i] + guess) to++;
    jump[i] = to;
  }
  jump[2 * n] = 2 * n;
  return jump;
}
` } }],
}
