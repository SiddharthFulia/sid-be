// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'completeAt',
    takes: {
      sizes: { type: 'int[]', label: 'Blocks of each file', min: 1, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      q: { type: 'int', label: 'Blocks in one turn q', min: 1, max: 1000000000, most: 9999 },
    },
    gives: 'long[]',
  },
  examples: [
    { in: { sizes: [5, 2, 7, 3, 4], q: 3 }, out: [16, 5, 21, 11, 20], why: 'Call them A to E. First they get 3, 2, 3, 3 and 3 blocks. B is complete after 5, D after 11. Then A gets its last 2 at 16, C gets 3 more, E its last one at 20, and C the last one of all at 21.' },
    { in: { sizes: [4, 2, 3], q: 10 }, out: [4, 6, 9], why: 'Every file fits into a single turn. So they are sent one after the other.' },
    { in: { sizes: [3, 1, 2], q: 1 }, out: [6, 2, 5], why: 'One block each time: A, B, C, A, C, A. The first file in line is the last one to be complete.' },
  ],
  cases: [
    { name: 'One file', in: { sizes: [7], q: 2 } },
    { name: 'All files equal', in: { sizes: [4, 4, 4], q: 2 } },
    { name: 'Every size is a multiple of q', in: { sizes: [6, 3, 9, 3], q: 3 } },
    { name: 'One huge file in front', in: { sizes: [40, 1, 2, 1], q: 5 } },
    { name: 'The shortest one at the end', in: { sizes: [5, 4, 3, 2, 1], q: 2 } },
    { name: 'One block in each turn', in: { sizes: [2, 5, 1, 4], q: 1 } },
    { name: 'One block more than a turn', in: { sizes: [4, 3, 4], q: 3 } },
    { name: 'A turn as long as the longest file', in: { sizes: [2, 8, 5], q: 8 } },
    { name: 'More blocks than 32 bits can count', in: { sizes: [1000000000, 999999999, 1000000000, 1], q: 400000000 } },
    { name: 'The largest files and the longest turn', in: { sizes: [1000000000, 1000000000, 1000000000], q: 1000000000 } },
  ],
  large: [1000, 100000],
  random: (r, n = r.int(1, 6)) => (n > 10 ? { sizes: r.ints(n, 1, 1000000), q: 50000 } : { sizes: r.ints(n, 1, r.pick([6, 15])), q: r.int(1, 5) }),
  worst: (n) => ({ sizes: Array.from({ length: n }, (_, i) => 1000000000 - ((i * 7919) % 1000)), q: n > 5000 ? 100000000 : 5000 }),
  approaches: [{ code: { js: `
function completeAt(sizes, q) {
  const n = sizes.length;
  const turns = sizes.map((size) => Math.ceil(size / q));   //@ turns
  const order = sizes.map((_, i) => i);
  order.sort((a, b) => turns[a] - turns[b] || a - b);   //@ sort
  const tree = Array(n + 1).fill(0), done = Array(n);
  let used = 0;
  for (let rank = 0; rank < n; rank++) {
    const i = order[rank];
    used += sizes[i];                              //@ full
    let full = 0;
    for (let at = i; at > 0; at -= at & -at) full += tree[at];   //@ count
    const before = i - full;                       //@ count
    const behind = n - 1 - i - (rank - full);      //@ count
    done[i] = used + (before * turns[i] + behind * (turns[i] - 1)) * q;   //@ finish
    for (let at = i + 1; at <= n; at += at & -at) tree[at]++;   //@ mark
  }
  return done;                                     //@ end
}
` } }],
}
