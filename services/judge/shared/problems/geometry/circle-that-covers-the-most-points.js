// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const show = (v) => String(Math.round(v * 10) / 10).replace('-', '−')
const name = ([x, y]) => `(${show(x)}, ${show(y)})`
const some = (n) => `${n} ${n === 1 ? 'raisin' : 'raisins'}`
const ring = (r) => range(-r, r + 1).flatMap((x) => { const y = Math.round(Math.sqrt(r * r - x * x)); return x * x + y * y !== r * r ? [] : y ? [[x, y], [x, -y]] : [[x, 0]] })
export default {
  level: 'very hard',
  sections: ['sliding-window', 'sorting'],
  call: {
    name: 'mostRaisins',
    takes: {
      raisins: { type: 'int[][]', label: 'Places of the raisins', min: -1000000, max: 1000000, least: 1, upTo: 1200, wide: 2, most: 7 },
      radius: { type: 'int', label: 'Radius of the cutter', min: 1, max: 50 },
    },
    gives: 'int',
    valid({ raisins }) { if (raisins.some((p) => p.length !== 2)) return 'Every raisin needs exactly two numbers, x and y.' },
  },
  examples: [
    { in: { raisins: [[7, 7], [2, 6], [4, 2], [0, 1], [0, 3], [11, 3], [5, 4]], radius: 3 }, out: 5, why: 'With the middle near (2.1, 3.1) the cutter gets (2, 6), (4, 2), (0, 1), (0, 3) and (5, 4). No place gives it six.' },
    { in: { raisins: [[0, 0], [6, 8], [6, 8], [-5, 3]], radius: 5 }, out: 3, why: '(0, 0) and (6, 8) are 10 apart, exactly as far as the cutter is wide. With the middle at (3, 4) it gets both, and the second raisin at (6, 8) as well.' },
    { in: { raisins: [[-4, 2], [3, 9], [10, -1]], radius: 2 }, out: 1, why: 'The raisins are too far apart. No biscuit gets two of them.' },
  ],
  hidden: [
    { name: 'A single raisin', in: { raisins: [[8, -3]], radius: 4 }, breaks: 'Waiting for a pair. There is none, and the biscuit still gets one raisin.' },
    { name: 'All in one place', in: { raisins: [[-6, 2], [-6, 2], [-6, 2], [-6, 2]], radius: 1 }, breaks: 'The angle to a raisin in the same place. It has none, but it is always under the cutter.', catches: ['Forgets raisins in the same place'] },
    { name: 'Always two in one place', in: { raisins: [[1, 1], [4, 5], [1, 1], [9, 1], [4, 5], [9, 1]], radius: 3 }, breaks: 'Counting the raisin on the edge only once. At (1, 1) there are two, and a biscuit with (4, 5) gets four.', catches: ['Forgets raisins in the same place'] },
    { name: 'As far apart as the cutter is wide', in: { raisins: [[-5, -12], [9, 9], [5, 12]], radius: 13 }, breaks: 'Leaving out the edge. (−5, −12) and (5, 12) are exactly 26 apart, and the third one fits in with them.', catches: ['Leaves out raisins on the edge'] },
    { name: 'Twelve on one circle', in: { raisins: [[-2, 9], [-12, 9], [-7, 14], [-7, 4], [-4, 13], [-4, 5], [-10, 13], [-10, 5], [-3, 12], [-3, 6], [-11, 12], [-11, 6]], radius: 5 }, breaks: 'Comparing rounded angles as they are. Twelve raisins lie on the edge at once, and one range begins exactly where another ends.', catches: ['Compares rounded angles as they are', 'Leaves out raisins on the edge', 'Puts the middle only on raisins'] },
    { name: 'A hair’s breadth too far apart', in: { raisins: [[10, -20], [61, 30], [-39, 30]], radius: 50 }, breaks: 'A generous allowance. For all three the cutter would need a radius of 50.000001.', catches: ['Is too generous at the edge'] },
    { name: 'Close to the largest places', in: { raisins: [[1000000, 1000000], [999996, 999999], [-1000000, -999999], [-999998, -1000000], [999999, 999993], [1000000, -1000000]], radius: 4 }, breaks: 'Squares of distances in 32 bits. They can come out small or negative, and then raisins at the other end of the table seem to be close.', catches: ['Squares distances in 32 bits'] },
    { name: 'Exactly 65,536 apart', in: { raisins: [[0, 0], [65536, 0], [0, -65536], [65536, 65536], [3, 1]], radius: 2 }, breaks: 'The same with a square that becomes exactly 0 in 32 bits. Then four raisins seem to have one place.', catches: ['Squares distances in 32 bits'] },
    { name: 'Two hundred raisins', size: 200, make: (r, n) => ({ raisins: r.list(n, () => [r.int(-60, 60), r.int(900, 980)]), radius: 17 }), breaks: 'Guessing the middle. The best one lies neither on a raisin nor halfway between two.', catches: ['Puts the middle only on raisins', 'Puts the middle halfway between two', 'Folds the angles into one turn'] },
    { name: 'Largest size, triples that just miss', size: 1200, make: (r, n) => { const places = range(0, n).map((i) => { const k = Math.floor(i / 3), x = (k % 20) * 300, y = Math.floor(k / 20) * 300; return [[x, y], [x + 51, y + 50], [x - 49, y + 50]][i % 3] }); return { raisins: r.shuffle(places), radius: 50 } }, want: () => 2, breaks: 'A generous allowance again. There are 400 groups of three, and each would need a radius of 50.000001.', catches: ['Is too generous at the edge'] },
    { name: 'Largest size, twenty places on a circle', size: 1200, make: (r, n) => { const all = ring(50); return { raisins: r.shuffle(range(0, n).map((i) => (i % 10 ? [all[i % all.length][0] - 3000, all[i % all.length][1] + 400] : [r.int(-2700, -2000), r.int(0, 1000)]))), radius: 50 } }, want: ({ raisins }) => raisins.filter(([x, y]) => (x + 3000) ** 2 + (y - 400) ** 2 === 2500).length, breaks: 'Many raisins in one place and all of them on the edge. Hundreds of ranges begin where hundreds of others end.', catches: ['Compares rounded angles as they are', 'Forgets raisins in the same place', 'every-pair: python'], near: ['every-pair: js, java, cpp'] },
    { name: 'Largest size, all close together', size: 1200, make: (r, n) => ({ raisins: r.list(n, () => [r.int(-45, 45), r.int(-45, 45)]), radius: 50 }), breaks: 'Two cutters for each pair, and a look at all raisins each time. Here almost every pair is close enough, so next to nothing can be left out.', catches: ['every-pair: python'], near: ['every-pair: js, java, cpp'] },
    { name: 'Largest size, over the whole table', size: 1200, make: (r, n) => ({ raisins: range(0, n).map((i) => (i % 50 ? [r.int(-1000000, 1000000), r.int(-1000000, 1000000)] : [777777 + r.int(-9, 9), -888888 + r.int(-9, 9)])), radius: 25 }), breaks: 'Squares in 32 bits once more. Only 24 raisins lie close together, the others are alone.', catches: ['Squares distances in 32 bits'] },
    { name: 'Largest size, by chance', size: 1200, make: 'random', breaks: 'Counting anew for each place of the cutter. Going on by one angle changes only one raisin.', catches: ['every-pair: python'], near: ['every-pair: js, java, cpp'] },
  ],
  random(r, n) {
    if (n) return { raisins: r.list(n, () => [r.int(-60, 60), r.int(-60, 60)]), radius: r.int(40, 50) }
    return { raisins: r.list(r.int(3, 7), () => [r.int(0, 11), r.int(0, 8)]), radius: r.int(2, 4) }
  },
  worst: (n) => ({ raisins: range(0, n).map((i) => [(i * 37) % 71, (i * 53) % 69]), radius: 50 }),
  approaches: [{ code: { js: `
function mostRaisins(raisins, radius) {
  let most = 0;                                              //@ begin
  const begins = new Float64Array(raisins.length), ends = new Float64Array(raisins.length);
  for (const [x, y] of raisins) {
    let same = 0, n = 0;                                     //@ same
    for (const [u, v] of raisins) {
      const dx = u - x, dy = v - y, square = dx * dx + dy * dy;
      if (square === 0) {
        same++;                                              //@ same
      } else if (square <= 4 * radius * radius) {
        const way = Math.atan2(dy, dx);                      //@ range
        const half = Math.acos(Math.sqrt(square) / (2 * radius));                  //@ range
        begins[n] = way - half;                              //@ range
        ends[n++] = way + half;                              //@ range
      }
    }
    begins.subarray(0, n).sort();                            //@ sort
    ends.subarray(0, n).sort();                              //@ sort
    most = Math.max(most, same);
    for (let i = 0, k = 0; i < n; i++) {
      while (ends[k] < begins[i] - 1e-10) k++;               //@ sweep
      if (same + i + 1 - k > most) {                         //@ sweep
        most = same + i + 1 - k;                             //@ most
      }
    }
  }
  return most;                                               //@ done
}
` } }],
}
