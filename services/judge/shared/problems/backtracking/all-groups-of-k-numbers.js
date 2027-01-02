// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'allGroups',
    takes: {
      n: { type: 'int', label: 'Number of children', min: 1, max: 15, most: 5 },
      k: { type: 'int', label: 'Size of a group', min: 1, max: 15 },
    },
    gives: 'int[][]',
    valid: ({ n, k }) => (k > n ? 'Size of a group: there are not that many children.' : undefined),
  },
  examples: [
    { in: { n: 4, k: 3 }, out: [[1, 2, 3], [1, 2, 4], [1, 3, 4], [2, 3, 4]], why: 'In a group of three out of four, exactly one child is missing: the 4, the 3, the 2 or the 1.' },
    { in: { n: 4, k: 2 }, out: [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]], why: 'Child 1 can cook with three others, child 2 with two new ones, and 3 with 4 is left.' },
    { in: { n: 3, k: 1 }, out: [[1], [2], [3]], why: 'A group of one is just one child, and there are three.' },
  ],
  hidden: [
    { name: 'One child', in: { n: 1, k: 1 }, breaks: 'A loop that ends before the last child: with a single child nothing would be left.' },
    { name: 'Everybody cooks', in: { n: 5, k: 5 }, breaks: 'Code that lists the same children once for each order.', catches: ['Lists the same children once for each order', 'Goes on at the same number, so a child can come twice', 'Uses the limit of the first place for every place'] },
    { name: 'Four out of six', in: { n: 6, k: 4 }, breaks: 'Code that takes only children with neighbouring numbers.', catches: ['Lists the same children once for each order', 'Goes on at the same number, so a child can come twice', 'Uses the limit of the first place for every place', 'Takes only children with neighbouring numbers'] },
    { name: 'Two out of seven', in: { n: 7, k: 2 }, breaks: 'Code that goes on at the same number, so a child can come twice.', catches: ['Lists the same children once for each order', 'Goes on at the same number, so a child can come twice', 'Uses the limit of the first place for every place', 'Takes only children with neighbouring numbers'] },
    { name: 'All 15 but two', in: { n: 15, k: 13 }, breaks: 'Code that uses the limit of the first place for every place.', catches: ['Lists the same children once for each order', 'Goes on at the same number, so a child can come twice', 'Uses the limit of the first place for every place', 'Takes only children with neighbouring numbers'] },
    { name: '7 out of 15, the most groups', in: { n: 15, k: 7 }, breaks: 'Code that takes only children with neighbouring numbers, or that lists the same children once for each order.', catches: ['Lists the same children once for each order', 'Goes on at the same number, so a child can come twice', 'Uses the limit of the first place for every place', 'Takes only children with neighbouring numbers'] },
    { name: 'All 15 at once', in: { n: 15, k: 15 }, breaks: 'Code that goes on at the same number, so a child can come twice.', catches: ['Lists the same children once for each order', 'Goes on at the same number, so a child can come twice', 'Uses the limit of the first place for every place'] },
  ],
  same: 'any order inside too',
  random: (r) => { const n = r.int(1, 5); return { n, k: r.int(1, n) } },
  approaches: [{ code: { js: `
function allGroups(n, k) {
  const groups = [];
  const group = [];                          //@ begin

  function choose(from) {
    const missing = k - group.length;
    if (missing === 0) {
      groups.push([...group]);               //@ full
      return;
    }
    const last = n - missing + 1;            //@ limit
    for (let x = from; x <= last; x++) {     //@ stop
      group.push(x);                         //@ take
      choose(x + 1);
      group.pop();                           //@ back
    }
  }

  choose(1);
  return groups;                             //@ end
}
` } }],
}
