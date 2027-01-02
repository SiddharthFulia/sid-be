// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const PRIME = 1000000007
function answerFrom(n, begins, ends) {
  let all = 0n, done = 0n, apart = 0n
  for (let i = 0; i < n; i++) { all += BigInt(begins(i)); apart += BigInt(begins(i)) * done; done += BigInt(ends(i)) }
  return Number((all * (all - 1n) / 2n - apart) % BigInt(PRIME))
}
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'tangledPairs',
    takes: { text: { type: 'string', label: 'Colours of the lanterns', least: 1, upTo: 200000, most: 6, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'annas' }, out: 7, why: 'Seven garlands: five over one lantern each, one over “nn” and one over “anna”. “anna” is tangled with “nn” and four single ones, “nn” with its two single ones.' },
    { in: { text: 'ooo' }, out: 10, why: 'Six garlands make 15 pairs. Five of them have nothing in common: three pairs of single lanterns, and “oo” with the lantern beside it, on either side.' },
    { in: { text: 'sun' }, out: 0, why: 'Only three single lanterns, and each has its own garland. Hanging side by side is no tangle.' },
  ],
  hidden: [
    { name: 'One lantern', in: { text: 'k' }, breaks: 'Pairing a garland with itself. One garland makes no pair.' },
    { name: 'Two colours side by side', in: { text: 'ab' }, breaks: 'Taking garlands for tangled that only hang next to each other. They need a common lantern.', catches: ['Counts garlands that hang side by side'] },
    { name: 'Two lanterns of one colour', in: { text: 'eggs' }, breaks: 'Looking only for stretches with a lantern in the middle. “gg” has its middle in a gap.', catches: ['Forgets stretches of even length'] },
    { name: 'Three lanterns in two colours', in: { text: 'pop' }, breaks: 'Taking every pair in both orders. “pop” is tangled with each single lantern, and that makes three pairs, not six.', catches: ['Counts every pair twice'] },
    { name: 'Long stretches inside each other', in: { text: 'level' }, breaks: 'Hanging only the longest garland around each middle. “eve” and “level” have the same middle and are both there.', catches: ['Hangs only the longest garland around each middle'] },
    { name: 'The same colours at two places', in: { text: 'noxno' }, breaks: 'Counting equal stretches once. Here “n” and “o” hang at two places each, far from each other, and nothing is tangled.', catches: ['Counts garlands that hang side by side'] },
    { name: 'Two bumps with one gap', in: { text: 'aabb' }, breaks: 'A place too far on one side. The garland over “aa” ends right before the one over “bb” begins.', catches: ['Counts garlands that hang side by side', 'Forgets stretches of even length'] },
    { name: 'Another colour in the middle', size: 3000, make: (r, n) => ({ text: `${'a'.repeat(n >> 1)}b${'a'.repeat(n - 1 - (n >> 1))}` }), breaks: 'Comparing every garland with every other. Only 3,000 lanterns have more than two million garlands here.', catches: ['every-pair', 'Hangs only the longest garland around each middle'] },
    { name: 'Largest size, one colour', size: 200000, make: (r, n) => ({ text: 'a'.repeat(n) }), want: ({ text }) => answerFrom(text.length, (i) => text.length - i, (i) => i + 1), breaks: 'Hanging 20 billion garlands one by one, and multiplying their number by itself in 64 bits.', catches: ['every-pair', 'every-garland', 'Multiplies before it takes the remainder'] },
    { name: 'Largest size, two colours in turns', size: 200000, make: (r, n) => ({ text: 'ab'.repeat(n).slice(0, n) }), want: ({ text }) => answerFrom(text.length, (i) => Math.ceil((text.length - i) / 2), (i) => Math.ceil((i + 1) / 2)), breaks: 'Going outwards from each middle again. All 10 billion stretches of odd length look the same from both sides.', catches: ['every-pair', 'every-garland', 'Multiplies before it takes the remainder'] },
    { name: 'Largest size, one odd lantern', size: 200000, make: (r, n) => ({ text: `${'z'.repeat(n - 1)}y` }), want: ({ text }) => { const n = text.length - 1; return answerFrom(n + 1, (i) => (i < n ? n - i : 1), (i) => (i < n ? i + 1 : 1)) }, breaks: 'Stopping one place too early at the right edge, and numbers beyond 64 bits again.', catches: ['every-pair', 'every-garland', 'Multiplies before it takes the remainder'] },
    { name: 'Largest size, colours by chance', size: 200000, make: 'random', breaks: 'Comparing all pairs. Most garlands hang over three lanterns at most, and still there are about 80 billion pairs.', catches: ['every-pair'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ text: r.word(n, n > 6 ? 'abc' : r.pick(['ab', 'ab', 'abc'])) }),
  worst: (n) => ({ text: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function tangledPairs(text) {
  const n = text.length, prime = 1000000007;                 //@ begin
  const begins = new Array(n + 1).fill(0), ends = new Array(n + 1).fill(0);  //@ begin
  let total = 0;                                             //@ begin
  for (let gap = 0; gap < 2; gap++) {
    const reach = new Array(n).fill(0);
    let left = 0, right = -1;
    for (let i = 0; i < n; i++) {
      let r = 1 - gap;                                       //@ reach
      if (i <= right) r = Math.min(reach[left + right - i + gap], right - i + 1);  //@ reach
      while (i + r < n && i - r - gap >= 0 && text[i + r] === text[i - r - gap]) r++;
      reach[i] = r;                                          //@ reach
      if (i + r - 1 > right) {
        left = i - r + 1 - gap;
        right = i + r - 1;
      }
      total += r;                                            //@ mark
      begins[i - r + 1 - gap]++;                             //@ mark
      begins[i + 1 - gap]--;                                 //@ mark
      ends[i]++;                                             //@ mark
      ends[i + r]--;                                         //@ mark
    }
  }
  let apart = 0, done = 0, here = 0, last = 0;
  for (let i = 0; i < n; i++) {
    here += begins[i];                                       //@ walk
    last += ends[i];                                         //@ walk
    apart = (apart + here * done) % prime;                   //@ walk
    done += last;                                            //@ walk
  }
  const pairs = (BigInt(total) * BigInt(total - 1)) / 2n;    //@ end
  return (Number(pairs % BigInt(prime)) - apart + prime) % prime;  //@ end
}
` } }],
}
