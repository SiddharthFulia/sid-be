// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['heaps', 'dp-advanced'],
  call: {
    name: 'shortestDrive',
    takes: {
      cars: { type: 'int[]', label: 'Positions of the cars', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      parks: { type: 'int[][]', label: 'Car parks, position and room', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 4 },
    },
    gives: 'long',
    valid({ parks }) {
      const odd = parks.find((p) => p.length !== 2 || p[1] < 1)
      if (odd) return `[${odd.join(', ')}] is no car park. Write its position and a room of 1 or more.`
    },
  },
  examples: [
    { in: { cars: [5, 10, 17, 19], parks: [[18, 1], [4, 1], [15, 2], [9, 1]] }, out: 5, why: 'The cars drive 5 to 4, 10 to 9, 17 to 15 and 19 to 18, that is 1 + 1 + 2 + 1. The park at 18 is nearer for the car at 17, but then the last car would have to drive back to 15.' },
    { in: { cars: [3, 8, 3], parks: [[5, 2]] }, out: -1, why: 'Three cars and two places.' },
    { in: { cars: [6, 2], parks: [[3, 9]] }, out: 4, why: 'Both cars park at 3, and the other places stay empty.' },
  ],
  hidden: [
    { name: 'One place short at the far end', in: { cars: [0, 1000000000, 1000000000], parks: [[1000000000, 1], [0, 2]] }, breaks: 'A search for a free place that ends after a while. One car at the far end has to drive the whole road.' },
    { name: 'The whole road before one car', in: { cars: [0], parks: [[1000000000, 1]] }, breaks: 'Code that only looks at parks on the left of a car. The only one lies at the other end of the road.' },
    { name: 'The list has another order', in: { cars: [12, 10], parks: [[11, 1], [14, 1]] }, breaks: 'Letting the cars choose in the order of the list, or fixing the shortest drive first. Both cars are 1 from 11, and the wrong one may take it.', catches: ['Each car takes the nearest free place', 'The shortest drive of all first'] },
    { name: 'The first car has to step back', in: { cars: [8, 11], parks: [[3, 1], [10, 1]] }, breaks: 'Sending the car at 8 to 10, because that is near. Then the car at 11 has to drive 8 back to the park at 3.', catches: ['Each car takes the nearest free place'] },
    { name: 'More places than cars', in: { cars: [20, 23], parks: [[2, 2], [21, 1], [25, 2]] }, breaks: 'Giving the first car the first place, the second car the second one, and so on. The places at 2 are not needed at all.', catches: ['Cars and places in order, from the left'] },
    { name: 'Two groups far from each other', in: { cars: [3, 60], parks: [[4, 1], [30, 1], [59, 1]] }, breaks: 'Shifting all cars along the places as one block. The best places do not lie side by side here.', catches: ['Cars on neighbouring places'] },
    { name: 'A place that is given back', in: { cars: [7, 12, 14], parks: [[6, 2], [13, 1]] }, breaks: 'Letting a later park take a car over for good. The park at 13 takes the car at 12, but the car at 14 needs this place more.', catches: ['Takes cars over, but never gives a place back'] },
    { name: 'A full park in the middle', in: { cars: [9, 10, 11, 12], parks: [[10, 2], [20, 5], [1, 5]] }, breaks: 'Not counting how many cars a park has taken already. Two of the four do not fit in at 10.', catches: ['Sends each car to the nearest park, full or not'] },
    { name: 'One place too few', in: { cars: [5, 5, 5, 5], parks: [[5, 1], [6, 2]] }, breaks: 'Code that returns a distance although one car has no place, or never comes to an end while it searches one.', catches: ['Sends each car to the nearest park, full or not'] },
    { name: 'All at the same position', in: { cars: [4, 4, 4], parks: [[4, 1], [4, 2], [9, 3]] }, breaks: 'Code that loses a car or a park when several stand at one position. Nobody has to drive at all.' },
    { name: 'A thousand cars, a thousand parks', size: 1000, make: 'random', breaks: 'Whatever is right only for a few cars. A table, heaps and stacks have to agree here.', catches: ['Each car takes the nearest free place', 'Cars on neighbouring places', 'Takes cars over, but never gives a place back'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'The table with a cell for each park and each number of cars. That makes 10 billion cells.', catches: ['park-by-park'] },
    { name: 'Largest size, huge car parks', size: 100000, make: (r, n) => ({ cars: r.ints(n, 0, 1000000000), parks: Array.from({ length: n }, () => [r.int(0, 1000000000), 1000000000]) }), want({ cars, parks }) { const at = parks.map((p) => p[0]).sort((a, b) => a - b), c = [...cars].sort((a, b) => a - b); let j = 0, all = 0; for (const x of c) { while (j + 1 < at.length && Math.abs(at[j + 1] - x) <= Math.abs(at[j] - x)) j++; all += Math.abs(at[j] - x) } return all }, breaks: 'An entry for every single place. Each park has room for a billion cars, and there are 100,000 parks.', catches: ['park-by-park'] },
    { name: 'Largest size, from one end to the other', size: 100000, make: (r, n) => ({ cars: Array(n).fill(0), parks: Array.from({ length: n }, () => [1000000000, 1]) }), want: ({ cars }) => cars.length * 1000000000, breaks: 'Sums in 32 bits, and a far place that is not far enough. Every car drives a billion, 10 to the power of 14 in all.', catches: ['park-by-park'] },
    { name: 'Largest size, one place missing', size: 100000, make: (r, n) => ({ cars: r.ints(n, 0, 1000000000), parks: [[r.int(0, 1000000000), n - 2], [r.int(0, 1000000000), 1]] }), want: () => -1, breaks: 'Code that compares the cars with the number of parks, or sends the last car to a full one.', catches: ['Sends each car to the nearest park, full or not'] },
  ],
  random(r, n = r.int(1, 6)) {
    const end = n > 6 ? 1000000000 : r.pick([8, 20]), many = n > 6 ? n : r.int(1, 4)
    return { cars: r.ints(n, 0, end), parks: Array.from({ length: many }, () => [r.int(0, end), r.int(1, 3)]) }
  },
  worst: (n) => ({ cars: range(0, n).map((i) => (i * 7919) % 99991), parks: range(0, n).map((i) => [(i * 104729) % 99989, 1 + (i % 2)]) }),
  approaches: [{ code: { js: `
function shortestDrive(cars, parks) {
  let room = 0, total = 0;
  for (const park of parks) room += park[1];           //@ room
  if (room < cars.length) return -1;                   //@ room
  const points = cars.map((x) => [x, 0]).concat(parks);   //@ begin
  points.sort((a, b) => a[0] - b[0]);                  //@ begin
  const places = [-1e10], free = [cars.length], reach = [];   //@ begin
  for (const [x, size] of points) {
    if (size === 0) {
      const price = x - places[places.length - 1];     //@ park
      total += price;                                  //@ park
      if (--free[free.length - 1] === 0) {             //@ park
        places.pop();
        free.pop();
      }
      reach.push(x + price);                           //@ reach
      continue;
    }
    let left = size;
    while (left > 0 && reach.length > 0 && reach[reach.length - 1] > x) {
      const gain = reach.pop() - x;                    //@ take
      total -= gain;                                   //@ take
      left--;                                          //@ take
      places.push(x - gain);                           //@ back
      free.push(1);                                    //@ back
    }
    if (left > 0) {
      places.push(x);                                  //@ free
      free.push(left);                                 //@ free
    }
  }
  return total;                                        //@ end
}
` } }],
}
