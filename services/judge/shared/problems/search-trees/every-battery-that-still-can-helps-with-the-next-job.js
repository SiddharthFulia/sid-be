// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOST = 1000000000
const jobsOf = (n) => Math.min(200000, 4 * n)
export default {
  level: 'very hard',
  sections: ['offline-methods'],
  call: {
    name: 'afterAllJobs',
    takes: {
      charges: { type: 'int[]', label: 'Charges', min: 0, max: MOST, least: 1, upTo: 50000, most: 7 },
      needs: { type: 'int[]', label: 'Needs of the jobs', min: 1, max: MOST, least: 1, upTo: 200000, most: 6 },
    },
    gives: 'int[][]',
  },
  time: 2000,
  examples: [
    { in: { charges: [13, 5, 8, 3, 10, 6], needs: [5, 4, 6, 3] }, out: [[3, 1], [1, 0], [2, 0], [1, 0], [2, 1], [1, 1]], why: 'The first job lowers all but battery 3, and the charges are 8, 0, 3, 3, 5, 1. The second one takes 4 from batteries 0 and 4. For a need of 6 nobody is strong enough. The last one takes 3 from batteries 0, 2 and 3.' },
    { in: { charges: [7, 2, 7], needs: [7, 2] }, out: [[1, 0], [1, 0], [1, 0]], why: 'A charge of exactly 7 is enough for a need of 7, and then it is empty. The second job finds only battery 1.' },
    { in: { charges: [4], needs: [1, 1, 1, 1, 1] }, out: [[4, 0]], why: 'The battery helps four times. For the fifth job nothing is left.' },
  ],
  hidden: [
    { name: 'One battery and one job', in: { charges: [6], needs: [6] }, breaks: 'Asking for more than the need. A charge of 6 is enough for a need of 6, and nothing is left.', catches: ['Needs more than the job takes'] },
    { name: 'Nobody is strong enough', in: { charges: [2, 5, 0, 1], needs: [9, 6, 1000000000] }, breaks: 'Taking what is left from batteries that are too weak. They are left alone, and the charges stay as they are.', catches: ['Lets weak batteries give their rest'] },
    { name: 'All of them equal', in: { charges: [12, 12, 12, 12], needs: [5, 5, 2, 2] }, breaks: 'Letting only one battery help, or cutting between equal charges. All four go down together and end at 0.', catches: ['Takes only the strongest battery', 'Needs more than the job takes'] },
    { name: 'The strong ones become the weak ones', in: { charges: [8, 4, 1, 9], needs: [7, 3, 2] }, breaks: 'Keeping the order of the beginning. After the first job 8 has become 1, and the battery with 4 is the strongest.', catches: ['Sorts once and leaves it at that', 'Returns the batteries sorted by charge'] },
    { name: 'Three sink from one shelf at once', in: { charges: [9, 8, 15, 10], needs: [3, 7] }, breaks: 'Moving just one battery of a shelf. After the first job 5, 6 and 7 all stand on the shelf from 8 to 15, and only the 7 can help again.', catches: ['Moves only the weakest one of a shelf'] },
    { name: 'A shelf that has given before', in: { charges: [7, 14, 30], needs: [1, 2, 9, 3] }, breaks: 'Counting jobs for a battery that was not on the shelf yet. Shelf 4 to 7 has given 3 before the next battery comes.', catches: ['Forgets the note of the new shelf'] },
    { name: 'An empty one and a full one', in: { charges: [0, 1000000000, 1], needs: [1, 500000000, 499999999, 1] }, breaks: 'Asking for the size of 0, or going on below 0. The full one helps three times and is empty then.', catches: ['Needs more than the job takes'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Keeping the old order. Big needs come again and again, and each one throws the batteries into a new order.', near: ['ask-every-battery'], catches: ['Sorts once and leaves it at that'] },
    { name: 'Largest size, small needs', size: 50000, make: 'worst', breaks: 'Asking every battery. All of them help with every job, and the notes add up to 300 million.', catches: ['ask-every-battery: js, python'], near: ['ask-every-battery: java, cpp'] },
    { name: 'Largest size, down to nothing', size: 50000, make: (r, n) => ({ charges: r.ints(n, 1, MOST), needs: r.ints(jobsOf(n), 1, Math.ceil(2.2 * MOST / jobsOf(n))) }), breaks: 'Notes that do not go together with the shelf or branch. The batteries sink slowly through all sizes.', catches: ['ask-every-battery'] },
    { name: 'Half of them move with each job', size: 25000, make: (r, n) => ({ charges: r.ints(n, 1, 2 ** 29 - 1), needs: range(0, 29).map((i) => 2 ** (28 - i)) }), breaks: 'Too much work for each battery that gets a new place. Here that happens about 360,000 times, for only 29 jobs.' },
  ],
  random(r, n = 0) {
    if (n) return { charges: r.ints(n, 0, MOST), needs: r.ints(jobsOf(n), 1, MOST) }
    const most = r.pick([3, 9, 30])
    return { charges: r.ints(r.int(1, 7), 0, most), needs: r.ints(r.int(1, 6), 1, r.pick([most, Math.ceil(most / 3)])) }
  },
  worst: (n) => ({ charges: range(0, n).map((i) => MOST - i), needs: range(0, jobsOf(n)).map((i) => 1 + (i * 7919) % 3000) }),
  approaches: [{ code: { js: `
function afterAllJobs(charges, needs) {
  // owed and jobs are the note for everybody below
  const nodeOf = (place) => ({
    place, charge: charges[place], helped: 0, owed: 0, jobs: 0,
    left: null, right: null, rank: Math.random(),
  });

  function give(node, need, count) {
    if (!node) return;
    node.charge -= need;
    node.helped += count;
    node.owed += need;
    node.jobs += count;
  }

  function settle(node) {
    if (!node.jobs) return;
    give(node.left, node.owed, node.jobs);
    give(node.right, node.owed, node.jobs);
    node.owed = node.jobs = 0;
  }

  // All below the limit, and all others
  function cut(node, limit) {
    if (!node) return [null, null];
    settle(node);
    const weak = node.charge < limit;
    const [low, high] = cut(weak ? node.right : node.left, limit);
    if (weak) node.right = low; else node.left = high;
    return weak ? [node, high] : [low, node];
  }

  function join(low, high) {
    if (!low || !high) return low || high;
    if (low.rank > high.rank) {
      settle(low);
      low.right = join(low.right, high);
      return low;
    }
    settle(high);
    high.left = join(low, high.left);
    return high;
  }

  // Put all batteries below this node into the tree of the weaker ones
  function move(node, low) {
    if (!node) return low;
    settle(node);
    const { left, right } = node;                         //@ move
    node.left = node.right = null;                        //@ move
    const [a, b] = cut(low, node.charge);                 //@ move
    return move(right, move(left, join(join(a, node), b)));   //@ move
  }

  const answer = charges.map(() => null);
  function read(node) {
    if (!node) return;
    settle(node);                                         //@ read
    answer[node.place] = [node.helped, node.charge];      //@ read
    read(node.left);
    read(node.right);
  }

  const order = charges.map((_, i) => i).sort((a, b) => charges[a] - charges[b]);
  let tree = null;
  for (const i of order) tree = join(tree, nodeOf(i));    //@ build
  for (const need of needs) {
    let [low, high] = cut(tree, need), mixed;             //@ cut
    if (high) {
      give(high, need, 1);                                //@ note
      [mixed, high] = cut(high, need);                    //@ again
      low = move(mixed, low);                             //@ again
    }
    tree = join(low, high);                               //@ join
  }
  read(tree);                                             //@ read
  return answer;
}
` } }],
}
