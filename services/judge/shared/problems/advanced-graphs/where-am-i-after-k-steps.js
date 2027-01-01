// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'roomsAfter',
    takes: {
      door: { type: 'int[]', label: 'Where each door leads', min: 0, max: 49999, least: 1, upTo: 50000, most: 9 },
      nights: { type: 'long', label: 'Nights', min: 0, max: 1000000000000000, most: 40 },
    },
    gives: 'int[]',
    valid({ door }) {
      const far = door.find((to) => to >= door.length)
      if (far !== undefined) return `There is no room ${far}. With ${door.length} rooms the last one is ${door.length - 1}.`
    },
  },
  examples: [
    { in: { door: [2, 3, 5, 1, 2, 0, 5, 4], nights: 5 }, out: [5, 3, 0, 1, 5, 2, 0, 2], why: 'The ghost from room 7 goes 7 → 4 → 2 → 5 → 0 → 2. The one from room 1 goes to and fro between 1 and 3.' },
    { in: { door: [1, 2, 3, 4, 4], nights: 2 }, out: [2, 3, 4, 4, 4], why: 'The door of room 4 leads back into room 4. Whoever gets there stays.' },
    { in: { door: [3, 0, 1, 2], nights: 30 }, out: [2, 3, 0, 1], why: 'All four rooms form one circle. After 28 nights every ghost is at home again, and 2 more nights follow.' },
  ],
  cases: [
    { name: 'One room', in: { door: [0], nights: 1000 } },
    { name: 'No night at all', in: { door: [1, 2, 0, 0], nights: 0 } },
    { name: 'One night', in: { door: [1, 2, 0, 0, 3], nights: 1 } },
    { name: 'Nobody ever leaves', in: { door: [0, 1, 2, 3], nights: 7 } },
    { name: 'All doors lead to one room', in: { door: [3, 3, 3, 3, 3], nights: 40 } },
    { name: 'Still on the way to the circle', in: { door: [1, 2, 3, 4, 5, 6, 6], nights: 4 } },
    { name: 'A long way before a circle of two', in: { door: [1, 2, 3, 4, 3], nights: 6 } },
    { name: 'Circles of 2, 3 and 4 rooms', in: { door: [1, 0, 3, 4, 2, 6, 7, 8, 5], nights: 1007 } },
    { name: 'Two ways into the same circle', in: { door: [1, 2, 3, 4, 0, 0, 5, 3], nights: 99 } },
  ],
  large: [9, 1000, 50000],
  random(r, n) {
    const size = n || r.int(1, 9), names = r.shuffle(upTo(size)), door = Array(size)
    upTo(size).forEach((i) => { door[names[i]] = names[r.chance(n ? 0.999 : 0.6) ? Math.max(0, i - 1) : r.int(0, size - 1)] })
    return { door, nights: n === 1000 ? 500 : n ? 999999999999999 - r.int(0, 99) : r.pick([r.int(1, 6), r.int(1, 12), r.int(20, 40)]) }
  },
  worst: (n) => ({ door: upTo(n).map((i) => (i + 1 < n ? i + 1 : n >> 1)), nights: 1000000000000000 }),
  approaches: [{ code: { js: `
function roomsAfter(door, nights) {
  const behind = door.map(() => []);           // from which rooms one gets here
  door.forEach((to, room) => behind[to].push(room));
  const result = Array(door.length).fill(-1);  //@ begin
  const seen = Array(door.length).fill(false), way = [];

  for (let start = 0; start < door.length; start++) {
    if (result[start] >= 0) continue;
    let room = start;
    while (!seen[room]) {                      //@ walk
      seen[room] = true;
      room = door[room];                       //@ walk
    }
    const circle = [room];
    while (door[circle.at(-1)] !== room) circle.push(door[circle.at(-1)]);
    const length = circle.length;
    circle.forEach((r, i) => {
      result[r] = circle[(i + nights) % length];   //@ round
    });

    circle.forEach((gate, i) => {
      const stack = behind[gate].filter((r) => result[r] < 0).map((r) => [r, 1]);
      while (stack.length) {
        const [r, depth] = stack.pop();
        way[depth] = r;                        //@ back
        if (nights < depth) result[r] = way[depth - nights];   //@ near
        else result[r] = circle[(i + nights - depth) % length];   //@ far
        for (const x of behind[r]) stack.push([x, depth + 1]);
      }
    });
  }
  return result;                               //@ end
}
` } }],
}
