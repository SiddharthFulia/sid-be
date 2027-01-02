// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const line = (n) => [1, ...Array.from({ length: 2 * n - 2 }, (_, i) => (i % 2 ? (i % 90) + 1 : null))]
export default {
  level: 'easy',
  sections: ['shortest-paths'],
  call: {
    name: 'shortestRide',
    takes: { root: { type: 'tree', label: 'Basins, level by level', min: -1000, max: 1000, least: 0, upTo: 100000, most: 12 } },
    gives: 'int',
  },
  examples: [
    { in: { root: [50, 30, 80, 20, 60, null, 90, 10, null, 40, 70, null, null, null, 15, 45, null, null, 75] }, out: 3, why: 'The ride 50, 80, 90 ends after three basins. The 80 has no left tube, but a right one, so the ride goes on there.' },
    { in: { root: [24, null, 17, null, 32] }, out: 3, why: 'There is no fork at all, so there is only one ride, and it goes through all three basins.' },
    { in: { root: [61, 18, 33, 87, 54] }, out: 2, why: 'You take the right tube at the 61, and the 33 is a pool already.' },
  ],
  hidden: [
    { name: 'No basin', in: { root: [] }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Only one basin', in: { root: [7] }, breaks: 'Code that counts the tubes, not the basins.', catches: ['Counts the tubes, not the basins'] },
    { name: 'Only left tubes', in: { root: [3, 2, null, 1, null, 9] }, breaks: 'Code that takes a missing tube for the end of a ride.', catches: ['Takes a missing tube for the end of a ride', 'Counts the tubes, not the basins'] },
    { name: 'All pools equally far', in: { root: [1, 2, 3, 4, 5, 6, 7] }, breaks: 'Code that counts the tubes, not the basins.', catches: ['Counts the tubes, not the basins'] },
    { name: 'The side with fewer basins is longer', in: { root: [1, 2, 3, 4, null, 5, 6, 7, null, 8, 9] }, breaks: 'Code that always takes the side with fewer basins.', catches: ['Takes a missing tube for the end of a ride', 'Gives the longest ride', 'Counts the tubes, not the basins', 'Always takes the side with fewer basins'] },
    { name: 'Fewer basins, but no pool near', in: { root: [9, 5, 4, null, 6, 7, 8, 3, null, null, null, 2, 1, 1, 1] }, breaks: 'Code that gives the longest ride.', catches: ['Takes a missing tube for the end of a ride', 'Gives the longest ride', 'Counts the tubes, not the basins', 'Always takes the side with fewer basins'] },
    { name: 'As many basins on both sides', in: { root: [4, 3, 8, null, 5, 6, 7, 9] }, breaks: 'Code that always takes the side with fewer basins. Here both sides have three, and only one of them is short.', catches: ['Always takes the side with fewer basins'] },
    { name: 'Equal numbers on all basins', in: { root: [2, 2, 2, 2, null, null, 2, 2, 2] }, breaks: 'Code that gives the longest ride, or that takes a missing tube for the end of a ride.', catches: ['Takes a missing tube for the end of a ride', 'Gives the longest ride', 'Counts the tubes, not the basins'] },
    { name: 'Smallest and largest numbers', in: { root: [-1000, 1000, 0, null, 5, 3] }, breaks: 'Code that takes a missing tube for the end of a ride.', catches: ['Takes a missing tube for the end of a ride', 'Counts the tubes, not the basins'] },
    { name: 'One ride with 500 basins', in: { root: line(500) }, breaks: 'Code that counts the tubes, not the basins.', catches: ['Takes a missing tube for the end of a ride', 'Counts the tubes, not the basins'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Code that gives the longest ride, or that takes a missing tube for the end of a ride.', catches: ['Takes a missing tube for the end of a ride', 'Gives the longest ride', 'Counts the tubes, not the basins'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Code that gives the longest ride.', catches: ['Gives the longest ride', 'Counts the tubes, not the basins'] },
  ],
  random: (r, n = r.int(0, 11)) => ({ root: r.tree(n, 1, 60) }),
  worst: (n) => ({ root: Array.from({ length: n }, (_, i) => (i % 90) + 1) }),
  approaches: [{ code: { js: `
function shortestRide(root) {
  let level = root ? [root] : [];                  //@ begin
  let basins = 0;
  while (level.length > 0) {
    basins++;                                      //@ level
    const next = [];
    for (const node of level) {
      if (!node.left && !node.right) return basins; //@ leaf
      if (node.left) next.push(node.left);         //@ put
      if (node.right) next.push(node.right);       //@ put
    }
    level = next;
  }
  return 0;                                        //@ empty
}
` } }],
}
