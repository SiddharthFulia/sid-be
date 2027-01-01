// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['geometry'],
  call: {
    name: 'shortestTotalWay',
    takes: { homes: { type: 'int[]', label: 'Homes, in kilometres', min: -1000000000, max: 1000000000, least: 1, upTo: 100000, most: 7 } },
    gives: 'long',
  },
  examples: [
    { in: { homes: [18, 4, 30, 1, 6] }, out: 43, why: 'They meet at kilometre 6. The ways are 12, 2, 24, 5 and 0. At 12, close to the average of 11.8, it would be 49.' },
    { in: { homes: [10, 20, 40, 70] }, out: 80, why: 'Anywhere between 20 and 40 costs the same: at 20 it is 10 + 0 + 20 + 50, at 40 it is 30 + 20 + 0 + 30.' },
    { in: { homes: [25, 5, 5, 5] }, out: 20, why: 'Three live at the same place. Only the fourth has to walk.' },
  ],
  cases: [
    { name: 'One friend', in: { homes: [77] } },
    { name: 'Two friends', in: { homes: [90, 20] } },
    { name: 'All at the same place', in: { homes: [8, 8, 8, 8] } },
    { name: 'One lives far away', in: { homes: [1, 2, 3, 4, 1000] } },
    { name: 'On both sides of the gate', in: { homes: [-30, 12, -5, 0, 7, -5] } },
    { name: 'Already in order', in: { homes: [2, 9, 11, 20, 45, 80, 81] } },
    { name: 'One, two and three digits', in: { homes: [100, 9, 20, 3, 11] } },
    { name: 'Furthest apart', in: { homes: [1000000000, -1000000000, 1000000000, -1000000000, 999999999] } },
  ],
  large: [1000, 100000],
  random(r, n) { const most = n === undefined ? r.pick([5, 40, 300]) : 1000000000; return { homes: r.ints(n ?? r.int(1, 7), r.chance(0.6) && n === undefined ? 0 : -most, most) } },
  worst: (n) => ({ homes: Array.from({ length: n }, (_, i) => ((i * 7919) % 1000003) * 1900 - 950000000) }),
  approaches: [{ code: { js: `
function shortestTotalWay(homes) {
  const meet = middleOf(homes);
  let total = 0;
  for (const x of homes) total += Math.abs(x - meet);   //@ add
  return total;                                  //@ add
}

function middleOf(homes) {
  let list = homes, k = homes.length >> 1;       //@ begin
  for (;;) {
    const pick = list[list.length >> 1];         //@ split
    const before = list.filter((x) => x < pick);   //@ split
    const behind = list.filter((x) => x > pick);   //@ split
    const same = list.length - before.length - behind.length;
    if (k < before.length) {                     //@ before
      list = before;                             //@ before
    } else if (k < before.length + same) {       //@ same
      return pick;                               //@ same
    } else {
      k -= before.length + same;                 //@ behind
      list = behind;                             //@ behind
    }
  }
}
` } }],
}
