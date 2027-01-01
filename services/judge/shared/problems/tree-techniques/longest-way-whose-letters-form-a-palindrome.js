// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const ALL = 'abcdefghijklmnopqrstuv'
const bit = (letter) => 1 << ALL.indexOf(letter)
const mixed = (r, n, kinds) => `-${range(1, n).map(() => ALL[r.int(0, kinds - 1)]).join('')}`
function alongTheRow({ above, letters }) {
  const n = above.length, far = new Map(), odd = [0], best = Array(n).fill(0)
  for (let i = 1; i < n; i++) odd[i] = odd[i - 1] ^ bit(letters[i])
  for (let i = n - 1; i >= 0; i--) {
    let most = best[i + 1] ?? 0
    if (!far.has(odd[i])) far.set(odd[i], i)
    for (let b = -1; b < 22; b++) most = Math.max(most, (far.get(b < 0 ? odd[i] : odd[i] ^ (1 << b)) ?? 0) - i)
    best[i] = most
  }
  return best
}
export default {
  level: 'very hard',
  sections: ['bits', 'hashing'],
  call: {
    name: 'longestWalks',
    takes: {
      above: { type: 'int[]', label: 'Platform before it', min: -1, max: 39998, least: 1, upTo: 40000, most: 8 },
      letters: { type: 'string', label: 'Card on the bridge to it', letters: 'a-v-', lettersSay: 'a - first, then letters from a to v', least: 1, upTo: 40000, most: 8 },
    },
    gives: 'int[]',
    valid({ above, letters }) {
      if (above.length !== letters.length) return 'The row and the word need the same length, one entry for each platform.'
      if (above[0] !== -1) return 'Platform 0 is the entrance. Write -1 there.'
      if (letters[0] !== '-') return 'No bridge leads to platform 0. Write a - as its letter.'
      if (letters.lastIndexOf('-') > 0) return 'Every platform but the first needs a letter from a to v.'
      const odd = above.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd < 0 ? undefined : `Platform ${odd} needs a platform before it with a smaller number.`
    },
  },
  examples: [
    { in: { above: [-1, 0, 0, 1, 2, 4, 4, 6], letters: '-cbaabbc' }, out: [6, 1, 3, 0, 3, 0, 1, 0], why: 'From 3 to 7 you cross six bridges and get a, c, b, a, b, c. They can be laid as abccba. Behind platform 2 the longest walk goes from 5 to 7 with b, b, c, which can be laid as bcb.' },
    { in: { above: [-1, 0, 1, 2, 3], letters: '-ebeb' }, out: [4, 3, 1, 1, 0], why: 'All platforms hang in one row. The cards e, b, e, b do not fit in this order, but they can be laid as ebbe.' },
    { in: { above: [-1, 0, 0], letters: '-km' }, out: [1, 0, 0], why: 'The letters k and m together do not fit. A single card always does.' },
  ],
  hidden: [
    { name: 'One platform', in: { above: [-1], letters: '-' }, breaks: 'Code that expects a bridge. Standing still is all one can do here.' },
    { name: 'All from the entrance', in: { above: [-1, 0, 0, 0, 0, 0], letters: '-dbdec' }, breaks: 'Looking only at walks that go straight down. Only 1 and 3 have the same letter, and the walk between them passes the entrance.', catches: ['Takes only walks that go straight down'] },
    { name: 'The same three cards twice', in: { above: [-1, 0, 1, 2, 3, 4, 5], letters: '-abcabc' }, breaks: 'Testing the word in the order in which the cards are picked up. All six can be laid as abccba.', catches: ['Wants the cards in the order of the walk'] },
    { name: 'One letter is left over', in: { above: [-1, 0, 1, 1, 0, 3], letters: '-abaac' }, breaks: 'Allowing only letters that come in pairs. One single letter may lie in the middle.', catches: ['Wants every letter in pairs'] },
    { name: 'The best one lies far behind', in: { above: [-1, 0, 0, 2, 2, 3, 5], letters: '-beaddd' }, breaks: 'Keeping for a platform only the walks that pass it. The longest one of all lies behind platform 2.', catches: ['Forgets walks that lie further in'] },
    { name: 'Two ends in the same branch', in: { above: [-1, 0, 1, 1, 1, 1], letters: '-bbcab' }, breaks: 'Joining two platforms at the entrance that both hang behind 1. The bridge to 1 would be crossed twice.', catches: ['Joins two ends of the same branch'] },
    { name: 'Three hundred by chance', size: 300, make: 'random', breaks: 'Every shortcut for the choice of the two ends, in a tree with many branches.', catches: ['Takes only walks that go straight down', 'Wants the cards in the order of the walk', 'Wants every letter in pairs', 'Forgets walks that lie further in', 'Joins two ends of the same branch'] },
    { name: 'Largest size, one long row', size: 40000, make: (r, n) => ({ above: range(-1, n - 1), letters: mixed(r, n, 22) }), want: alongTheRow, breaks: 'A new table for every platform, or trying all pairs of ends. A recursion would go 40,000 platforms deep.', catches: ['from-every-platform'] },
    { name: 'Largest size, two bridges from each', size: 40000, make: (r, n) => ({ above: range(0, n).map((i) => (i ? (i - 1) >> 1 : -1)), letters: mixed(r, n, 22) }), breaks: 'Filling more than one branch in again at each place. Here every branch has a twin, so that is the most work there can be.', catches: ['from-every-platform'] },
    { name: 'Largest size, by chance', size: 40000, make: (r, n) => ({ above: range(0, n).map((i) => (i ? r.int(Math.max(0, i - 40), i - 1) : -1)), letters: mixed(r, n, 9) }), breaks: 'Long ways with many side branches, and letters that come back often.', catches: ['from-every-platform'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.6)
    return { above: range(0, n).map((i) => (i ? r.int(near ? Math.max(0, i - 2) : 0, i - 1) : -1)), letters: mixed(r, n, r.pick([2, 3, 5])) }
  },
  worst: (n) => ({ above: range(0, n).map((i) => (i ? (i - 1) >> 1 : -1)), letters: `-${range(1, n).map((i) => ALL[(i * 7) % 22]).join('')}` }),
  approaches: [{ code: { js: `
function longestWalks(above, letters) {
  const n = above.length, list = (x) => new Int32Array(n).fill(x);
  const size = list(1), heavy = list(-1), place = list(0), free = list(1);
  const at = list(0), depth = list(0), odd = list(0), best = list(0);
  for (let i = n - 1; i > 0; i--) size[above[i]] += size[i];
  for (let i = 1; i < n; i++) {
    const p = above[i];
    if (heavy[p] < 0 || size[i] > size[heavy[p]]) heavy[p] = i;
    place[i] = free[p];
    free[p] += size[i];
    free[i] = place[i] + 1;
    at[place[i]] = i;
    depth[i] = depth[p] + 1;
    odd[i] = odd[p] ^ (1 << (letters.charCodeAt(i) - 97));
  }

  const none = -1e9, deepest = new Int32Array(1 << 22).fill(none);    //@ begin
  for (let head = n - 1; head >= 0; head--) {
    if (head > 0 && heavy[above[head]] === head) continue;
    const chain = [head];
    while (heavy[chain.at(-1)] >= 0) chain.push(heavy[chain.at(-1)]);
    for (const u of chain.reverse()) {
      if (heavy[u] >= 0) best[u] = best[heavy[u]];
      let p = place[u];
      const end = p + size[u];
      while (p < end) {
        const w = at[p], first = p;
        p += w === u ? 1 : size[w];
        if (w === heavy[u]) continue;
        let most = Math.max(best[u], best[w]);
        for (let q = first; q < p; q++) {
          const v = at[q];
          let reach = deepest[odd[v]];
          for (let b = 0; b < 22; b++) {
            const other = deepest[odd[v] ^ (1 << b)];
            if (other > reach) reach = other;
          }
          most = Math.max(most, depth[v] + reach - 2 * depth[u]);    //@ look
        }
        for (let q = first; q < p; q++) {
          const v = at[q];
          deepest[odd[v]] = Math.max(deepest[odd[v]], depth[v]);     //@ put
        }
        best[u] = most;
      }
    }
    for (let q = place[head]; q < place[head] + size[head]; q++) {
      deepest[odd[at[q]]] = none;                        //@ clear
    }
  }
  return [...best];                                      //@ end
}
` } }],
}
