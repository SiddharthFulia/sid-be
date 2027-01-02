// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOD = 1000000007
const range = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'hard',
  sections: ['dp-advanced', 'number-theory'],
  call: {
    name: 'groupsWithoutEvening',
    takes: { free: { type: 'int[]', label: 'Free evenings of each singer', min: 0, max: 262143, least: 1, upTo: 200000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { free: [5, 6, 3, 5] }, out: 3, why: 'In base two these are 101, 110, 011 and 101. Any two of them share an evening. The three groups without one are the singers 0, 1, 2, the singers 1, 2, 3, and all four together.' },
    { in: { free: [0, 4, 0] }, out: 6, why: 'Two singers have no time at all. Every group with one of them has no common evening. Of the seven groups only the one with singer 1 alone is left out.' },
    { in: { free: [7, 7] }, out: 0, why: 'Both have time on the same three evenings, and so does every group.' },
  ],
  hidden: [
    { name: 'One who never has time', in: { free: [0] }, breaks: 'Looking for two singers who do not fit together. Somebody who has ticked nothing is such a group already.', catches: ['Looks only at pairs'] },
    { name: 'One with one evening', in: { free: [4] }, breaks: 'Counting the group with nobody in it, or taking a single singer for a group without an evening. This one can come on evening 2.' },
    { name: 'The same ticks twice', in: { free: [1, 2, 2] }, breaks: 'Throwing equal numbers together. The second and the third singer are two people, which makes three groups.', catches: ['Counts equal ticks only once'] },
    { name: 'Everybody on another evening', in: { free: [1, 2, 4, 8] }, breaks: 'Stopping at groups of two. The four groups of three and the whole choir have no common evening either.', catches: ['Looks only at pairs'] },
    { name: 'Two shared evenings', in: { free: [3, 3] }, breaks: 'Taking away the groups of each evening and adding nothing again. All three groups share both evenings and are taken away twice.', catches: ['Takes each evening away once'] },
    { name: 'Nobody ticked exactly one evening', in: { free: [6, 5, 3] }, breaks: 'Counting only those who ticked exactly a set of evenings. Two singers have time on evening 0, but nobody has ticked it alone.', catches: ['Asks for exactly these ticks'] },
    { name: 'Some tick much, some little', in: { free: [15, 7, 9, 6] }, breaks: 'Handing the numbers on to larger sets and not to smaller ones. The first singer can come on all four evenings, and so on each single one.', catches: ['Hands on to the larger sets'] },
    { name: 'The last evening', in: { free: [131072, 262143, 131071, 65536] }, breaks: 'A table or a loop that ends at evening 16. The first singer has time only on evening 17.' },
    { name: 'Thirty-one singers', in: { free: [11, 5, 1, 5, 11, 7, 5, 6, 7, 5, 11, 5, 1, 3, 11, 1, 11, 5, 9, 5, 12, 3, 3, 11, 11, 5, 1, 1, 1, 3, 1] }, breaks: 'A remainder that is left below zero. All groups leave a smaller remainder here than those of evening 0 alone, so the difference is negative.', catches: ['Leaves the remainder below zero'] },
    { name: 'Two thousand singers, ten evenings', size: 2000, make: (r, n) => ({ free: r.ints(n, 0, 1023).map((x, i) => (i % 3 ? x | r.int(0, 1023) : x)) }), breaks: 'Working out a power of two first and taking the remainder later. It has hundreds of digits here.', catches: ['Takes the remainder only at the end', 'Takes each evening away once', 'Swaps the two loops'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Keeping a list of all common evenings and going through it for each singer. Soon it holds tens of thousands of sets.', catches: ['join-one-by-one', 'set-by-set', 'Swaps the two loops'] },
    { name: 'Largest size, each misses one evening', size: 200000, make: (r, n) => ({ free: r.shuffle(Array.from({ length: n }, (_, i) => 262143 - 2 ** (i % 18))) }), want: ({ free }) => {
      const missing = range(18).map((k) => free.filter((x) => x === 262143 - 2 ** k).length)
      let all = 1n
      for (const many of missing) { let p = 1n; for (let i = 0; i < many; i++) p = (p * 2n) % BigInt(MOD); all = (all * (p - 1n + BigInt(MOD))) % BigInt(MOD) }
      return Number(all)
    }, breaks: 'The same list at its worst: after a few singers all 262,144 sets stand in it, and every later one has to be joined to each.', catches: ['join-one-by-one', 'set-by-set'] },
    { name: 'Largest size, nobody has time', size: 200000, make: (r, n) => ({ free: Array(n).fill(0) }), want: ({ free }) => { let p = 1; for (let i = 0; i < free.length; i++) p = (p * 2) % MOD; return p - 1 }, breaks: 'Numbers of groups that do not fit into any type. Every one of the groups counts, and there are 2 to the power of 200,000, less one.', catches: ['Takes the remainder only at the end', 'Counts equal ticks only once', 'Looks only at pairs'] },
  ],
  random: (r, n) => ({ free: n ? r.ints(n, 0, 262143) : r.ints(r.int(1, 6), 0, r.pick([3, 7, 15])) }),
  worst: (n) => ({ free: Array.from({ length: n }, (_, i) => 262143 - 2 ** (i % 18)) }),
  approaches: [{ code: { js: `
function groupsWithoutEvening(free) {
  const mod = 1000000007, power = [1];
  let most = 0, size = 2, total = 0;
  for (const x of free) {
    if (x > most) most = x;
    power.push((power[power.length - 1] * 2) % mod);
  }
  while (size <= most) size *= 2;
  const can = new Int32Array(size), odd = new Uint8Array(size);
  for (const x of free) can[x]++;                    //@ exact
  for (let bit = 1; bit < size; bit *= 2) {
    for (let chosen = 0; chosen < size; chosen++) {
      if (!(chosen & bit)) can[chosen] += can[chosen + bit];  //@ hand
    }
  }
  for (let chosen = 0; chosen < size; chosen++) {
    odd[chosen] = odd[chosen >> 1] ^ (chosen & 1);
    const some = power[can[chosen]] - 1;
    if (odd[chosen]) total = (total - some) % mod;   //@ minus
    else total = (total + some) % mod;               //@ plus
  }
  return (total + mod) % mod;                        //@ end
}
` } }],
}
