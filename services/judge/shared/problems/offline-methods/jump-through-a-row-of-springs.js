// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['design'],
  call: {
    name: 'jumpsOut',
    takes: {
      springs: { type: 'int[]', label: 'Power of each spring', min: 1, max: 20000, least: 1, upTo: 20000, most: 10 },
      calls: { type: 'int[][]', label: '[place] or [place, power]', min: 0, max: 20000, least: 1, upTo: 20000, most: 6 },
    },
    gives: 'int[]',
    valid({ springs, calls }) {
      for (const c of calls) {
        if (c.length !== 1 && c.length !== 2) return 'Calls: write [2] for a ball on place 2, and [2, 5] for a new spring with power 5 there.'
        if (c[0] >= springs.length) return `Calls: there is no spring at place ${c[0]}. The last one is at place ${springs.length - 1}.`
        if (c[1] === 0) return `Calls: a spring with power 0 would never let the ball go, see [${c.join(', ')}].`
      }
    },
  },
  examples: [
    { in: { springs: [1, 2, 1, 1, 1, 1, 1, 2, 1], calls: [[0], [4, 3], [0], [5]] }, out: [7, 5, 3], why: 'The first ball touches the places 0, 1, 3, 4, 5, 6 and 7. Then place 4 gets a spring with power 3, which throws the second ball from 4 straight to 7.' },
    { in: { springs: [3, 1, 4, 1], calls: [[1], [0], [2, 1], [1]] }, out: [2, 2, 3], why: 'From place 1 the ball gets to 2, and the spring there throws it out. With power 1 at place 2 it needs one jump more.' },
  ],
  cases: [
    { name: 'A single spring', in: { springs: [1], calls: [[0], [0, 9], [0]] } },
    { name: 'Everyone throws one place', in: { springs: [1, 1, 1, 1, 1, 1, 1, 1], calls: [[0], [7], [3, 2], [0], [3, 1], [0]] } },
    { name: 'Far over the end', in: { springs: [50, 1, 20000, 1], calls: [[0], [1], [2, 20000], [3, 7], [3], [1]] } },
    { name: 'A spring that flies over a whole line', in: { springs: [1, 8, 1, 1, 1, 1, 1, 1, 1, 1], calls: [[0], [1, 1], [0], [1, 6], [0]] } },
    { name: 'The first spring of a line is exchanged', in: { springs: [1, 1, 1, 1, 1, 1, 1, 1, 1], calls: [[3, 2], [0], [6, 3], [0], [3, 1], [0]] } },
    { name: 'The last spring of a line is exchanged', in: { springs: [1, 1, 1, 1, 1, 1, 1, 1, 1], calls: [[5, 2], [0], [2, 3], [0], [8, 1], [0]] } },
    { name: 'Two exchanges in the same line', in: { springs: [2, 1, 1, 2, 1, 1, 2, 1, 1, 3], calls: [[5, 4], [4, 1], [4], [0], [6, 1], [6], [0]] } },
    { name: 'The same power again', in: { springs: [2, 3, 1, 1, 2], calls: [[0], [2, 1], [0], [1]] } },
    { name: 'Only exchanges, no ball', in: { springs: [1, 2, 3], calls: [[0, 3], [1, 1]] } },
    { name: 'A single ball', in: { springs: [1], calls: [[0]] } },
  ],
  large: [1000, 20000],
  random(r, size) {
    const n = size ?? r.int(1, 10), power = () => (r.chance(0.9) ? r.int(1, 3) : r.int(1, size ? 60 : 6))
    return { springs: r.list(n, power), calls: r.list(size ?? r.int(2, 6), () => (r.chance(0.5) ? [r.int(0, n - 1), power()] : [r.chance(0.5) ? r.int(0, n - 1) : r.int(0, Math.min(3, n - 1))])) }
  },
  worst: (n) => ({ springs: Array(n).fill(1), calls: range(0, n).map((i) => (i % 2 ? [n - 2, 1 + ((i >> 1) % 2 === 0)] : [(i >> 1) % 7])) }),
  approaches: [{ code: { js: `
function jumpsOut(springs, calls) {
  springs = [...springs];
  const n = springs.length;
  const size = Math.ceil(Math.sqrt(n));      //@ size
  const jumps = Array(n).fill(0), lands = Array(n).fill(0);
  const renew = (start, last) => {
    const end = Math.min(start + size, n);
    for (let i = last; i >= start; i--) {
      const to = i + springs[i];
      if (to >= end) {
        jumps[i] = 1;                        //@ leave
        lands[i] = to;                       //@ leave
      } else {
        jumps[i] = jumps[to] + 1;            //@ stay
        lands[i] = lands[to];                //@ stay
      }
    }
  };
  for (let start = 0; start < n; start += size) {
    renew(start, Math.min(start + size, n) - 1);   //@ build
  }
  const answer = [];
  for (const [place, power] of calls) {
    if (power !== undefined) {
      springs[place] = power;                //@ change
      renew(place - place % size, place);    //@ repair
    } else {
      let at = place, count = 0;
      while (at < n) {
        count += jumps[at];                  //@ leap
        at = lands[at];                      //@ leap
      }
      answer.push(count);                    //@ save
    }
  }
  return answer;                             //@ end
}
` } }],
}
