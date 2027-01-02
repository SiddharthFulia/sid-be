// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  call: {
    name: 'differentCollections',
    takes: { houses: { type: 'int[]', label: 'Tools of the houses', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { houses: [8, 1, 3, 4, 1] }, out: 9, why: 'The 15 stretches give 1, 3, 4, 5, 7, 8, 9, 11 and 15, some of them several times. A collection of 12 would need house 0 and house 3 without the ones in between.' },
    { in: { houses: [6, 6, 6] }, out: 1, why: 'Everybody has the same two tools, so every stretch has just these two.' },
    { in: { houses: [2, 0, 2, 5] }, out: 4, why: '2, 0, 5 and 7. The empty collection of house 1 counts as well.' },
  ],
  time: 1500,
  hidden: [
    { name: 'A single house', in: { houses: [5] }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Nobody has a tool', in: { houses: [0, 0, 0] }, breaks: 'Code that counts the collections of each house and adds them up.', catches: ['Counts the collections of each house and adds them up'] },
    { name: 'One tool each', in: { houses: [1, 2, 4, 8, 16] }, breaks: 'Code that combines any houses, not only neighbours.', catches: ['Combines any houses, not only neighbours'] },
    { name: 'The first house has everything', in: { houses: [15, 1, 2, 4, 8] }, breaks: 'Code that adds the numbers instead of using OR.', catches: ['Combines any houses, not only neighbours', 'Adds the numbers instead of using OR', 'Counts the collections of each house and adds them up'] },
    { name: 'The last house has everything', in: { houses: [8, 4, 2, 1, 15] }, breaks: 'Code that combines any houses, not only neighbours.', catches: ['Combines any houses, not only neighbours', 'Adds the numbers instead of using OR', 'Counts the collections of each house and adds them up'] },
    { name: 'An empty house in between', in: { houses: [4, 0, 1, 0, 2] }, breaks: 'Code that stops as soon as a collection is known.', catches: ['Combines any houses, not only neighbours', 'Counts the collections of each house and adds them up', 'Stops as soon as a collection is known'] },
    { name: 'Two tools in turn', in: { houses: [1, 2, 1, 2, 1, 2] }, breaks: 'Code that adds the numbers instead of using OR, or that counts the collections of each house and adds them up.', catches: ['Adds the numbers instead of using OR', 'Counts the collections of each house and adds them up'] },
    { name: 'The largest numbers', in: { houses: [1000000000, 536870912, 1, 999999999] }, breaks: 'Code that stops as soon as a collection is known, or that adds the numbers instead of using OR.', catches: ['Adds the numbers instead of using OR', 'Counts the collections of each house and adds them up', 'Stops as soon as a collection is known'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Try every start with every end” runs out of time here.', catches: ['every-stretch', 'Counts the collections of each house and adds them up', 'Stops as soon as a collection is known'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try every start with every end” runs out of time here.', catches: ['every-stretch', 'Counts the collections of each house and adds them up', 'Stops as soon as a collection is known'] },
  ],
  random: (r, n) => ({ houses: n ? range(0, n).map(() => (1 << r.int(0, 29)) | (r.chance(0.3) ? 1 << r.int(0, 28) : 0)) : range(0, r.int(1, 6)).map(() => (r.chance(0.5) ? 2 ** r.int(0, 3) : r.int(0, 15))) }),
  worst: (n) => ({ houses: range(0, n).map((i) => 1 << ((i * 7 + Math.floor(i / 30)) % 30)) }),
  approaches: [{ code: { js: `
function differentCollections(houses) {
  const found = new Set();                       //@ begin
  let ending = [];
  for (const house of houses) {
    const longer = [house];                      //@ alone
    for (const tools of ending) {
      const more = tools | house;                //@ join
      if (more !== longer[longer.length - 1]) longer.push(more);
    }
    ending = longer;
    for (const tools of ending) found.add(tools);   //@ note
  }
  return found.size;                             //@ done
}
` } }],
}
