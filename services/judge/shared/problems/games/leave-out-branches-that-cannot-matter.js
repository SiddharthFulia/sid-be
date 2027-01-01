// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const full = (n) => 2 ** Math.floor(Math.log2(n))
const nothingSkipped = (n) => { const out = []; const fill = (lo, hi, mia) => { if (hi - lo === 1) { out.push(lo); return } const mid = (lo + hi) / 2; if (mia) { fill(lo, mid, false); fill(mid, hi, false) } else { fill(mid, hi, true); fill(lo, mid, true) } }; fill(0, n, true); return out }
export default {
  level: 'medium',
  call: {
    name: 'chestsOpened',
    takes: { coins: { type: 'int[]', label: 'Coins in the chests', min: 0, max: 9999, least: 1, upTo: 4096, most: 16 } },
    gives: 'int',
    valid: ({ coins }) => (Number.isInteger(Math.log2(coins.length)) ? undefined : `Every corridor forks into two, so the number of chests is 1, 2, 4, 8, 16 and so on. Here there are ${coins.length}.`),
  },
  examples: [
    { in: { coins: [5, 3, 7, 9, 4, 2, 8, 6] }, out: 5, why: 'On the left Mia gets 5. In the right half Tom can hold her down to 4, so she will not go there, whatever is in the 8 and the 6. The 9 stays closed as well: beside the 7 it is too good for Tom to let her come there.' },
    { in: { coins: [9, 13, 7, 4, 14, 19, 5, 12, 10, 16, 2, 17, 6, 1, 8, 18] }, out: 10, why: 'The left half brings Mia 9. Far down on the right Tom can hold her at 6. That is less than the 9 she has for sure since the first fork, so the chest beside the 6 stays closed.' },
    { in: { coins: [1, 2, 3, 4] }, out: 4, why: 'On the left Mia gets 1. On the right Tom would first find a 3, and that is more. So the last chest has to be opened too.' },
  ],
  cases: [
    { name: 'One chest and no fork', in: { coins: [7] } },
    { name: 'Two chests', in: { coins: [4, 9] } },
    { name: 'As good is not better', in: { coins: [5, 9, 5, 1] } },
    { name: 'An empty chest settles it for Tom', in: { coins: [0, 9, 3, 4] } },
    { name: 'All chests are equal', in: { coins: [6, 6, 6, 6, 6, 6, 6, 6] } },
    { name: 'Nothing can be left out', in: { coins: nothingSkipped(8) } },
    { name: 'The best ways come first', in: { coins: [8, 7, 12, 11, 4, 3, 9, 10, 2, 1, 14, 13, 6, 5, 15, 16] } },
    { name: 'The bound comes from far above', in: { coins: [11, 15, 5, 10, 20, 12, 2, 16, 1, 6, 17, 14, 9, 4, 7, 18] } },
    { name: 'Full to the brim', in: { coins: [9999, 0, 9999, 9999, 9999, 9999, 1, 9999] } },
  ],
  large: [64, 4096],
  random: (r, n) => ({ coins: n ? r.ints(full(n), 0, 9999) : r.ints(2 ** r.int(0, 4), 0, 20) }),
  worst: (n) => ({ coins: nothingSkipped(full(n)) }),
  approaches: [{ code: { js: `
function chestsOpened(coins) {
  let opened = 0;

  function visit(lo, hi, mia, low, high) {
    if (hi - lo === 1) {
      opened++;                                        //@ open
      return coins[lo];
    }
    const mid = (lo + hi) / 2;
    const left = visit(lo, mid, !mia, low, high);
    if (mia) low = Math.max(low, left);                //@ mia
    else high = Math.min(high, left);                  //@ tom
    if (low >= high) return left;                      //@ skip
    const right = visit(mid, hi, !mia, low, high);     //@ right
    return mia ? Math.max(left, right) : Math.min(left, right);   //@ better
  }

  visit(0, coins.length, true, 0, Infinity);           //@ begin
  return opened;                                       //@ end
}
` } }],
}
