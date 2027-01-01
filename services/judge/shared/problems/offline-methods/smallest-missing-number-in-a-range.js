// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
export default {
  level: 'very hard',
  sections: ['range-queries'],
  call: {
    name: 'firstSilence',
    takes: {
      cards: { type: 'int[]', label: 'Cards, from left to right', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 7 },
      rounds: { type: 'int[][]', label: 'Rounds: [first, last]', min: 0, max: 49999, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ cards, rounds }) {
      for (const r of rounds) {
        if (r.length !== 2) return 'Rounds: each one needs two places, the first and the last.'
        if (r[0] > r[1]) return `Rounds: ${r[0]} to ${r[1]} ends before it begins.`
        if (r[1] >= cards.length) return `Rounds: there is no place ${r[1]}. The last one is ${cards.length - 1}.`
      }
    },
  },
  examples: [
    { in: { cards: [1, 0, 3, 0, 2, 1, 4], rounds: [[3, 6], [0, 3], [4, 6], [1, 4]] }, out: [3, 2, 0, 1], why: 'In the first round the cards 0, 2, 1 and 4 play. 0, 1 and 2 are called and answered, for 3 nobody shouts. In the third round nobody has a 0.' },
    { in: { cards: [0, 0, 1], rounds: [[0, 2], [0, 1], [2, 2]] }, out: [2, 1, 0], why: 'With all three children 0 and 1 are there, so 2 is the first silence. The number of children has nothing to do with it.' },
  ],
  cases: [
    { name: 'One child with a 0', in: { cards: [0], rounds: [[0, 0]] } },
    { name: 'One child without a 0', in: { cards: [1000000000], rounds: [[0, 0]] } },
    { name: 'Everybody has the same card', in: { cards: [0, 0, 0, 0], rounds: [[0, 3], [1, 2], [3, 3]] } },
    { name: 'All numbers in order', in: { cards: [0, 1, 2, 3, 4, 5, 6], rounds: [[0, 6], [0, 3], [1, 6], [6, 6]] } },
    { name: 'All numbers from high to low', in: { cards: [6, 5, 4, 3, 2, 1, 0], rounds: [[0, 6], [3, 6], [0, 5], [5, 6]] } },
    { name: 'A number leaves and comes back', in: { cards: [0, 1, 2, 0, 1, 2, 0], rounds: [[1, 3], [2, 4], [2, 5], [3, 6], [1, 2]] } },
    { name: 'Only the first child has the 0', in: { cards: [0, 1, 2, 3], rounds: [[0, 3], [1, 3], [0, 1]] } },
    { name: 'Eight numbers without a gap', in: { cards: [3, 7, 1, 5, 0, 6, 2, 4], rounds: [[0, 7], [1, 7], [0, 6]] } },
    { name: 'Rounds with the same last child', in: { cards: [2, 0, 1, 0, 3], rounds: [[4, 4], [0, 4], [2, 4], [1, 4], [3, 4]] } },
  ],
  large: [1000, 50000],
  random(r, size) {
    const n = size ?? r.int(1, 7), top = size === undefined ? r.pick([2, 3, 5]) : Math.max(3, Math.round(size / r.pick([5, 20])))
    return {
      cards: r.list(n, () => (r.chance(0.06) ? r.int(0, size === undefined ? 99 : 1000000000) : r.int(0, top))),
      rounds: r.list(size ?? r.int(1, 5), () => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b)] }),
    }
  },
  worst(n) {
    const third = Math.max(1, Math.floor(n / 3))
    return { cards: range(0, n).map((i) => (i * 7) % third), rounds: range(0, n).map((q) => [q % Math.max(1, Math.floor(n / 9)), n - 1 - (q % Math.max(1, Math.floor(n / 11)))]) }
  },
  approaches: [{ code: { js: `
function firstSilence(cards, rounds) {
  const n = cards.length, order = rounds.map((_, q) => q);
  order.sort((a, b) => rounds[a][1] - rounds[b][1]);   //@ order
  let size = 1;
  while (size <= n) size *= 2;
  const tree = Array(2 * size).fill(-1), answer = Array(rounds.length).fill(0);
  let turn = 0;
  for (let i = 0; i < n; i++) {
    if (cards[i] <= n) {                         //@ skip
      let at = size + cards[i];
      tree[at] = i;                              //@ note
      while (at > 1) {
        at >>= 1;
        const low = Math.min(tree[2 * at], tree[2 * at + 1]);
        if (tree[at] === low) break;
        tree[at] = low;                          //@ up
      }
    }
    while (turn < order.length && rounds[order[turn]][1] === i) {
      const first = rounds[order[turn]][0];
      let at = 1;
      while (at < size) {
        at *= 2;                                 //@ left
        if (tree[at] >= first) {                 //@ look
          at++;                                  //@ right
        }
      }
      answer[order[turn++]] = at - size;         //@ save
    }
  }
  return answer;                                 //@ end
}
` } }],
}
