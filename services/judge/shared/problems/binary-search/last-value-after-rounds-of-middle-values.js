// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const odd = (n) => n - 1 + (n % 2)
export default {
  level: 'very hard',
  sections: ['arrays'],
  call: {
    name: 'lastValue',
    takes: { slates: { type: 'int[]', label: 'Numbers on the slates', min: 1, max: 1000000000, least: 1, upTo: 199999, most: 7 } },
    gives: 'int',
    valid: ({ slates }) => (slates.length % 2 ? undefined : 'The row needs an odd number of children, so that one is left in the end.'),
  },
  examples: [
    { in: { slates: [4, 1, 8, 5, 7, 6, 2] }, out: 6, why: 'After the first clap 4, 5, 7, 6, 6 are left, after the second 5, 6, 6, after the third 6. The middle of all seven numbers would be 5.' },
    { in: { slates: [9, 2, 6] }, out: 6, why: 'One clap, and the child in the middle writes down the middle one of 9, 2 and 6.' },
    { in: { slates: [12] }, out: 12, why: 'Nobody has to clap, and the number stays as it is.' },
  ],
  hidden: [
    { name: 'A single child', in: { slates: [35] }, breaks: 'Clapping at least once. Nobody has two neighbours here, and the number stays.' },
    { name: 'Three children', in: { slates: [3, 8, 5] }, breaks: 'Keeping what stands in the middle of the row. The middle one by size is the 5 at the end.', catches: ['Lets the middle child decide when all take turns', 'Looks for the pair only on the left'] },
    { name: 'Two large ones side by side', in: { slates: [2, 5, 9, 8, 3] }, breaks: 'Sorting the row and taking the middle one. That is 5, but 9 and 8 stand together and never let a smaller number in.', catches: ['Takes the middle one of the whole row', 'Looks for the pair only on the left'] },
    { name: 'The pair is on the right', in: { slates: [3, 7, 2, 8, 8] }, breaks: 'Looking for two alike on one side only. The two eights are the ones that decide here.', catches: ['Looks for the pair only on the left', 'Writes while others still read'] },
    { name: 'High and low in turn', in: { slates: [9, 1, 8, 2, 7, 3, 6] }, breaks: 'Having no answer when no two neighbours agree. After three claps it is the turn of the high ones again.', catches: ['Lets the middle child decide when all take turns', 'Says no when all take turns', 'Takes the middle three only'] },
    { name: 'Low and high in turn', in: { slates: [2, 9, 3, 8, 4, 7, 5] }, breaks: 'Letting the child in the middle decide when all take turns. Its mark changes three times, and then it is low.', catches: ['Lets the middle child decide when all take turns', 'Takes the middle three only'] },
    { name: 'Reading and writing at once', in: { slates: [5, 1, 9, 2, 2] }, breaks: 'Writing into the row while the next child still has to read it. The 5 would then walk to the right.', catches: ['Writes while others still read', 'Looks for the pair only on the left'] },
    { name: 'Already sorted', in: { slates: [10, 20, 30, 40, 50, 60, 70] }, breaks: 'Shifting everything by one place at each clap. In a sorted row nobody writes anything new.', catches: ['Looks for the pair only on the left'] },
    { name: 'All numbers alike', in: { slates: [6, 6, 6, 6, 6] }, breaks: 'A search that expects different numbers.' },
    { name: 'Largest size, by chance', size: 199999, make: (r, n) => ({ slates: r.ints(odd(n), 1, 1000000000) }), breaks: 'Playing all claps. The first ones are long, and there are 99,999 of them.', catches: ['round-after-round', 'Takes the middle one of the whole row'] },
    { name: 'Largest size, high and low come closer', size: 199999, make: 'worst', breaks: 'Playing all claps. The two that agree stand far out for most guesses, so a check has to look a long way.', catches: ['round-after-round'] },
    { name: 'Largest size, all take turns', size: 199999, make: (r, n) => ({ slates: range(0, odd(n)).map((i) => (i % 2 ? 1 : 1000000000)) }), want: () => 1000000000, breaks: 'Forgetting the row without any two alike. All change 99,999 times, and then the last child has what the first one began with.', catches: ['round-after-round'] },
    { name: 'Largest size, one pair at the very end', size: 199999, make: (r, n) => ({ slates: range(0, odd(n)).map((i) => (i % 2 || i === odd(n) - 1 ? 1 : 1000000000)) }), want: () => 1, breaks: 'Giving up the search one place too early. The only two alike stand at the right end, and they reach the middle just in time.', catches: ['round-after-round', 'Looks for the pair only on the left'] },
    { name: 'Largest size, sorted', size: 199999, make: (r, n) => ({ slates: range(0, odd(n)).map((i) => 5000 * i + 1) }), want: ({ slates }) => slates[slates.length >> 1], breaks: 'Playing all claps although nothing ever changes. It still takes 10 billion middle values.', catches: ['round-after-round', 'Looks for the pair only on the left'] },
  ],
  random(r, n) {
    if (n > 8) return { slates: r.ints(odd(n), 1, 1000000000) }
    return { slates: r.ints(n ? odd(n) : 2 * r.int(0, 3) + 1, 1, r.pick([3, 9, 20])) }
  },
  worst(n) { const size = odd(n), m = size >> 1; return { slates: range(0, size).map((i) => { const d = Math.abs(i - m); return (size - i) % 2 ? 1000000000 - d * 2000 : 1 + d * 2000 }) } },
  approaches: [{ code: { js: `
function lastValue(slates) {
  const m = slates.length >> 1;
  let value = slates[0];                              //@ begin
  for (let d = m - 1; d >= 0; d--) {
    const a = slates[m - d - 1], b = slates[m - d];
    const c = slates[m + d], e = slates[m + d + 1];
    const low = Math.max(Math.min(a, b), Math.min(c, e));    //@ bounds
    const high = Math.min(Math.max(a, b), Math.max(c, e));   //@ bounds
    value = Math.min(Math.max(value, low), high);     //@ push
  }
  return value;                                       //@ done
}
` } }],
}
