// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
export default {
  level: 'hard',
  sections: ['two-pointers'],
  call: {
    name: 'howFar',
    takes: {
      stalls: { type: 'int[]', label: 'Dish sold at each place', min: 1, max: 1000000, least: 1, upTo: 20000, most: 10 },
      wishes: { type: 'int[][]', label: 'Guests: [first, second]', min: 1, max: 1000000, least: 1, upTo: 20000, most: 4 },
    },
    gives: 'int[]',
    valid({ wishes }) {
      if (wishes.some((w) => w.length !== 2)) return 'Guests: each one wants two dishes, such as [11, 44].'
    },
  },
  examples: [
    { in: { stalls: [11, 22, 22, 44, 44, 33, 11, 11, 11, 33], wishes: [[11, 44], [22, 33], [33, 11]] }, out: [2, 3, 1], why: 'The first guest finds dish 44 at place 4 and dish 11 at place 6. The stalls at the places 0 and 3 sell the same two dishes, but they are 3 apart.' },
    { in: { stalls: [7, 5, 7, 9], wishes: [[5, 9], [7, 7], [5, 8]] }, out: [2, 0, -1], why: 'Dish 5 is sold at place 1 and dish 9 at place 3. For dish 7 twice one stall is enough. Dish 8 is sold nowhere.' },
  ],
  cases: [
    { name: 'A single stall', in: { stalls: [5], wishes: [[5, 5], [5, 6], [6, 6]] } },
    { name: 'All stalls sell the same', in: { stalls: [8, 8, 8, 8, 8, 8], wishes: [[8, 8], [8, 9]] } },
    { name: 'A popular dish at both ends', in: { stalls: [1, 1, 5, 6, 7, 8, 9, 1, 1], wishes: [[1, 6], [8, 1], [7, 1], [5, 9]] } },
    { name: 'The popular dish only on the right', in: { stalls: [4, 6, 5, 3, 2, 9, 9, 9, 9], wishes: [[9, 4], [2, 9], [6, 9], [4, 2]] } },
    { name: 'The popular dish only on the left', in: { stalls: [9, 9, 9, 9, 2, 3, 5, 6, 4], wishes: [[9, 4], [2, 9], [6, 9], [4, 2]] } },
    { name: 'Two popular dishes', in: { stalls: [1, 1, 1, 1, 3, 2, 2, 2, 2, 3], wishes: [[1, 2], [2, 1], [3, 1], [3, 2]] } },
    { name: 'Just not popular', in: { stalls: [3, 1, 1, 6, 1, 2, 5, 2, 2], wishes: [[1, 2], [3, 2], [6, 1], [5, 3]] } },
    { name: 'The second stalls are nearer', in: { stalls: [10, 30, 40, 20, 50, 10, 20], wishes: [[10, 20], [20, 10], [30, 20], [50, 30]] } },
    { name: 'The largest number', in: { stalls: [1000000, 3, 999999, 1000000], wishes: [[999999, 1000000], [1000000, 1000000], [1, 1000000]] } },
    { name: 'A single guest', in: { stalls: [5, 8], wishes: [[5, 8]] } },
  ],
  large: [1000, 20000],
  random(r, size) {
    // Some dishes are sold everywhere, most of them at a few stalls
    const n = size ?? r.int(1, 10), dish = size === undefined ? () => 11 * r.int(1, 5) : () => (r.chance(0.5) ? r.int(1, 12) : r.int(1, 3 * Math.floor(Math.sqrt(size))) * 97)
    return { stalls: r.list(n, dish), wishes: r.list(size ?? r.int(1, 4), () => [dish(), dish()]) }
  },
  worst(n) {
    const kinds = Math.max(2, Math.floor(n / (Math.floor(Math.sqrt(n)) + 1)))
    return { stalls: Array.from({ length: n }, (_, i) => 1 + (i % kinds)), wishes: Array.from({ length: n }, (_, g) => [1 + (g % kinds), 1 + ((g * 7 + Math.floor(g / kinds)) % kinds)]) }
  },
  approaches: [{ code: { js: `
function nearest(a, b) {
  let i = 0, j = 0, best = Infinity;
  while (i < a.length && j < b.length) {
    best = Math.min(best, Math.abs(a[i] - b[j]));
    if (a[i] < b[j]) i++;
    else j++;
  }
  return best;
}

function howFar(stalls, wishes) {
  const n = stalls.length, places = new Map(), waiting = new Map();
  const add = (map, key, x) => (map.has(key) ? map.get(key).push(x) : map.set(key, [x]));
  stalls.forEach((dish, i) => add(places, dish, i));
  const many = Math.floor(Math.sqrt(n));                   //@ many
  const answer = Array(wishes.length).fill(-1);            //@ none
  wishes.forEach(([first, second], g) => {
    const a = places.get(first), b = places.get(second);
    if (!a || !b) return;
    if (first === second) answer[g] = 0;                   //@ same
    else if (a.length > many) add(waiting, first, [g, second]);    //@ wait
    else if (b.length > many) add(waiting, second, [g, first]);    //@ turned
    else answer[g] = nearest(a, b);                        //@ rare
  });
  for (const [dish, guests] of waiting) {
    const near = [], best = new Map();
    let last = -n;
    for (let i = 0; i < n; i++) {
      if (stalls[i] === dish) last = i;
      near.push(i - last);                                 //@ right
    }
    last = 2 * n;
    for (let i = n - 1; i >= 0; i--) {
      if (stalls[i] === dish) last = i;
      const apart = Math.min(near[i], last - i);           //@ left
      if (apart < (best.get(stalls[i]) ?? n)) best.set(stalls[i], apart);   //@ best
    }
    for (const [g, other] of guests) answer[g] = best.get(other);   //@ read
  }
  return answer;                                           //@ end
}
` } }],
}
