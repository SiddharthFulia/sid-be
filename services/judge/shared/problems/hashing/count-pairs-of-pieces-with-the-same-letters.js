// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'matchingFrames',
    takes: { garland: { type: 'string', label: 'Letters of the garland', least: 1, upTo: 1000, most: 8, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { garland: 'papaya' }, out: 9, why: 'One letter: 1 pair of p and 3 pairs of a. Two letters: pa, ap and pa make 3 pairs, ay and ya make 1. Four letters: apay and paya make 1. With three and with five letters nothing matches.' },
    { in: { garland: 'kiwi' }, out: 2, why: 'The two i, and the frames iw and wi, which share the w.' },
    { in: { garland: 'melon' }, out: 0, why: 'All letters are different, so no two frames hold the same ones.' },
  ],
  hidden: [
    { name: 'One letter', in: { garland: 'q' }, breaks: 'Code that takes it for granted that there are two frames. Here there is one, and no partner for it.' },
    { name: 'The same letter all along', in: { garland: 'ggggg' }, breaks: 'Adding 1 for each frame that was there before, instead of one for each earlier partner. Five equal letters make 10 pairs.', catches: ['Counts a repeated signature only once', 'Leaves out frames that read the same'] },
    { name: 'Two pairs that match', in: { garland: 'lily' }, breaks: 'Counting every pair from both sides. Only l with l and li with il match here, so it is 2 and not 4.', catches: ['Counts each pair in both orders'] },
    { name: 'The same kinds, not equally often', in: { garland: 'mamxama' }, breaks: 'Comparing which letters there are. mam and ama have the same two kinds, in other amounts.', catches: ['Only looks at which letters there are'] },
    { name: 'Letters that add up', in: { garland: 'adkbc' }, breaks: 'Adding up the places in the alphabet. a and d make 5, and so do b and c.', catches: ['Adds up the places in the alphabet'] },
    { name: 'Two and two', in: { garland: 'eett' }, breaks: 'Joining numbers with XOR. Two equal letters cancel out, so ee looks like tt.', catches: ['Joins the random numbers with XOR'] },
    { name: 'Frames that share letters', in: { garland: 'rosr' }, breaks: 'Allowing only frames that lie apart. ros and osr share two letters and match.', catches: ['Only takes frames that lie apart'] },
    { name: 'A letter that comes back at the end', in: { garland: 'zebraz' }, breaks: 'Leaving out the largest size, one less than the whole garland. zebra and ebraz match.' },
    { name: 'Two hundred equal letters', size: 200, make: (r, n) => ({ garland: 'z'.repeat(n) }), want: ({ garland }) => { const n = garland.length; return ((n - 1) * n * (n + 1)) / 6 }, breaks: 'Anything that is off by one in the number of partners. Here all frames of a size match, 1,333,300 pairs in all.', catches: ['Counts a repeated signature only once', 'Counts each pair in both orders'] },
    { name: 'Largest size, by chance', size: 1000, make: 'random', breaks: 'Sorting the letters of every frame. That is 167 million letters to sort.', catches: ['sort-each'] },
    { name: 'Largest size, with a long run', size: 1000, make: (r, n) => ({ garland: r.word(n - (n >> 2), 'abcdefghijklmnopqrstuvwxyz') + 'z'.repeat(n >> 2) }), breaks: 'Walking through all earlier frames with the same signature. In the run of 250 z there are millions of pairs.', catches: ['sort-each'] },
    { name: 'Largest size, two halves', size: 1000, make: (r, n) => { const half = r.word(n >> 1, 'abcdefghijklmnopqrstuvwxyz'); return { garland: half + [...half].reverse().join('') + 'k'.repeat(n & 1) } }, breaks: 'Sorting every frame, or a signature that depends on the order. The second half reads backwards.', catches: ['sort-each'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ garland: r.word(n, n > 8 ? 'abcdefghijklmnopqrstuvwxyz' : r.pick(['ab', 'abc', 'abcd', 'abcde'])) }),
  worst: (n) => ({ garland: range(0, n).map((i) => 'abcdefghijklmnopqrstuvwxyz'[(i * i + 3 * i) % 26]).join('') }),
  approaches: [{ code: { js: `
function matchingFrames(garland) {
  const { random, floor } = Math, number = new Map();      //@ roll
  for (const c of garland) number.set(c, floor(random() * 2 ** 43));       //@ roll
  const values = [...garland].map((c) => number.get(c));   //@ roll
  const n = values.length;                         //@ roll
  let pairs = 0;                                   //@ roll
  for (let size = 1; size < n; size++) {
    let total = 0;                                 //@ first
    for (let i = 0; i < size; i++) total += values[i];     //@ first
    const seen = new Map([[total, 1]]);            //@ first
    for (let left = 1; left + size <= n; left++) {
      total += values[left + size - 1] - values[left - 1]; //@ slide
      const before = seen.get(total) ?? 0;         //@ count
      pairs += before;                             //@ count
      seen.set(total, before + 1);                 //@ count
    }
  }
  return pairs;                                    //@ end
}
` } }],
}
