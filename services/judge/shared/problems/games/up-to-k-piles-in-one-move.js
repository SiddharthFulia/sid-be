// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const plates = (n) => (n === 1 ? '1 plate' : `${n} plates`)
const onesIn = (all, group) => upTo(all.length).filter((i) => Math.floor(all[i] / group) % 2)
const balanced = (all, k) => upTo(30).every((b) => onesIn(all, 2 ** b).length % (k + 1) === 0)
export default {
  level: 'hard',
  sections: ['bits', 'number-theory'],
  call: {
    name: 'platesAfterTurn',
    takes: {
      plates: { type: 'int[]', label: 'Biscuits on each plate', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 5 },
      k: { type: 'int', label: 'Most plates in one turn', min: 1, max: 50, most: 50 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { plates: [5, 4, 1], k: 2 }, out: [1, 1, 1], why: 'Take 4 from the first plate and 3 from the second. Three plates with one biscuit are left. Your cousin empties one or two of them, and you take the rest.' },
    { in: { plates: [3, 2, 2, 1, 1], k: 2 }, out: [], why: 'Your cousin has a good answer to every turn here, although no two plates can be paired off with a copy for each.' },
    { in: { plates: [4, 9], k: 3 }, out: [0, 0], why: 'You may take from three plates, and there are only two. So take everything at once.' },
    { in: { plates: [0, 6, 2], k: 1 }, out: [0, 2, 2], why: 'With `k` = 1 this is the usual game with piles of stones. Two equal plates are lost for the other one.' },
  ],
  same: (got, want, { plates: old, k }) => {
    if (!Array.isArray(got)) return false
    if (!got.length || !want.length) return got.length === want.length
    const taken = got.filter((p, i) => p !== old[i]).length
    return got.length === old.length && taken > 0 && taken <= k && got.every((p, i) => Number.isInteger(p) && p >= 0 && p <= old[i]) && balanced(got, k)
  },
  hidden: [
    { name: 'One biscuit', in: { plates: [1], k: 1 }, breaks: 'Dividing by k. 1 divides every number, so nothing seems to be wrong with this table.', catches: ['Divides by k instead of k + 1'] },
    { name: 'Nothing on the plates', in: { plates: [0, 0, 0], k: 2 }, breaks: 'Returning the plates as they are. Nobody can take anything, so no turn wins and the list has to be empty.' },
    { name: 'More plates allowed than there are', in: { plates: [8, 3, 5], k: 50 }, breaks: 'Code that wants to find k plates to take from. All three can be emptied at once.', catches: ['Uses the rule for one pile'] },
    { name: 'Equal pairs, but k is 2', in: { plates: [5, 5, 2, 2], k: 2 }, breaks: 'Pairing equal plates off as with one pile. Your cousin may take from two plates, so copying does not help.', catches: ['Uses the rule for one pile'] },
    { name: 'The sum can be divided by 3', in: { plates: [6, 2, 1], k: 2 }, breaks: 'Looking at the sum of all biscuits. 9 can be divided by 3, and still there is a turn that wins.', catches: ['Looks at the sum of all plates'] },
    { name: 'Three plates, none empty', in: { plates: [7, 7, 3], k: 2 }, breaks: 'Counting plates that are not empty. That is right only if each holds the same.', catches: ['Counts the plates that are not empty'] },
    { name: 'One plate pays for two columns', in: { plates: [6, 5, 3, 1], k: 2 }, breaks: 'Mending each column with new plates. Then the turn uses three of them, and only two are allowed.', catches: ['Mends each column by itself'] },
    { name: 'Just k + 1 plates', in: { plates: [9, 4, 4, 9], k: 3 }, breaks: 'Taking k instead of k + 1 as the number that has to divide each count.', catches: ['Divides by k instead of k + 1'] },
    { name: 'One full plate', make: () => ({ plates: [1000000000], k: 1 }), want: () => [0], breaks: 'Trying every number that can be left. Taking all at once wins, and 30 binary digits are enough to see that.', catches: ['play-every-table'] },
    { name: 'Most plates, all full', size: 100000, make: (r, n) => ({ plates: Array(n).fill(1000000000), k: 50 }), want: ({ plates: all, k }) => all.map((p, i) => (i < all.length % (k + 1) ? 0 : p)), breaks: 'Playing the game through. 100,000 full plates can be in more states than there are atoms.', catches: ['play-every-table'] },
    { name: 'Most plates, already in balance', size: 100000, make: (r, n) => { const k = Math.min(49, n - 1), all = []; while (all.length + k + 1 <= n) all.push(...Array(k + 1).fill(r.int(1, 1000000000))); while (all.length < n) all.push(0); return { plates: r.shuffle(all), k } }, want: () => [], breaks: 'Always naming a turn. Every number lies there 50 times, so each column fits for k = 49, and no turn wins.', catches: ['play-every-table'] },
    { name: 'Most plates, by chance', size: 100000, make: (r, n) => ({ plates: r.ints(n, 0, 1000000000), k: 50 }), breaks: 'Using more plates than allowed. All 30 columns need mending here, and 50 plates have to do for them.', catches: ['play-every-table', 'Mends each column by itself'] },
    { name: 'Most plates, one in a turn', size: 100000, make: (r, n) => ({ plates: r.ints(n, 0, 1000000000), k: 1 }), breaks: 'Dividing by k. With k = 1 every number can be divided by 1, and nothing seems to need mending.', catches: ['play-every-table', 'Divides by k instead of k + 1'] },
  ],
  random: (r, n) => { if (n) return { plates: r.ints(n, 0, 1000000000), k: r.int(1, 50) }; const m = r.int(1, 5); return { plates: r.ints(m, 0, [0, 9, 7, 7, 4, 2][m]), k: r.int(1, 3) } },
  worst: (n) => ({ plates: Array(n).fill(1000000000), k: 50 }),
  approaches: [{ code: { js: `
function platesAfterTurn(plates, k) {
  const after = [...plates], free = [];              //@ begin
  for (let b = 29; b >= 0; b--) {
    const group = 1 << b, ones = [];                 //@ count
    for (let i = 0; i < after.length; i++) {
      if (after[i] & group) ones.push(i);            //@ count
    }
    const over = ones.length % (k + 1);              //@ count
    if (over === 0) continue;
    const missing = k + 1 - over;
    if (missing <= free.length) {
      for (let j = 0; j < missing; j++) after[free[j]] += group;   //@ fill
    } else {
      for (let j = 0; j < over; j++) {
        after[ones[j]] -= after[ones[j]] % (2 * group);   //@ lower
        free.push(ones[j]);                          //@ lower
      }
    }
  }
  return free.length ? after : [];                   //@ end
}
` } }],
}
