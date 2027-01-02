// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function crowd(r, n) {
  const step = Math.floor(1000000000 / n), far = r.shuffle(upTo(n).map((i) => i * step)), middle = step * (n >> 1)
  return { times: far.map((t) => r.shuffle([Math.min((n - 1) * step, middle + r.int(0, n - 1)), t])) }
}
function chain(r, n) {
  const step = Math.floor(1000000000 / (n + 1))
  return { times: r.shuffle(upTo(n).map((i) => (i ? r.shuffle([i * step, (i + 1) * step]) : [step, step]))) }
}
export default {
  level: 'very hard',
  sections: ['binary-search'],
  call: {
    name: 'longestBreak',
    takes: { times: { type: 'int[][]', label: 'Two times for each talk', min: 0, max: 1000000000, least: 2, upTo: 10000, most: 5 } },
    gives: 'int',
    valid: ({ times }) => (times.some((t) => t.length !== 2) ? 'Each talk needs exactly two times, such as [3, 14].' : undefined),
  },
  examples: [
    { in: { times: [[2, 15], [24, 19], [1, 8], [9, 13]] }, out: 6, why: 'The talks begin at 15, 24, 1 and 9. In order that is 1, 9, 15 and 24, and the shortest break is the one from 9 to 15.' },
    { in: { times: [[7, 7], [30, 4], [11, 5]] }, out: 4, why: 'The first talk has to begin at 7. The third one is best at 11, four seconds later, and the second one goes to 30.' },
    { in: { times: [[6, 9], [9, 6], [6, 9]] }, out: 0, why: 'Three talks, but only two different times. Two of them begin together, whatever you choose.' },
  ],
  hidden: [
    { name: 'As far apart as possible', in: { times: [[1000000000, 0], [0, 1000000000]] }, breaks: 'Stopping the search for the break too early. One talk goes to the very beginning and the other one to the very end.', catches: ['Asks for more than the break'] },
    { name: 'Two that cannot move', in: { times: [[4, 4], [4, 4], [9, 1]] }, breaks: 'Taking for granted that a break of 1 is possible. Two talks stand at 4 whatever you choose, and the third one cannot help.', catches: ['Forgets talks at the very same time', 'Looks only at later places'] },
    { name: 'One has no choice', in: { times: [[5, 5], [5, 12], [20, 20]] }, breaks: 'Overlooking that two different talks can share a time. Talk 0 stands fast at 5, so talk 1 has to go to 12.', catches: ['Forgets talks at the very same time', 'Gives up when one time leads to the other'] },
    { name: 'Not the earliest one', in: { times: [[1, 9], [2, 20], [5, 14]] }, breaks: 'Giving every talk its earlier time if that fits. 1, 20 and 9 or 14 leave more room than 1, 2 and 5.', catches: ['Takes the earliest time that fits'] },
    { name: 'A third one in between', in: { times: [[3, 12], [4, 30], [5, 21], [6, 40]] }, breaks: 'Comparing each place only with the next one. Between 3 and 6 stand two others, and still these two are too close.', catches: ['Compares only with the next place'] },
    { name: 'Forced, but not impossible', in: { times: [[0, 9], [1, 1], [18, 10], [19, 28]] }, breaks: 'Giving up as soon as one time of a talk cannot be used. Talk 0 cannot begin at 0, so it begins at 9 and pushes the others on.', catches: ['Gives up when one time leads to the other'] },
    { name: 'Exactly as far as asked', in: { times: [[2, 2], [7, 7], [12, 12]] }, breaks: 'Calling two talks too close when the distance is just the guessed break. Here every distance is exactly 5.', catches: ['Asks for more than the break'] },
    { name: 'Somebody stands before it', in: { times: [[3, 3], [3, 20], [4, 9]] }, breaks: 'Arrows to later places only. Talk 0 stands fast at 3, and the talk that could begin at 4 has to notice what lies before it.', catches: ['Looks only at later places', 'Compares only with the next place'] },
    { name: 'Two crowds, middle size', size: 200, make: (r, n) => ({ times: r.list(n, () => [r.int(0, 2 * n), 1000000000 - r.int(0, 2 * n)]) }), breaks: 'Trying the choices one by one. 200 talks have more of them than there are atoms in the world.', catches: ['try-all-choices', 'Takes the earliest time that fits'] },
    { name: 'Largest size, one crowd', size: 10000, make: (r, n) => crowd(r, n), want: ({ times }) => Math.floor(1000000000 / times.length), breaks: 'Writing down an arrow for every two times that are too close. 10,000 of them lie close together, and that makes 100 million arrows for each guess.', catches: ['try-all-choices', 'write-all-arrows', 'Takes the earliest time that fits'] },
    { name: 'Largest size, two crowds', size: 10000, make: (r, n) => ({ times: upTo(n).map((i) => r.shuffle([3 * (i >> 1), 999000000 + 3 * (i >> 1)])) }), want: () => 3, breaks: 'Writing all arrows down, again. Two talks each share both of their times, and everybody is close to everybody.', catches: ['try-all-choices', 'write-all-arrows', 'Takes the earliest time that fits'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Trying the choices one by one. And a search that guesses every break from 1 on needs tens of thousands of guesses.', catches: ['try-all-choices', 'Takes the earliest time that fits'] },
    { name: 'Largest size, a long chain', size: 10000, make: (r, n) => chain(r, n), want: ({ times }) => Math.floor(1000000000 / (times.length + 1)), breaks: 'A walk along the arrows that calls itself. Each talk pushes the next one on, 10,000 times in a row.', catches: ['try-all-choices'] },
  ],
  random(r, n) {
    if (n) return { times: r.list(n, () => [r.int(0, 1000000000), r.int(0, 1000000000)]) }
    const end = r.pick([6, 15, 30])
    return { times: r.list(r.int(2, 5), () => [r.int(0, end), r.int(0, end)]) }
  },
  worst: (n) => ({ times: upTo(n).map((i) => [500000000 + ((i * 7) % n), i * Math.floor(1000000000 / n)]) }),
  approaches: [{ code: { js: `
function longestBreak(times) {
  const places = times.flatMap(([a, b], i) => [[a, i], [b, i]]);
  places.sort((p, q) => p[0] - q[0]);             //@ sort
  const size = places.length, at = places.map(([t]) => t);
  const mate = Array(size).fill(0), seen = new Map();
  places.forEach(([, i], p) => {
    if (seen.has(i)) {
      mate[p] = seen.get(i);
      mate[mate[p]] = p;
    } else {
      seen.set(i, p);
    }
  });
  const first = Array(size).fill(0), last = Array(size).fill(0);

  function walk(order, back) {
    const free = Array.from({ length: size + 1 }, (_, p) => p);
    const group = Array(size).fill(-1), done = [];
    for (const start of order) {
      if (group[start] >= 0) continue;
      group[start] = start;
      free[back ? start : mate[start]]++;
      const way = [start];
      while (way.length > 0) {
        const x = way[way.length - 1], centre = back ? mate[x] : x;
        let p = first[centre];
        while (free[p] !== p || p === centre) {
          if (p === centre) p++;
          else p = free[p] = free[free[p]];
        }
        if (p > last[centre]) {
          done.push(way.pop());
          continue;
        }
        free[p] = p + 1;                          //@ go
        const y = back ? p : mate[p];             //@ go
        group[y] = start;
        way.push(y);                              //@ go
      }
    }
    return { done, group };
  }

  function fits(d) {
    let left = 0, right = 0;
    for (let p = 0; p < size; p++) {
      while (at[p] - at[left] >= d) left++;
      while (right < size && at[right] - at[p] < d) right++;
      first[p] = left;                            //@ zones
      last[p] = right - 1;                        //@ zones
    }
    const { done } = walk(mate.keys(), false);    //@ there
    const { group } = walk(done.reverse(), true);   //@ again
    return mate.every((other, p) => group[p] !== group[other]);   //@ test
  }

  let low = 0, high = Math.floor((at[size - 1] - at[0]) / (times.length - 1));   //@ sort
  while (low < high) {
    const d = Math.floor((low + high + 1) / 2);
    if (fits(d)) low = d;                         //@ yes
    else high = d - 1;                            //@ no
  }
  return low;                                     //@ end
}
` } }],
}
