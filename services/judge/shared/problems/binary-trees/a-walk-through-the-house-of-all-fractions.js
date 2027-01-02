// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const TOP = 1e9
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a }
const name = ([p, q]) => `${p}/${q}`
function roomAt(runs, steps = Infinity) {
  let [lp, lq, rp, rq] = [0, 1, 1, 0]
  runs.forEach((run, i) => { const t = Math.min(run, steps); steps -= t; if (i % 2) { rp += t * lp; rq += t * lq } else { lp += t * rp; lq += t * rq } })
  return [lp + rp, lq + rq]
}
function any(r, most) { const p = r.int(1, most), q = r.int(1, most), g = gcd(p, q); return [p / g, q / g] }
export default {
  level: 'very hard',
  sections: ['numbers', 'number-theory'],
  call: {
    name: 'rooms',
    takes: { walks: { type: 'int[][]', label: 'Walks: a, b, c, d, k', min: 0, max: 2 * TOP, least: 1, upTo: 50000, most: 3 } },
    gives: 'int[][]',
    valid({ walks }) {
      for (const walk of walks) {
        if (walk.length !== 5) return 'Each walk has five numbers: a, b, c, d and k.'
        const [a, b, c, d] = walk
        if (Math.min(a, b, c, d) < 1 || Math.max(a, b, c, d) > TOP) return 'The tops and bottoms go from 1 to 1,000,000,000.'
        if (gcd(a, b) > 1) return `${a}/${b} is not in lowest terms.`
        if (gcd(c, d) > 1) return `${c}/${d} is not in lowest terms.`
      }
    },
  },
  examples: [
    { in: { walks: [[2, 7, 5, 7, 5], [8, 5, 5, 2, 2]] }, out: [[3, 4], [3, 2]], why: 'The first way is 2/7, 1/4, 1/3, 1/2, 2/3, 3/4, 5/7. After 5 staircases it has gone over its highest room 1/2 and is in 3/4. The second one goes up 8/5, 5/3, 3/2, 2/1 and then down. After 2 staircases it is still on the way up, in 3/2.' },
    { in: { walks: [[1, 2, 3, 5, 9], [3, 5, 1, 2, 0]] }, out: [[3, 5], [3, 5]], why: 'From 1/2 it goes only down: 2/3, 3/5. That is over after 2 staircases, so the walk stays in 3/5. The second walk has no time for a single staircase.' },
  ],
  hidden: [
    { name: 'A single short walk', in: { walks: [[3, 7, 3, 8, 1]] }, breaks: 'Looking between the two by value. 3/7 and 3/8 both hang below 2/5, which lies between them.' },
    { name: 'At the top', in: { walks: [[1, 1, 1, 1, 3], [1, 1, 2, 1, 1], [3, 1, 1, 1, 1]] }, breaks: 'Mistakes at 1/1. The way there has no staircase at all, and the one to 2/1 a single one.', catches: ['Forgets that the last run is 1 too long'] },
    { name: 'One above the other', in: { walks: [[2, 3, 7, 10, 2], [7, 10, 2, 3, 2], [1, 5, 1, 2, 2]] }, breaks: 'Looking for a room above both. Here one of the two is the highest room of the way itself.', catches: ['Counts from the top on the way up'] },
    { name: 'Parted in the middle of a run', in: { walks: [[2, 9, 1, 9, 2], [9, 2, 7, 1, 4], [3, 10, 2, 13, 5]] }, breaks: 'Comparing only whole runs. Both ways go left several times, but one of them turns earlier.', catches: ['Counts only runs of the same length', 'Goes always over the top'] },
    { name: 'As far as the turning point', in: { walks: [[2, 7, 5, 7, 3], [8, 5, 5, 2, 3], [5, 7, 2, 7, 3]] }, breaks: 'Being off by one where the way turns. Each walk ends in the highest room of its way.', catches: ['Goes on comparing after the ways have parted', 'Counts from the top on the way up'] },
    { name: 'The way is over', in: { walks: [[3, 8, 5, 9, 2000000000], [1, 4, 4, 1, 7], [5, 3, 5, 3, 1]] }, breaks: 'Going on in the last direction when the second room is reached. Here k is larger than the way is long.', catches: ['Walks on after the end'] },
    { name: 'Equal runs after a different one', in: { walks: [[7, 16, 12, 17, 3], [16, 7, 17, 12, 4], [7, 16, 12, 17, 6]] }, breaks: 'Comparing runs after the ways have parted. Later ones look alike, but they are in other parts of the house.', catches: ['Goes on comparing after the ways have parted'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', breaks: 'Small mistakes in the runs. The fractions have any shape, with about 17 runs on a way.', catches: ['Forgets that the last run is 1 too long', 'Counts from the top on the way up', 'Counts only runs of the same length'] },
    { name: 'Largest size, as far apart as can be', size: 50000, make: (r, n) => { const top = Math.min(TOP, n * 20000); return { walks: Array.from({ length: n }, (_, i) => { const x = top - r.int(0, Math.min(i, 9)), y = top - r.int(0, Math.min(i, 9)), k = i ? r.int(0, 2 * top) : 2 * top; return i % 2 ? [x, 1, 1, y, k] : [1, x, y, 1, k] }) } }, want: ({ walks }) => walks.map(([a, b, c, d, k]) => { const [x, y] = a === 1 ? [b, c] : [a, d], up = k <= x - 1, m = up ? x - k : Math.min(y, 1 + k - (x - 1)); return (a === 1) === up ? [1, m] : [m, 1] }), breaks: 'Going one staircase at a time. Each way is up to 1,999,999,998 staircases long.', catches: ['step-by-step', 'Counts from the top on the way up', 'Walks on after the end'] },
    { name: 'Largest numbers, a billion floors down', size: TOP, make: (r, top) => ({ walks: Array.from({ length: 12 }, (_, i) => { const x = Math.max(2, top - i); return i % 2 ? [x - 1, 1, x, 1, 2 * top] : [1, x, 1, x - 1, 2 * top] }) }), want: ({ walks }) => walks.map(([, , c, d]) => [c, d]), breaks: 'Adding k to the floor of the parting room in 32 bits. The sum is nearly 3 billion, though each way is a single staircase long.', catches: ['step-by-step', 'Adds k to a floor in 32 bits'] },
    { name: 'Largest size, deep below one room', size: 50000, make: (r, n) => { const most = Math.min(TOP, n * 20000); return { walks: Array.from({ length: n }, () => { const t = r.int(1, 3), m = Math.floor(most / (2 * t + 2)) - 9, x = m - r.int(0, 1000), y = m - r.int(0, 1000); return [...roomAt([t, x - 1, r.int(0, 1)]), ...roomAt([t, y - 1, 0]), r.int(0, r.chance(0.5) ? 1500 : 2 * most)] }) } }, breaks: 'Walking down to the turning point from the top. It lies hundreds of millions of floors down, in the middle of a run.', catches: ['step-by-step', 'Counts only runs of the same length', 'Adds k to a floor in 32 bits'] },
    { name: 'Largest size, a turn on every floor', size: 50000, make: (r, n) => { const way = () => { const top = Math.min(TOP, n * 20000); let p = 1, q = r.int(1, 2); while (p + q <= top) [p, q] = [p + q, p]; return r.chance(0.5) ? [p, q] : [q, p] }; return { walks: Array.from({ length: n }, () => [...way(), ...way(), r.int(0, 90)]) } }, breaks: 'Spending too much time on each run. These ways have more than 40 of them, the most there can be.', catches: ['Counts only runs of the same length', 'Counts from the top on the way up'] },
  ],
  random(r, n) {
    const most = n === undefined ? r.pick([4, 9, 20]) : Math.min(TOP, n * 20000)
    return { walks: Array.from({ length: n ?? r.int(1, 3) }, () => [...any(r, most), ...any(r, most), r.int(0, n === undefined ? 12 : 400)]) }
  },
  approaches: [{ code: { js: `
function rooms(walks) {
  return walks.map(([a, b, c, d, k]) => {
    const up = runs(a, b), down = runs(c, d);                    //@ runs
    let shared = 0;
    for (let i = 0; i < Math.min(up.length, down.length); i++) {
      shared += Math.min(up[i], down[i]);                        //@ shared
      if (up[i] !== down[i]) break;
    }
    const climb = up.reduce((sum, run) => sum + run, 0) - shared;   //@ climb
    if (k <= climb) return room(up, shared + climb - k);         //@ back
    return room(down, shared + k - climb);                       //@ over
  });
}

// How often the way from the top goes right, left, right ...
function runs(p, q) {
  const out = [];
  while (q) {
    out.push(Math.floor(p / q));
    [p, q] = [q, p % q];
  }
  out[out.length - 1]--;
  return out;
}

// lp/lq is the nearest smaller fraction above, rp/rq the nearest larger one.
function room(way, steps) {
  let lp = 0, lq = 1, rp = 1, rq = 0, right = true;
  for (const all of way) {
    const run = Math.min(all, steps);
    steps -= run;
    if (right) {
      lp += run * rp;                                            //@ go-right
      lq += run * rq;                                            //@ go-right
    } else {
      rp += run * lp;                                            //@ go-left
      rq += run * lq;                                            //@ go-left
    }
    right = !right;
  }
  return [lp + rp, lq + rq];                                     //@ room
}
` } }],
}
