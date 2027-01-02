// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rooms = (r, n, on, most, nights) => ({ door: range(0, n).map((i) => (i ? on(i) : -1)), price: range(0, n).map((i) => (i ? r.int(1, most) : 0)), nights })
const someNights = (r, n, many, each, first = 1) => range(0, many).map(() => [...new Set(range(0, r.int(1, each)).map(() => r.int(Math.min(first, n - 1), n - 1)))])
export default {
  level: 'very hard',
  sections: ['dp-advanced', 'offline-methods'],
  call: {
    name: 'cheapestBoards',
    takes: {
      door: { type: 'int[]', label: 'Next room towards the nest', min: -1, max: 99998, least: 2, upTo: 100000, most: 8 },
      price: { type: 'int[]', label: 'Price of boarding it up', min: 0, max: 1000000000, least: 2, upTo: 100000, most: 8 },
      nights: { type: 'int[][]', label: 'Rooms with cheese', min: 1, max: 99999, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'long[]',
    valid({ door, price, nights }) {
      const n = door.length
      if (door[0] !== -1) return 'Room 0 is the nest, so its entry is -1.'
      const odd = door.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `The passage from room ${odd} has to lead to a room with a smaller number, 0 to ${odd - 1}.`
      if (price.length !== n) return `There are ${n} rooms, so ${n} prices are needed.`
      if (price[0] !== 0 || price.some((x, i) => i && x < 1)) return 'Prices: 0 for the nest, and at least 1 for all others.'
      if (nights.some((t) => !t.length)) return 'Nights: cheese lies in one room at least.'
      if (nights.some((t) => t.some((v) => v >= n))) return `Nights: the last room is number ${n - 1}.`
      if (nights.some((t) => new Set(t).size < t.length)) return 'Nights: no room is listed twice in the same night.'
      return nights.reduce((all, t) => all + t.length, 0) > 200000 ? 'Nights: all nights together have at most 200,000 rooms.' : undefined
    },
  },
  examples: [
    { in: { door: [-1, 0, 1, 1, 0, 4, 4, 2], price: [0, 9, 4, 6, 6, 7, 3, 8], nights: [[7, 3], [2, 5, 7], [6]] }, out: [9, 10, 3], why: 'First night: one board before room 1 for 9 keeps the mouse from 7 and 3. Boards before 2 and 3 would cost 10. Second night: the board before 2 for 4 is enough for 2 and 7, and the one before 4 for 6 is enough for 5. Third night: the board before 6 for 3.' },
    { in: { door: [-1, 0, 1, 2], price: [0, 5, 2, 7], nights: [[3], [1, 3]] }, out: [2, 5], why: 'For room 3 the cheapest passage on the way is the one before room 2. If cheese lies in room 1 as well, that one does not help, and the passage before room 1 is the only one that keeps the mouse from both.' },
  ],
  hidden: [
    { name: 'One passage', in: { door: [-1, 0], price: [0, 7], nights: [[1], [1]] }, breaks: 'Keeping something from the night before. Each morning all boards are taken away, and the second night costs 7 again.', catches: ['Leaves the boards where they are'] },
    { name: 'Cheese behind cheese', in: { door: [-1, 0, 1, 2], price: [0, 8, 9, 1], nights: [[2, 3], [1, 3]] }, breaks: 'Looking only at the outermost rooms. The board before 3 costs 1, but then the mouse gets to room 2.', catches: ['Forgets cheese on the way to other cheese', 'Takes the cheapest board for each room alone'] },
    { name: 'One board for three', in: { door: [-1, 0, 1, 1, 1], price: [0, 10, 4, 4, 4], nights: [[2, 3, 4], [4, 2]] }, breaks: 'Boarding up every room by itself. With three rooms the board before room 1 is cheaper, with two it is not.', catches: ['Takes the cheapest board for each room alone', 'Pays shared boards once but never joins two', 'Boards up only right before the cheese'] },
    { name: 'The same board for two', in: { door: [-1, 0, 1, 1], price: [0, 2, 5, 6], nights: [[2, 3]] }, breaks: 'Paying for the same board twice. It is the cheapest one for room 2 and for room 3.', catches: ['Takes the cheapest board for each room alone'] },
    { name: 'Not right at the nest', in: { door: [-1, 0, 1, 0, 3], price: [0, 9, 2, 8, 3], nights: [[2, 4], [4]] }, breaks: 'Boarding up the passages at the nest. Further out it is cheaper.', catches: ['Boards up right at the nest'] },
    { name: 'Dear boards', in: { door: [-1, 0, 0, 0], price: [0, 1000000000, 999999999, 1000000000], nights: [[3, 1, 2]] }, breaks: 'Adding up in 32 bits. The three boards cost nearly 3 billion.', catches: ['Adds up in 32 bits'] },
    { name: 'Dear only in between', in: { door: [-1, 0, 1, 1, 1], price: [0, 1000000000, 999999999, 999999998, 999999997], nights: [[2, 3, 4], [3, 4]] }, breaks: 'Adding up in 32 bits. The answer is small enough, but the three branches it is compared with cost nearly 3 billion.', catches: ['Adds up in 32 bits'] },
    { name: 'Three hundred by chance', size: 300, make: (r, n) => rooms(r, n, (i) => (r.chance(0.2) ? 0 : r.int(Math.max(0, i - 4), i - 1)), 1e9, someNights(r, n, n, 9)), breaks: 'A room that is taken off the stack too early, when the next one lies behind it or beside it.', catches: ['Takes the cheapest board for each room alone', 'Forgets cheese on the way to other cheese', 'Adds up in 32 bits'] },
    { name: 'Largest size, one long corridor', size: 100000, make: (r, n) => rooms(r, n, (i) => i - 1, 1e9, range(0, n).map(() => [n - 1 - r.int(0, n >> 2), r.int(1, n >> 1)])), breaks: 'Going along the whole corridor for each night. Only two rooms of 100,000 have cheese.', catches: ['whole-house-every-night'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => rooms(r, n, (i) => r.int(Math.max(0, i - 50), i - 1), 1e9, range(0, n).map(() => { const a = r.int(1, n - 1); return [a, ((a - 1 + r.int(1, n - 2)) % (n - 1)) + 1] })), breaks: 'Looking at every room of the house in every night.', catches: ['whole-house-every-night', 'Pays shared boards once but never joins two'] },
    { name: 'Largest size, cheese everywhere', size: 100000, make: (r, n) => { const on = (i) => (i - 1) >> 1, last = range(n >> 1, n); return rooms(r, n, on, 1000, [r.shuffle(range(1, n)), r.shuffle(last), ...range(1, last.length >> 1).map((i) => [last[i]])]) }, breaks: 'Comparing each room with cheese with every other one to find where they part. In the first night there are 99,999 of them.', catches: ['whole-house-every-night'] },
    { name: 'Largest size, a comb', size: 100000, make: (r, n) => rooms(r, n, (i) => (i % 2 ? Math.max(0, i - 2) : i - 1), 1e9, [range(1, n).filter((i) => i % 2 === 0), ...someNights(r, n, n >> 2, 3, n >> 1)]), breaks: 'A recursion along the small tree. In the first night it is as deep as the comb is long, 50,000 rooms.', catches: ['whole-house-every-night'] },
  ],
  random(r, n = r.int(2, 8)) {
    const near = r.chance(0.5)
    return rooms(r, n, (i) => r.int(near ? Math.max(0, i - 2) : 0, i - 1), n > 8 ? 1e9 : r.pick([4, 9, 30]), someNights(r, n, n > 8 ? n : r.int(1, 4), 4))
  },
  worst: (n) => ({ door: range(-1, n - 1), price: range(0, n).map((i) => (i ? ((i * 37) % 101) + 1 : 0)), nights: range(0, n >> 1).map((i) => [n - 1 - i, 1 + i]) }),
  approaches: [{ code: { js: `
function cheapestBoards(door, price, nights) {
  const n = door.length;
  const size = door.map(() => 1), heavy = door.map(() => 0), head = door.map(() => 0);
  const enter = door.map(() => 0), free = door.map(() => 1);
  const least = door.map(() => Infinity);
  for (let v = n - 1; v > 0; v--) size[door[v]] += size[v];
  for (let v = 1; v < n; v++) {
    const p = door[v];
    enter[v] = free[p];
    free[p] += size[v];
    free[v] = enter[v] + 1;
    least[v] = Math.min(least[p], price[v]);
    if (heavy[p] === 0 || size[v] > size[heavy[p]]) heavy[p] = v;
  }
  for (let v = 1; v < n; v++) head[v] = heavy[door[v]] === v ? head[door[v]] : v;
  const answers = [];
  for (const night of nights) {
    const sorted = [...night].sort((a, b) => enter[a] - enter[b]); //@ sort
    const stack = [0], total = [0];
    for (const v of sorted) {
      let x = v, y = stack[stack.length - 1];
      while (head[x] !== head[y]) {
        if (head[x] > head[y]) x = door[head[x]];
        else y = door[head[y]];
      }
      const meet = Math.min(x, y);                //@ meet
      while (stack[stack.length - 1] !== meet) {
        const cost = Math.min(least[stack.pop()], total.pop()); //@ fold
        if (stack[stack.length - 1] >= meet) {
          total[total.length - 1] += cost;        //@ hand
        } else {
          stack.push(meet);                       //@ fork
          total.push(cost);                       //@ fork
        }
      }
      stack.push(v);                              //@ push
      total.push(Infinity);                       //@ push
    }
    while (stack.length > 1) {
      const cost = Math.min(least[stack.pop()], total.pop()); //@ rest
      total[total.length - 1] += cost;            //@ rest
    }
    answers.push(total[0]);                       //@ answer
  }
  return answers;                                 //@ end
}
` } }],
}
