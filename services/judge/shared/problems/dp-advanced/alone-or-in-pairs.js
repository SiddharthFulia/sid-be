// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['dp-sequences', 'number-theory'],
  call: {
    name: 'waysIntoBoats',
    takes: { paddlers: { type: 'int', label: 'People', min: 1, max: 1000000, most: 6 } },
    gives: 'int',
  },
  examples: [
    { in: { paddlers: 5 }, out: 26, why: 'All five alone is 1 way. With one shared canoe there are 10, one for each pair of people. With two shared canoes there are 15.' },
    { in: { paddlers: 6 }, out: 76, why: 'For six people the count is 1 + 15 + 45 + 15, with no, one, two and three shared canoes.' },
    { in: { paddlers: 1 }, out: 1, why: 'One person can only go alone.' },
  ],
  hidden: [
    { name: 'Two people', in: { paddlers: 2 }, breaks: 'Counting the shared canoe twice, once for each person in it. There are 2 ways: together or not.', catches: ['Counts a shared canoe twice'] },
    { name: 'Three people', in: { paddlers: 3 }, breaks: 'Letting only neighbours share a canoe. The first and the third can go together as well.', catches: ['Lets only neighbours share'] },
    { name: 'Four people', in: { paddlers: 4 }, breaks: 'Stopping after one shared canoe. Four people can also fill two canoes with two people each.', catches: ['Stops after one shared canoe', 'Takes any two first, then the rest'] },
    { name: 'Seven people', in: { paddlers: 7 }, breaks: 'Choosing any pair first, then the next pair. The same two canoes come up once in each order.', catches: ['Takes any two first, then the rest', 'Counts a shared canoe twice'] },
    { name: '12 people', size: 12, make: (r, n) => ({ paddlers: n }), breaks: 'Taking any pair out first. 10,395 ways fill six canoes with two people each, and each of them would come up 720 times.', catches: ['Takes any two first, then the rest'] },
    { name: '20 people', size: 20, make: (r, n) => ({ paddlers: n }), breaks: 'Going through all ways one by one, or a 32-bit number. There are 23,758,664,096 ways.', catches: ['seat-everybody', 'Takes the remainder only at the end'] },
    { name: '200 people', size: 200, make: (r, n) => ({ paddlers: n }), breaks: 'Waiting with the remainder until the end. The count has long passed what a plain number holds exactly.', catches: ['seat-everybody', 'Takes the remainder only at the end'] },
    { name: 'Almost the largest size', size: 999999, make: (r, n) => ({ paddlers: n }), breaks: 'A function that calls itself once for each person: a million calls inside each other are too many.', catches: ['seat-everybody', 'Takes the remainder only at the end'] },
    { name: 'Largest size', size: 1000000, make: 'worst', breaks: 'A remainder that is taken too late. Each step multiplies by up to 999,999.', catches: ['seat-everybody', 'Takes the remainder only at the end'] },
  ],
  random: (r, n = r.int(1, 6)) => ({ paddlers: n }),
  worst: (n) => ({ paddlers: n }),
  approaches: [{ code: { js: `
function waysIntoBoats(paddlers) {
  const MOD = 1000000007;
  let twoLess = 1, oneLess = 1;                     //@ begin
  for (let m = 2; m <= paddlers; m++) {
    const ways = (oneLess + (m - 1) * twoLess) % MOD;  //@ step
    twoLess = oneLess;
    oneLess = ways;
  }
  return oneLess;                                   //@ end
}
` } }],
}
