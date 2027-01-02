// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
function notes(r, sizes) {
  const chairs = r.shuffle(range(0, sizes.reduce((a, b) => a + b, 0))), later = []
  let first = 0
  for (const size of sizes) {
    for (let j = 0; j < size; j++) later[chairs[first + j]] = chairs[first + ((j + 1) % size)]
    first += size
  }
  return { later }
}
export default {
  level: 'very hard',
  sections: ['graph-search', 'number-theory'],
  call: {
    name: 'findRule',
    takes: { later: { type: 'int[]', label: 'Chair after two bells', min: 0, max: 199999, least: 1, upTo: 200000, most: 9 } },
    gives: 'int[]',
    valid: ({ later }) => (later.some((x) => x >= later.length) || new Set(later).size < later.length ? `Each chair from 0 to ${later.length - 1} has to stand in the notes exactly once.` : undefined),
  },
  same: (got, want, { later }) => (want.length === 0 ? got.length === 0 : got.length === later.length && got.every((to, i) => to >= 0 && to < later.length && got[to] === later[i])),
  examples: [
    { in: { later: [3, 4, 6, 7, 0, 8, 2, 1, 5] }, out: [1, 3, 5, 4, 7, 6, 8, 0, 2], why: 'Try it with chair 0: the first bell leads to chair 1, and from there the second one leads to chair 3. That is what the notes say, and it is so for all nine chairs.' },
    { in: { later: [2, 1, 4, 0, 3] }, out: [], why: 'Chair 1 stays, but 0, 2, 4, 3 form a ring of four. No rule turns it by one place in two equal steps.' },
    { in: { later: [0, 1] }, out: [0, 1], why: 'After two bells both are back. Either nobody ever moves, or the two change places each time: [1, 0] is right as well.' },
  ],
  hidden: [
    { name: 'One chair', in: { later: [0] }, breaks: 'Returning an empty list for the smallest input. The person stays, and that is a rule: [0].' },
    { name: 'A ring of three', in: { later: [1, 2, 0] }, breaks: 'Walking one place too few. In a ring of three you have to go two places ahead, not one.', catches: ['Goes one place too few in an odd ring', 'Weaves odd rings too and gives up on a lonely one'] },
    { name: 'Everybody is back', in: { later: [0, 1, 2, 3, 4] }, breaks: 'Looking for a partner for everyone who stays. Five cannot be paired, and nobody needs a partner here.', catches: ['Weaves odd rings too and gives up on a lonely one'] },
    { name: 'Three rings of three', in: { later: [1, 2, 0, 4, 5, 3, 7, 8, 6] }, breaks: 'Pairing odd rings of the same length and saying that there is no rule because one is left.', catches: ['Weaves odd rings too and gives up on a lonely one', 'Goes one place too few in an odd ring'] },
    { name: 'Two rings of four', in: { later: [1, 2, 3, 0, 5, 6, 7, 4] }, breaks: 'Believing that an even ring is always the end. Two of the same length can be woven into one ring of eight.', catches: ['Gives up at the first even ring', 'Turns every ring by itself', 'Leads back to the same chair when weaving'] },
    { name: 'A ring of two and a ring of four', in: { later: [1, 0, 3, 4, 5, 2] }, breaks: 'Weaving two even rings without looking at their length. 2 and 4 do not fit together, so there is no rule.', catches: ['Weaves even rings of any length', 'Turns every ring by itself', 'Overlooks an even ring without a partner'] },
    { name: 'Three rings of two', in: { later: [1, 0, 3, 2, 5, 4] }, breaks: 'Forgetting to look for rings that are left. Two can be woven, the third one finds no partner.', catches: ['Overlooks an even ring without a partner', 'Turns every ring by itself'] },
    { name: 'Two thousand chairs by chance', size: 2000, make: 'random', breaks: 'Any slip where rings of many lengths stand side by side.', catches: ['Gives up at the first even ring', 'Turns every ring by itself'] },
    { name: 'Largest size, one odd ring', size: 199999, make: (r, n) => notes(r, n % 2 ? [n] : [n - 1, 1]), breaks: 'Trying one goal after the other. In a ring of 199,999 only a single one is right, and a wrong one often fails only after thousands of steps.', catches: ['guess-and-follow', 'Goes one place too few in an odd ring', 'Weaves odd rings too and gives up on a lonely one'] },
    { name: 'Largest size, one even ring', size: 200000, make: 'worst', want: () => [], breaks: 'Trying all goals although none can be right. A ring of 200,000 without a partner has no rule.', catches: ['guess-and-follow', 'Turns every ring by itself', 'Overlooks an even ring without a partner'] },
    { name: 'Largest size, each even length twice', size: 200000, make(r, n) {
      const sizes = []
      let left = n
      for (let size = 2; 2 * size <= left; size += 2) { sizes.push(size, size); left -= 2 * size }
      return notes(r, [...sizes, ...Array(left).fill(1)])
    }, breaks: 'Weaving even rings in the order in which they turn up. There are more than 300 lengths, and each ring has exactly one partner.', catches: ['Weaves even rings of any length', 'Gives up at the first even ring'], near: ['guess-and-follow'] },
    { name: 'Largest size, every length once', size: 200000, make(r, n) {
      const sizes = []
      let left = n
      for (let size = 1; size <= left; size++) { sizes.push(size); left -= size }
      return notes(r, [...sizes, ...Array(left).fill(1)])
    }, want: () => [], breaks: 'Overlooking a ring that has no partner. No two even rings have the same length, so there is no rule.', catches: ['Overlooks an even ring without a partner'], near: ['guess-and-follow'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the goals of long rings by trying. The notes come from a real rule, so there is an answer.', catches: ['guess-and-follow'] },
  ],
  random(r, n = r.int(1, 9)) {
    const rule = r.shuffle(range(0, n))
    return { later: n > 9 || r.chance(0.65) ? rule.map((to) => rule[to]) : rule }
  },
  worst(n) {
    const size = n - (n % 2)
    return { later: range(0, n).map((i) => (i >= size ? i : (i + 1) % size)) }
  },
  approaches: [{ code: { js: `
function findRule(later) {
  const n = later.length;
  const rule = Array(n).fill(-1), seen = Array(n).fill(false);   //@ begin
  const waiting = new Map();                   //@ begin
  for (let chair = 0; chair < n; chair++) {
    if (seen[chair]) continue;
    const ring = [];                           //@ ring
    for (let at = chair; !seen[at]; at = later[at]) {
      seen[at] = true;                         //@ ring
      ring.push(at);                           //@ ring
    }
    const size = ring.length;
    if (size % 2 === 1) {
      const ahead = (size + 1) / 2;            //@ odd
      for (let j = 0; j < size; j++) {
        rule[ring[j]] = ring[(j + ahead) % size];   //@ odd
      }
    } else if (!waiting.has(size)) {
      waiting.set(size, ring);                 //@ wait
    } else {
      const other = waiting.get(size);         //@ weave
      waiting.delete(size);                    //@ weave
      for (let j = 0; j < size; j++) {
        rule[other[j]] = ring[j];              //@ weave
        rule[ring[j]] = other[(j + 1) % size]; //@ weave
      }
    }
  }
  return waiting.size ? [] : rule;             //@ end
}
` } }],
}
