// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 9], [2, 1, 6], [2, 0, 4], [3, 4, 8], [4, 5, 3], [3, 2, 5]]
const anyCanals = (r, n, m, most) => range(0, m).map(() => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n, r.int(1, most)] })
const MOST = 1000000
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'offline-methods'],
  call: {
    name: 'kthPorts',
    takes: {
      berths: { type: 'int[]', label: 'Size of each port', min: 1, max: MOST, least: 1, upTo: 20000, most: 7 },
      canals: { type: 'int[][]', label: 'Canals (two ports, depth)', min: 0, max: MOST, least: 0, upTo: 40000, most: 8 },
      ships: { type: 'int[][]', label: 'Ships (port, draft, k)', min: 0, max: MOST, least: 1, upTo: 20000, most: 5 },
    },
    gives: 'int[]',
    valid({ berths, canals, ships }) {
      const n = berths.length, wrong = (v) => `There is no port ${v}. With ${n} ports the last one is ${n - 1}.`
      for (const canal of canals) {
        if (canal.length !== 3) return 'Each canal needs two ports and its depth, such as [0, 2, 15].'
        if (canal[0] >= n || canal[1] >= n) return wrong(Math.max(canal[0], canal[1]))
        if (canal[0] === canal[1]) return `A canal leads from port ${canal[0]} to itself.`
        if (canal[2] < 1) return 'A canal is at least 1 deep.'
      }
      for (const ship of ships) {
        if (ship.length !== 3) return 'Each ship needs its port, its draft and k, such as [0, 5, 2].'
        if (ship[0] >= n) return wrong(ship[0])
        if (ship[1] < 1) return 'A ship reaches at least 1 down into the water.'
        if (ship[2] < 1 || ship[2] > n) return `k lies between 1 and the number of ports, ${n}.`
      }
    },
  },
  examples: [
    { in: { berths: [12, 30, 7, 25, 18, 40], canals: FIRST, ships: [[2, 6, 2], [3, 5, 3], [5, 4, 2], [4, 3, 1]] }, out: [12, 18, -1, 40], why: 'With draft 6 the first ship gets from 2 to 1 and 0. The sizes are 30, 12 and 7. With draft 5 the second one gets everywhere but to port 5: 30, 25, 18 and so on. The third one cannot leave port 5, so there is no second port for it. The last one gets everywhere.' },
    { in: { berths: [5, 9, 9, 2], canals: [[0, 1, 4], [1, 2, 4], [0, 2, 1]], ships: [[0, 4, 2], [0, 4, 3], [3, 1, 1]] }, out: [9, 5, 2], why: 'Ports 1 and 2 are equally large, and both count. So the second largest is 9 and the third largest 5. No canal leads to port 3, but its own ship is there.' },
  ],
  hidden: [
    { name: 'One port, one ship', in: { berths: [3], canals: [], ships: [[0, 7, 1]] }, breaks: 'Forgetting the port where the ship lies. It is the only one.', catches: ['Leaves out the own port'] },
    { name: 'Just deep enough', in: { berths: [4, 8, 6], canals: [[0, 1, 5], [1, 2, 4]], ships: [[0, 5, 1], [0, 4, 2], [0, 6, 1]] }, breaks: 'Asking for canals that are deeper than the draft. With draft 5 a depth of 5 is enough.', catches: ['Uses deeper canals only'] },
    { name: 'One step further is too shallow', in: { berths: [10, 20, 30, 40], canals: [[0, 1, 9], [1, 2, 7], [2, 3, 5]], ships: [[0, 8, 1], [0, 7, 1], [0, 6, 1], [3, 6, 1]] }, breaks: 'Climbing to the first node that is too shallow instead of stopping below it.', catches: ['Climbs one step too high'] },
    { name: 'Sizes that occur often', in: { berths: [5, 5, 3, 5, 3], canals: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 4, 2]], ships: [[4, 2, 3], [4, 2, 4], [0, 1, 2]] }, breaks: 'Counting each size once. The third largest port has 5 berths, like the two before.', catches: ['Counts equal sizes once'] },
    { name: 'The same size in two groups', in: { berths: [7, 7, 2, 2], canals: [[0, 1, 4], [1, 3, 3], [3, 2, 9]], ships: [[1, 4, 2], [1, 3, 3], [2, 3, 2]] }, breaks: 'Dropping ports of the same size. Both ports of 7 count, and both of 2.', catches: ['Counts equal sizes once'] },
    { name: 'From the other end', in: { berths: [1, 2, 3, 4, 5], canals: [[0, 1, 6], [1, 2, 6], [2, 3, 6], [3, 4, 6]], ships: [[0, 6, 1], [0, 6, 2], [4, 1, 5]] }, breaks: 'Sorting the wrong way round. The largest port is number 1, not the smallest.', catches: ['Counts from the smallest'] },
    { name: 'Too few ports', in: { berths: [6, 2, 9, 4], canals: [[0, 1, 3], [2, 3, 3]], ships: [[0, 3, 2], [0, 3, 3], [2, 1, 4]] }, breaks: 'Giving the smallest port if there are fewer than k. The answer is -1 then.', catches: ['Gives the smallest if there are too few'] },
    { name: 'A way round over deep water', in: { berths: [1, 2, 3, 4], canals: [[0, 1, 2], [0, 2, 8], [2, 3, 7], [3, 1, 9]], ships: [[0, 6, 3], [1, 6, 1], [0, 8, 1]] }, breaks: 'Looking at the canals of the own port only. The direct canal to port 1 is too shallow, but there is a way over 2 and 3.', catches: ['Looks at direct canals only'] },
    { name: 'Everything at its largest', in: { berths: [1000000, 999999, 1], canals: [[0, 1, 1000000], [1, 2, 999999]], ships: [[0, 1000000, 2], [2, 1000000, 1], [2, 999999, 3]] }, breaks: 'Too small a number for no limit at all. Here drafts and depths reach 1,000,000.' },
    { name: 'Largest size, by chance', size: 20000, make: 'random', breaks: 'Walking anew for each ship. Most ships get to most of the ports.', catches: ['walk'] },
    { name: 'Largest size, a long chain', size: 20000, make: (r, n) => ({ berths: r.list(n, () => r.int(1, MOST)), canals: [...range(1, n).map((v) => [v - 1, v, MOST - 2 * v]), ...range(1, n).map((v) => [v - 1, v, MOST - 2 * v - 1]), [0, n - 1, 1], [n - 1, 0, 1]], ships: r.list(n, () => [r.int(0, Math.min(n - 1, 9)), MOST - r.int(n, 2 * n), r.int(1, Math.max(1, Math.floor(n / 2)))]) }), breaks: 'Climbing node by node. The ports join one at a time, so the tree of joinings is a chain of 19,999 nodes.', catches: ['walk'] },
    { name: 'Largest size, one depth for all', size: 20000, make: (r, n) => ({ berths: r.list(n, () => r.int(1, MOST)), canals: anyCanals(r, n, 2 * n, 1).map(([a, b]) => [a, b, MOST]), ships: r.list(n, (i) => [r.int(0, n - 1), i % 4 ? MOST : r.int(1, MOST), r.int(1, n)]) }), breaks: 'Stopping at the first of several nodes with the same depth. Here all joinings have the same one.', catches: ['walk'] },
    { name: 'Largest size, small groups', size: 20000, make: (r, n) => ({ berths: r.list(n, () => r.int(1, 50)), canals: range(0, 2 * n).map((i) => { const a = i % n, from = a - (a % 5), to = Math.min(n, from + 5); return to - from < 2 ? [a, a - 1, 1] : [a, from + ((a - from + 1 + (i % (to - from - 1))) % (to - from)), r.int(2, 30)] }), ships: r.list(n, () => [r.int(0, n - 1), r.int(2, 30), r.int(1, 5)]) }), breaks: 'Mixing up groups that never come together. There are thousands of trees, not one.' },
    { name: 'Largest size, hardly any canal', size: 20000, make: (r, n) => ({ berths: range(0, n).map((v) => MOST - v), canals: [[0, n - 1, MOST]], ships: range(0, n).map((v) => [v, 1 + ((v * 50) % MOST), 1 + (v % 2)]) }), want: ({ berths, ships }) => ships.map(([v, , k]) => (v === 0 || v === berths.length - 1 ? berths[k === 1 ? 0 : berths.length - 1] : k === 1 ? berths[v] : -1)), breaks: 'Expecting that all ports are joined in the end. Nearly every port stays alone.' },
  ],
  random(r, n) {
    if (n) return { berths: r.list(n, () => r.int(1, MOST)), canals: anyCanals(r, n, 2 * n, MOST), ships: r.list(n, () => [r.int(0, n - 1), r.int(1, MOST), r.int(1, r.chance(0.5) ? Math.min(n, 50) : n)]) }
    const few = r.int(3, 6), all = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(2, 7))
    return { berths: r.list(few, () => r.int(1, 20)), canals: all.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 9)] : [b, a, r.int(1, 9)])), ships: r.list(r.int(2, 4), () => [r.int(0, few - 1), r.int(1, 9), r.int(1, 3)]) }
  },
  worst: (n) => ({ berths: range(0, n).map((v) => 1 + ((v * 7919) % 10007)), canals: range(1, n).flatMap((v) => [[v - 1, v, 1 + ((v * 31) % 97)], [Math.floor(v / 2), v, 50 + (v % 60)]].filter((x) => x[0] !== x[1])), ships: range(0, n).map((v) => [v, 1 + (v % 40), 1 + Math.floor(v / 2)]) }),
  approaches: [{ code: { js: `
function kthPorts(berths, canals, ships) {
  const n = berths.length, range = (m) => Array.from({ length: m }, (_, i) => i);
  const boss = range(2 * n), up = range(n), deep = Array(n).fill(Infinity);        //@ begin
  const head = range(n), tail = range(n), after = Array(n).fill(-1);     //@ begin
  const find = (x) => {
    while (boss[x] !== x) x = boss[x] = boss[boss[x]];
    return x;
  };

  for (const [from, to, depth] of [...canals].sort((x, y) => y[2] - x[2])) {       //@ dig
    const a = find(from), b = find(to), x = up.length;         //@ dig
    if (a === b) continue;                           //@ skip
    boss[a] = boss[b] = up[a] = up[b] = x;           //@ join
    up.push(x);                                      //@ join
    deep.push(depth);                                //@ join
    head.push(head[a]);                              //@ join
    tail.push(tail[b]);                              //@ join
    after[tail[a]] = head[b];                        //@ join
  }

  const row = [], spot = Array(n).fill(0);           //@ row
  up.forEach((above, x) => {                         //@ row
    for (let v = above === x ? head[x] : -1; v >= 0; v = after[v]) {
      spot[v] = row.push(v) - 1;
    }
  });
  const jumps = [up];                                //@ row
  while (2 ** jumps.length < up.length) {            //@ row
    const last = jumps.at(-1);
    jumps.push(last.map((x) => last[x]));
  }
  const bySize = range(n).sort((a, b) => berths[b] - berths[a]), rank = [];        //@ row
  bySize.forEach((v, i) => { rank[v] = i; });        //@ row

  let size = 1;                                      //@ row
  while (size < n) size *= 2;                        //@ row
  const first = [0], second = [0], count = [0], states = [0];  //@ row
  for (const v of row) {                             //@ row
    // One more port: a new path, and the rest is shared
    let old = states.at(-1), lo = 0, hi = size;
    states.push(count.length);
    while (true) {
      const now = count.push(count[old] + 1) - 1;
      first.push(first[old]);
      second.push(second[old]);
      if (hi - lo === 1) break;
      const mid = (lo + hi) / 2;
      if (rank[v] < mid) { first[now] = now + 1; old = first[old]; hi = mid; }
      else { second[now] = now + 1; old = second[old]; lo = mid; }
    }
  }

  return ships.map(([port, draft, k]) => {           //@ end
    let x = port;                                    //@ climb
    for (let j = jumps.length - 1; j >= 0; j--) {    //@ climb
      if (deep[jumps[j][x]] >= draft) x = jumps[j][x];
    }
    let a = states[spot[head[x]]], b = states[spot[tail[x]] + 1];        //@ climb
    if (count[b] - count[a] < k) return -1;          //@ few
    let lo = 0, hi = size;
    while (hi - lo > 1) {
      const mid = (lo + hi) / 2;                     //@ halve
      const larger = count[first[b]] - count[first[a]];        //@ halve
      if (k <= larger) {
        [a, b, hi] = [first[a], first[b], mid];      //@ larger
      } else {
        [a, b, lo, k] = [second[a], second[b], mid, k - larger];         //@ smaller
      }
    }
    return berths[bySize[lo]];                       //@ found
  });
}
` } }],
}
