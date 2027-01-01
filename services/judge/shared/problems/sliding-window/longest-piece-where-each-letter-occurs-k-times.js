// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const ABC = 'abcdefghijklmnopqrstuvwxyz'
const ruler = (n) => Array.from({ length: n }, (_, i) => ABC[31 - Math.clz32((i + 1) & -(i + 1))]).join('')
export default {
  level: 'hard',
  sections: ['strings'],
  call: {
    name: 'longestPiece',
    takes: {
      flags: { type: 'string', label: 'Flags in order', letters: 'a-z', lettersSay: 'only small letters from a to z', least: 1, upTo: 100000, most: 12 },
      k: { type: 'int', label: 'Children k', min: 1, max: 100000, most: 12 },
    },
    gives: 'int',
  },
  examples: [
    { in: { flags: 'aadcacbcb', k: 2 }, out: 4, why: 'The piece cbcb has each of its letters twice. With the a before it, the a would be there only once.' },
    { in: { flags: 'noon', k: 2 }, out: 4, why: 'Two n and two o: the whole chain will do.' },
    { in: { flags: 'kayak', k: 3 }, out: 0, why: 'No letter occurs three times.' },
  ],
  hidden: [
    { name: 'One child', in: { flags: 'sunny', k: 1 }, breaks: 'Any extra rule for letters that come twice. One child is happy with every piece, so take the whole chain.', catches: ['Wants each letter exactly k times'] },
    { name: 'One flag for two', in: { flags: 'q', k: 2 }, breaks: 'Returning 1 because there is a flag. One of the two children gets none.' },
    { name: 'More children than flags', in: { flags: 'aabb', k: 5 }, breaks: 'Returning the longest piece found so far. There is none, so the answer is 0.' },
    { name: 'More than needed', in: { flags: 'eeeefe', k: 2 }, breaks: 'Giving a letter up when it comes for the third time. At least two are needed, four are fine.', catches: ['Wants each letter exactly k times'] },
    { name: 'The shorter part is the good one', in: { flags: 'pqrspqxmm', k: 2 }, breaks: 'Going on with the longest part only. The good piece mm lies in the shortest one.', catches: ['Goes on with the longest part only', 'Forgets the part behind the last cut'] },
    { name: 'Two long parts are no good', in: { flags: 'abcdtssabucd', k: 2 }, breaks: 'Following one of the longest parts. abcd has each letter once, and the good piece ss lies in the part behind it.', catches: ['Goes on with the longest part only'] },
    { name: 'Frequent in all, rare in the part', in: { flags: 'babzcbcc', k: 2 }, breaks: 'Taking the parts as they are. a is rare at once, and b is rare behind the z, so cc is left.', catches: ['Cuts only once'] },
    { name: 'Good at the end', in: { flags: 'xyzgogogo', k: 3 }, breaks: 'A cut that closes a part only when a rare letter comes. No rare letter follows behind gogogo.', catches: ['Forgets the part behind the last cut'] },
    { name: 'Fewer kinds are better', in: { flags: 'abcabbbbb', k: 2 }, breaks: 'Looking only for pieces with all three letters. The c is there once, and bbbbb has one letter only.', catches: ['Tries the largest number of kinds only'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Beginning at every flag. About 50 rare letters hang in the chain, and the longest gap between two of them is the answer.', catches: ['from-every-flag'] },
    { name: 'Largest size, a long bad part', size: 100000, make: (r, n, k = Math.max(1, Math.floor((n - 1) / 3))) => ({ flags: `${'ab'.repeat(k - 1)}z${'a'.repeat(n - 2 * k - 1)}zb`, k }), breaks: 'Following the longest part. It has 66,664 flags with one a and one b too few, and the good one behind it only 33,333.', catches: ['from-every-flag', 'Goes on with the longest part only'] },
    { name: 'Largest size, one letter', size: 100000, make: (r, n) => ({ flags: 'w'.repeat(n), k: n }), want: ({ k }) => k, breaks: 'A count that is off by one. All 100,000 flags are needed.', catches: ['from-every-flag'] },
    { name: 'Largest size, a ruler', size: 100000, make: (r, n) => ({ flags: ruler(n), k: 2 }), want: () => 0, breaks: 'Cutting only once. In every part another letter stands alone in the middle, 17 levels deep, and nothing is left at the end.', catches: ['from-every-flag', 'Cuts only once'] },
    { name: 'Largest size, the alphabet repeated', size: 100000, make: 'worst', want: ({ flags }) => flags.length, breaks: 'A window that stops growing. All 26 letters occur often, so the whole chain is good.', catches: ['from-every-flag', 'Shrinks while a letter is rare'] },
  ],
  random: (r, n = r.int(1, 10)) => (n > 12 ? { flags: r.list(n, () => (r.chance(0.0005) ? 'q' : ABC[r.int(0, 7)])).join(''), k: Math.ceil(n / 1000) + 1 } : { flags: r.word(n, r.pick(['ab', 'abc', 'aabbc', 'aabbccde'])), k: r.int(1, r.pick([2, 3])) }),
  worst: (n) => ({ flags: Array.from({ length: n }, (_, i) => ABC[i % 26]).join(''), k: Math.max(1, Math.floor(n / 26)) }),
  approaches: [{ code: { js: `
function longestPiece(flags, k) {
  const n = flags.length, all = new Set(flags).size; //@ begin
  let best = 0;                                      //@ begin
  for (let wanted = 1; wanted <= all && wanted * k <= n; wanted++) {
    const counts = new Array(26).fill(0);            //@ round
    let first = 0, kinds = 0, enough = 0;            //@ round
    for (let end = 0; end < n; end++) {              //@ come
      const many = ++counts[flags.charCodeAt(end) - 97];  //@ come
      if (many === 1) kinds++;                       //@ come
      if (many === k) enough++;                      //@ come
      while (kinds > wanted) {                       //@ come
        const left = --counts[flags.charCodeAt(first++) - 97];  //@ shrink
        if (left === k - 1) enough--;                //@ shrink
        if (left === 0) kinds--;                     //@ shrink
      }
      if (enough === wanted) best = Math.max(best, end - first + 1);  //@ come good
    }
  }
  return best;                                       //@ end
}
` } }],
}
