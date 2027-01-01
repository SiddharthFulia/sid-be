// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['arrays', 'sliding-window'],
  call: {
    name: 'coldestAtBest',
    takes: { nights: { type: 'int[]', label: 'Temperature of each night', min: -5000, max: 5000, least: 1, upTo: 200000, most: 8 } },
    gives: 'int[]',
  },
  examples: [
    { in: { nights: [6, 9, 4, 8, 7, 8, 3, 5] }, out: [9, 7, 7, 4, 4, 4, 3, 3], why: 'One night: the 9. Three nights: 8, 7, 8 with a coldest of 7, and two of these three are the best for two nights as well. With four nights the 4 cannot be avoided any more, or the 3 if you go later.' },
    { in: { nights: [-3, 4, 4, -1, 4] }, out: [4, 4, -1, -1, -3], why: 'Two nights with 4 lie side by side. Any three nights contain one below zero, and -1 is better than -3.' },
    { in: { nights: [7, 5, 5, 3] }, out: [7, 5, 5, 3], why: 'It never gets warmer. So the best stay always begins with the first night, and the last night of the stay is its coldest.' },
  ],
  hidden: [
    { name: 'A single night', in: { nights: [-7] }, breaks: 'Starting with 0 as the best so far. There is only one night, and it has -7.', catches: ['Starts every length at 0'] },
    { name: 'Warm nights far apart', in: { nights: [9, 1, 8, 2, 7] }, breaks: 'Taking the warmest nights wherever they are. The stay has to be in one piece, and between the warm ones lie cold ones.', catches: ['Takes the k warmest nights, wherever they are'] },
    { name: 'The same temperature every night', in: { nights: [4, 4, 4, 4] }, breaks: 'Stopping at a night of the same temperature. It is not colder, so the stay goes on, and all four answers are 4.', catches: ['Lets an equally cold night end the stay'] },
    { name: 'Always warmer', in: { nights: [1, 3, 5, 8] }, breaks: 'Forgetting most of the nights that are still on the stack at the end. Here all four wait until then.', catches: ['Takes only the coldest night from the stack at the end'] },
    { name: 'Two warm pieces', in: { nights: [8, 2, 6, 6, 6, 2] }, breaks: 'Making one good stay shorter and shorter. The best single night lies far from the best three nights.', catches: ['Cuts one long stay shorter step by step'] },
    { name: 'A weak offer for two nights', in: { nights: [5, 9, 1, 8, 7, 9] }, breaks: 'Filling only the empty places. For two nights the 5 offers itself, but two of the last three nights are never colder than 7.', catches: ['Fills only the empty lengths'] },
    { name: 'Three poor nights, four good ones', in: { nights: [2, 5, 4, 0, 7, 6, 8, 7] }, breaks: 'Believing an offer because it is there. The first three nights offer a 2 for this length, and the last four are all at 6 or more.', catches: ['Fills only the empty lengths'] },
    { name: 'One cold night in the middle', in: { nights: [6, 6, 6, 0, 6, 6, 6] }, breaks: 'Lengths for which no night makes an offer. From four nights on the 0 is always part of the stay.', catches: ['Leaves lengths without an offer empty'] },
    { name: 'All below zero', in: { nights: [-4, -2, -2, -5, -1] }, breaks: 'A 0 that means “nothing known yet”. It is warmer than all these nights, so it wins everywhere.', catches: ['Starts every length at 0'] },
    { name: 'Coldest and warmest possible', in: { nights: [5000, -5000, 5000, 5000, -5000] }, breaks: 'A start value that is a possible temperature. From three nights on the answer really is -5,000.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'One walk for each length or for each first night. That is 20 billion steps, no matter what the forecast says.', catches: ['a-walk-from-each-night', 'Takes the k warmest nights, wherever they are', 'Fills only the empty lengths'] },
    { name: 'Largest size, always warmer', size: 200000, make: 'worst', want: ({ nights }) => [...nights].reverse(), breaks: 'Ending each stay with a walk to the next colder night. All 200,000 nights lie on the stack before the first one is taken off.', catches: ['a-walk-from-each-night', 'Takes only the coldest night from the stack at the end'] },
    { name: 'Largest size, two temperatures', size: 200000, make: (r, n) => ({ nights: range(0, n).map((i) => (i === n >> 1 ? -5000 : 5000)) }), want: ({ nights }) => nights.map((_, k) => (k < nights.length >> 1 ? 5000 : -5000)), breaks: 'Going back over all nights of the same temperature again and again. Two pieces with about 100,000 equal nights each.', catches: ['a-walk-from-each-night', 'Lets an equally cold night end the stay'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ nights: n > 8 ? r.ints(n, -5000, 5000) : r.ints(n, r.pick([-5, 0, 1]), r.pick([3, 6, 9])) }),
  worst: (n) => ({ nights: range(0, n).map((i) => Math.floor((i * 10000) / n) - 5000) }),
  approaches: [{ code: { js: `
function coldestAtBest(nights) {
  const n = nights.length;
  const best = Array(n + 1).fill(-Infinity);     //@ begin
  const stack = [];                              //@ begin
  for (let i = 0; i <= n; i++) {
    while (stack.length && (i === n || nights[stack.at(-1)] >= nights[i])) {
      const night = nights[stack.pop()];         //@ off
      const size = i - (stack.at(-1) ?? -1) - 1;   //@ off
      best[size] = Math.max(best[size], night);  //@ off
    }
    if (i < n) stack.push(i);                    //@ push
  }
  for (let k = n - 1; k > 0; k--) {
    best[k] = Math.max(best[k], best[k + 1]);    //@ pass
  }
  return best.slice(1);                          //@ done
}
` } }],
}
