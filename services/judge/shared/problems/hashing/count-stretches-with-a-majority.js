// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['arrays', 'range-queries'],
  call: {
    name: 'firmSections',
    takes: { shirts: { type: 'int[]', label: 'Clubs on the shirts', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 8 } },
    gives: 'long',
  },
  examples: [
    { in: { shirts: [7, 7, 4, 7, 2, 4, 4] }, out: 15, why: 'All 7 single fans, 2 sections of two, 3 of three, 1 of four and 2 of five. In the first five fans club 7 has three shirts. The whole line has three 7, three 4 and one 2, and nobody has more than half.' },
    { in: { shirts: [3, 3, 3] }, out: 6, why: 'Every section is in firm hands: three single fans, two pairs and the whole line.' },
    { in: { shirts: [1, 2, 1, 2] }, out: 6, why: 'The four single fans, and the two sections of three. In an even section both clubs have exactly half.' },
  ],
  hidden: [
    { name: 'One fan', in: { shirts: [6] }, breaks: 'Code that begins with sections of two. A single fan is a section too.' },
    { name: 'Two and two', in: { shirts: [1, 1, 2, 2] }, breaks: 'Asking for at least half. 1 2, and the whole line, belong to nobody.', catches: ['Counts exactly half as well'] },
    { name: 'All different', in: { shirts: [1, 2, 3, 4, 5] }, breaks: 'Cancelling different shirts in pairs and trusting what is left over. In 1 2 3 the 3 is left and has only one of three.', catches: ['Trusts what is left after cancelling'] },
    { name: 'In the lead, but not with half', in: { shirts: [1, 1, 2, 3, 1, 4, 5] }, breaks: 'Asking which club has the most shirts. 1 leads in the whole line with three of seven, and that is too little.', catches: ['Takes the club with the most shirts'] },
    { name: 'Strangers in between', in: { shirts: [5, 1, 2, 5, 5] }, breaks: 'Starting over when the balance falls to a new low. The section 2 5 5 begins with a stranger.', catches: ['Starts over behind strangers'] },
    { name: 'One club in front, another behind', in: { shirts: [1, 1, 1, 2, 2, 2, 2] }, breaks: 'Counting only for the club that is there most often. The front belongs to club 1.', catches: ['Counts only for the largest club'] },
    { name: 'The largest number twice', in: { shirts: [1000000000, 1, 1000000000, 999999999] }, breaks: 'Using the club number as an index. Club 1,000,000,000 lies far behind the end of any array with one cell for each fan.' },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'A walk over the whole line for each club. There are tens of thousands of clubs.', catches: ['every-start', 'each-club', 'Counts only for the largest club'] },
    { name: 'Largest size, one club', size: 100000, make: (r, n) => ({ shirts: Array(n).fill(1000000000) }), want: ({ shirts }) => (shirts.length * (shirts.length + 1)) / 2, breaks: 'Counting in 32 bits. All 5,000,050,000 sections are in firm hands.', catches: ['every-start', 'Counts in 32 bits'] },
    { name: 'Largest size, two clubs in turns', size: 100000, make: (r, n) => ({ shirts: range(0, n).map((i) => 1 + (i % 2)) }), want: ({ shirts }) => { const even = Math.ceil(shirts.length / 2), odd = Math.floor(shirts.length / 2); return (even * (even + 1) + odd * (odd + 1)) / 2 }, breaks: 'Anything that is off by one at exactly half. 2.5 billion sections are even, and there both clubs have half.', catches: ['every-start', 'Counts only for the largest club', 'Counts in 32 bits'] },
    { name: 'Largest size, all different', size: 100000, make: (r, n) => ({ shirts: r.shuffle(range(1, n + 1)) }), want: ({ shirts }) => shirts.length, breaks: 'Passing over all strangers of each club one by one. That is 100,000 clubs with 99,999 strangers each.', catches: ['every-start', 'each-club'] },
    { name: 'Largest size, one club, then strangers', size: 100000, make: (r, n) => { const own = Math.floor(n / 2); return { shirts: range(0, n).map((i) => (i < own ? 1 : i + 1)) } }, want: ({ shirts }) => { const own = Math.floor(shirts.length / 2); return own * own + shirts.length - own }, breaks: 'Ending the walk of a club behind its last shirt. Club 1 stays ahead far into the strangers.', catches: ['every-start', 'each-club', 'Stops behind the last shirt'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 8), shirts = []
    // Groups in which one club is strong, with strangers from everywhere in between
    while (shirts.length < size) { const club = r.int(1, n ? 1000000000 : 3), strong = r.pick([0.4, 0.6, 0.9]); for (let i = r.int(1, n ? 400 : 5); i > 0; i--) shirts.push(r.chance(strong) ? club : r.int(1, n ? 1000000000 : 4)) }
    shirts.length = size
    return { shirts }
  },
  worst: (n) => ({ shirts: range(0, n).map((i) => (i % 3 ? 1 + (i % 2) : i + 10)) }),
  approaches: [{ code: { js: `
function firmSections(shirts) {
  const places = new Map();                        //@ places
  let sections = 0;                                //@ places
  for (let i = 0; i < shirts.length; i++) {
    if (!places.has(shirts[i])) places.set(shirts[i], []);         //@ places
    places.get(shirts[i]).push(i);                 //@ places
  }
  for (const own of places.values()) {
    const extra = new Map();                       //@ club
    let balance = 0, low = 0, lower = 0, last = -1;        //@ club
    const visits = (x) => (extra.get(x) ?? 0) + (x <= 0 ? 1 : 0);
    for (const place of [...own, shirts.length]) {
      let strangers = place - last - 1;
      while (strangers > 0 && balance > low) {
        balance--;                                 //@ down
        lower -= visits(balance);                  //@ down
        extra.set(balance, (extra.get(balance) ?? 0) + 1);         //@ down
        sections += lower;                         //@ down
        strangers--;                               //@ down
      }
      if (strangers > 0) {
        low -= strangers;                          //@ jump
        balance = low;                             //@ jump
      }
      if (place < shirts.length) {
        lower += visits(balance);                  //@ up
        balance++;                                 //@ up
        extra.set(balance, (extra.get(balance) ?? 0) + 1);         //@ up
        sections += lower;                         //@ up
      }
      last = place;
    }
  }
  return sections;                                 //@ end
}
` } }],
}
