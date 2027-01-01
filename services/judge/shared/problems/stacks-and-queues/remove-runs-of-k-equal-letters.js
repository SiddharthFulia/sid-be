// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'leftOver',
    takes: {
      sweets: { type: 'string', label: 'Sweets on the belt', least: 0, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      k: { type: 'int', label: 'Sweets in a bag k', min: 2, max: 100000 },
    },
    gives: 'string',
  },
  examples: [
    { in: { sweets: 'mttccctmmm', k: 3 }, out: 'm', why: 'ccc goes into a bag. Now tt and t touch, so ttt goes too. Now four m lie side by side: three go, one stays.' },
    { in: { sweets: 'pppppq', k: 3 }, out: 'ppq', why: 'Five p are one full bag and two left over. The bag never takes more than three.' },
    { in: { sweets: 'aabbaab', k: 4 }, out: 'aabbaab', why: 'There are four a, but bb lies between them. No four equal ones ever touch.' },
    { in: { sweets: 'xyyxxz', k: 2 }, out: 'xz', why: 'With k = 2 pairs vanish: first yy, then two of the three x.' },
  ],
  cases: [
    { name: 'Empty belt', in: { sweets: '', k: 2 } },
    { name: 'One sweet', in: { sweets: 'a', k: 2 } },
    { name: 'Exactly one bag', in: { sweets: 'dddd', k: 4 } },
    { name: 'k larger than the belt', in: { sweets: 'aaaa', k: 100000 } },
    { name: 'A chain from the inside out', in: { sweets: 'aabbcccbaa', k: 3 } },
    { name: 'Many of a kind, never three together', in: { sweets: 'aabbccbcbaa', k: 3 } },
    { name: 'Everything goes, layer by layer', in: { sweets: 'aabbcccba', k: 3 } },
    { name: 'A run that is interrupted twice', in: { sweets: 'abbbacccaad', k: 3 } },
    { name: 'Two full bags side by side', in: { sweets: 'eeeeeeee', k: 4 } },
    { name: 'One is missing at the end', in: { sweets: 'hhiiihiijj', k: 3 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(0, 10)) => ({ sweets: r.word(n, r.pick(['ab', 'ab', 'abc'])), k: r.pick([2, 3, 3, 4]) }),
  worst(n) {
    const m = Math.floor(n / 3), kinds = Array.from({ length: m }, (_, i) => 'abc'[i % 3])
    return { sweets: kinds.map((c) => c + c).join('') + kinds.reverse().join('') + 'z'.repeat(n - 3 * m), k: 3 }
  },
  approaches: [{ code: { js: `
function leftOver(sweets, k) {
  const runs = [];                                 //@ begin
  for (const sweet of sweets) {
    const top = runs.at(-1);
    if (top && top.kind === sweet) {
      top.count++;                                 //@ grow
    } else {
      runs.push({ kind: sweet, count: 1 });        //@ open
    }
    if (runs.at(-1).count === k) {
      runs.pop();                                  //@ pack
    }
  }
  return runs.map(({ kind, count }) => kind.repeat(count)).join("");   //@ end
}
` } }],
}
