// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const longVisits = (n, count) => range(0, count).map((i) => [i % (n >> 1), n - 1 - ((i * 7) % (n >> 1))])
const widest = (n, count) => range(0, count).map((i) => [i % Math.min(50, n >> 1), n - 1 - ((i * 7) % Math.min(50, n >> 1))])
export default {
  level: 'very hard',
  sections: ['sliding-window', 'arrays'],
  call: {
    name: 'bestWalks',
    takes: {
      points: { type: 'int[]', label: 'Points at each stall', min: -100000, max: 100000, least: 1, upTo: 100000, most: 7 },
      visits: { type: 'int[][]', label: 'Visits (first, last stall)', min: 0, max: 99999, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'long[]',
    valid({ points, visits }) {
      for (const visit of visits) {
        if (visit.length !== 2) return 'A visit has two numbers, its first and its last stall.'
        if (visit[0] > visit[1]) return 'The last stall of a visit comes before the first one.'
        if (visit[1] >= points.length) return `The stalls go from 0 to ${points.length - 1}.`
      }
      return undefined
    },
  },
  time: 2500,
  examples: [
    { in: { points: [4, -2, 5, 4, -6, 5, 3], visits: [[0, 6], [3, 6], [0, 2], [4, 4]] }, out: [9, 8, 7, -6], why: 'The first visitor takes stalls 2 and 3 for 5 + 4. If he began at stall 0, the second 4 would count nothing, and 4 − 2 + 5 is only 7. The last one has a single stall and must taste there.' },
    { in: { points: [4, 5, 5, 6], visits: [[0, 3], [0, 1]] }, out: [15, 9], why: 'All four stalls give 4 + 5 + 6. The second 5 adds nothing, but it stands in the way, and nobody has to stop there.' },
    { in: { points: [7, 2, 7], visits: [[1, 2], [0, 2]] }, out: [9, 9], why: 'The first visitor never was at stall 0, so the 7 at stall 2 is new for him.' },
  ],
  hidden: [
    { name: 'One bad stall', in: { points: [-3], visits: [[0, 0]] }, breaks: 'A best value that starts at 0. Each visitor tastes at least once, so the answer is −3.', catches: ['Lets a visitor taste nothing'] },
    { name: 'The same cheese three times', in: { points: [5, 5, 5, 1], visits: [[0, 2], [1, 3]] }, breaks: 'Remembering where a cheese stood first. For the third one it matters where it stood last.', catches: ['Remembers the first copy, not the last', 'Counts a cheese every time'] },
    { name: 'A bad one twice', in: { points: [6, -4, -4, 9], visits: [[0, 3], [1, 2]] }, breaks: 'Taking away the points of a bad cheese a second time. The whole row gives 6 − 4 + 9 = 11.', catches: ['Counts a cheese every time', 'Ends a walk at a known cheese'] },
    { name: 'Two known ones in between', in: { points: [8, 3, 3, 1, 1, 7], visits: [[0, 5]] }, breaks: 'A window without repeats. The best walk passes two of them and collects 8 + 3 + 1 + 7.', catches: ['Ends a walk at a known cheese'] },
    { name: 'The best end is not the last stall', in: { points: [3, 8, -20, 2], visits: [[0, 3], [2, 3], [1, 3]] }, breaks: 'Asking what the walks have now. At stall 3 all of them have passed the −20, but before that one had 11.', catches: ['Walks on to the last stall of the visit', 'Keeps only the sum of its notes'] },
    { name: 'Old copies before the visit', in: { points: [9, 2, 9, 2, 1], visits: [[2, 4], [1, 2], [3, 3]] }, breaks: 'Striking out repeats once for everybody. What is a repeat depends on where the walk begins.', catches: ['Strikes out all repeats beforehand'] },
    { name: 'Only bad cheese', in: { points: [-5, -2, -9], visits: [[0, 2], [0, 0], [2, 2]] }, breaks: 'Looking for a sum above 0. The best is the least bad stall.', catches: ['Lets a visitor taste nothing'] },
    { name: 'Two hundred stalls, few kinds', size: 200, make: (r, n) => ({ points: r.ints(n, -12, 12), visits: range(0, 20).map(() => [r.int(0, n >> 1), r.int(n >> 1, n - 1)]) }), breaks: 'Repeats of repeats: each of the 25 kinds stands at about eight stalls.', catches: ['Remembers the first copy, not the last', 'Ends a walk at a known cheese', 'Keeps only the sum of its notes'] },
    { name: 'Three hundred stalls, up and down', size: 300, make: (r, n) => ({ points: r.ints(n, -40, 40), visits: range(0, 12).map((i) => [i, n - 1 - i]) }), breaks: 'Long visits that all end at about the same place, while the best walks ended long before.', catches: ['Walks on to the last stall of the visit', 'Counts a cheese every time', 'Keeps only the sum of its notes'] },
    { name: 'Largest size, no cheese twice', size: 100000, make: (r, n) => ({ points: r.shuffle(range(1, n + 1)), visits: widest(n, n) }), want: ({ points, visits }) => { const plain = [0]; points.forEach((v, i) => plain.push(plain[i] + v)); return visits.map(([a, b]) => plain[b + 1] - plain[a]) }, breaks: 'Changing the sum of every beginning at every stall. Here nothing repeats, so all of them win each time. The sums pass 32 bits.', catches: ['every-walk', 'sum-for-each-beginning'] },
    { name: 'Largest size, one cheese everywhere', size: 100000, make: (r, n) => ({ points: Array(n).fill(-100000), visits: longVisits(n, n) }), want: ({ visits }) => visits.map(() => -100000), breaks: 'Going through all beginnings for each visitor, although only one sum changes at each stall.', catches: ['every-walk'], near: ['sum-for-each-beginning'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Notes that are handed down at every stall, in all corners of the tree.', catches: ['every-walk'], near: ['sum-for-each-beginning'] },
  ],
  random: (r, n = 0) => {
    const size = n || r.int(1, 7), top = n ? 1000 : r.pick([3, 6, 9])
    return { points: r.ints(size, -top, top), visits: r.list(n || r.int(1, 4), () => [r.int(0, size - 1), r.int(0, size - 1)].sort((a, b) => a - b)) }
  },
  worst: (n) => ({ points: range(0, n).map((i) => (i % 2 ? -1 : 1) * ((i % 100000) + 1)), visits: range(0, n).map(() => [0, n - 1]) }),
  approaches: [{ code: { js: `
function bestWalks(points, visits) {
  let size = 1, height = 0;
  for (; size <= points.length; size *= 2) height++;
  const list = (x) => new Array(2 * size).fill(x);
  const now = list(0), best = list(-Infinity), add = list(0), high = list(-Infinity);
  const change = (i, more, top) => {
    best[i] = Math.max(best[i], now[i] + top);
    now[i] += more;
    high[i] = Math.max(high[i], add[i] + top);
    add[i] += more;
  };
  const join = (i) => {
    now[i] = Math.max(now[2 * i], now[2 * i + 1]);
    best[i] = Math.max(best[2 * i], best[2 * i + 1]);
  };

  const asked = points.map(() => []), seen = new Map();
  visits.forEach(([, last], k) => asked[last].push(k));
  const answer = new Array(visits.length);
  points.forEach((v, r) => {
    for (let i = size + r; i & 1; ) join((i >>= 1));       //@ full
    const leaf = size + (seen.get(v) ?? -1) + 1;           //@ copy
    seen.set(v, r);                                        //@ copy
    for (let s = height; s > 0; s--) {                     //@ down
      const i = leaf >> s;                                 //@ down
      if (high[i] === -Infinity) continue;                 //@ down
      change(2 * i, add[i], high[i]);                      //@ down
      change(2 * i + 1, add[i], high[i]);                  //@ down
      add[i] = 0;                                          //@ down
      high[i] = -Infinity;                                 //@ down
    }
    let i = leaf, end = size + r + 1;                      //@ change
    change(i, v, v);                                       //@ change
    while (i >> 1 < end >> 1) {                            //@ climb
      if (!(i & 1)) change(i + 1, v, v);                   //@ climb
      if (end & 1) change(end - 1, v, v);                  //@ climb
      i >>= 1;                                             //@ climb
      end >>= 1;                                           //@ climb
      join(i);                                             //@ climb
    }
    for (const k of asked[r]) {
      i = size + visits[k][0];                             //@ ask
      end = size + r + 1;                                  //@ ask
      let top = best[i], most = now[i];                    //@ ask
      while (i >> 1 < end >> 1) {                          //@ reach
        if (!(i & 1)) {                                    //@ reach
          top = Math.max(top, best[i + 1]);                //@ reach
          most = Math.max(most, now[i + 1]);               //@ reach
        }
        if (end & 1) top = Math.max(top, best[end - 1]);   //@ reach
        i >>= 1;                                           //@ reach
        end >>= 1;                                         //@ reach
        top = Math.max(top, most + high[i]);               //@ reach
        most += add[i];                                    //@ reach
      }
      answer[k] = top;                                     //@ reach
    }
  });
  return answer;                                           //@ end
}
` } }],
}
