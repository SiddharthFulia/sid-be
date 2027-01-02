// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n) => `${n} ${n === 1 ? 'find' : 'finds'}`
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'dp-grids'],
  call: {
    name: 'shortestStretch',
    takes: {
      finds: { type: 'int[][]', label: 'Finds [kilos, euros]', min: 1, max: 1000000000, least: 1, upTo: 10000, most: 7, width: 2 },
      room: { type: 'int', label: 'Kilos the bag carries', min: 1, max: 300, most: 7 },
      goal: { type: 'long', label: 'Euros it has to bring', min: 1, max: 1000000000000 },
    },
    gives: 'int',
    valid: ({ finds }) => (finds.some((f) => f[0] > 1000) ? 'A find weighs 1 to 1,000 kilos.' : undefined),
  },
  examples: [
    { in: { finds: [[2, 9], [5, 14], [2, 6], [4, 13], [3, 11], [2, 9], [3, 5]], room: 6, goal: 22 }, out: 3, why: 'The stretch with 13, 11 and 9 euros will do: 13 and 9 weigh 6 kilos and bring 22. The neighbours 13 and 11 would bring more, but they weigh 7 kilos.' },
    { in: { finds: [[3, 9], [2, 5]], room: 4, goal: 10 }, out: -1, why: 'Both together bring 14 euros and weigh 5 kilos, one too many. Each alone brings less than 10.' },
    { in: { finds: [[7, 50], [2, 6], [3, 9], [1, 4]], room: 5, goal: 15 }, out: 2, why: 'The first find is too heavy for the bag. 6 and 9 lie side by side, weigh 5 kilos and bring just 15.' },
  ],
  hidden: [
    { name: 'One find will do', in: { finds: [[1, 1]], room: 1, goal: 1 }, breaks: 'Looking only for bags with two things in them. The single find fills the bag and reaches the goal.' },
    { name: 'One find, too heavy', in: { finds: [[3, 9]], room: 2, goal: 9 }, breaks: 'Forgetting the weight. The find is worth enough, but the bag cannot lift it.' },
    { name: 'The best one per kilo stays down', in: { finds: [[4, 12], [3, 10], [4, 12]], room: 8, goal: 24 }, breaks: 'Packing the most euros per kilo first. With the 10 in the bag there is no room for both finds of 12.', catches: ['Packs the most euros per kilo first'] },
    { name: 'A kilo that stays free', in: { finds: [[2, 8], [3, 10], [4, 13]], room: 6, goal: 21 }, breaks: 'Going by the price per kilo once more. 8 and 10 come first, leave one kilo free and bring only 18.', catches: ['Packs the most euros per kilo first'] },
    { name: 'Light and heavy parts', in: { finds: [[1, 5], [4, 7], [3, 9], [3, 8]], room: 4, goal: 14 }, breaks: 'Giving the whole room to both parts. Once 9 is on the left and 8 on the right, that looks like 17, but they weigh 6 kilos.', catches: ['Gives the whole room to both parts'] },
    { name: 'The newest one is still needed', in: { finds: [[2, 3], [2, 6], [3, 4], [1, 5]], room: 3, goal: 11 }, breaks: 'Losing the find that came in last when the right part is turned over. 6 and 5 make 11, three finds apart.', catches: ['Loses the newest find when it turns'] },
    { name: 'Two ways to the same value', in: { finds: [[2, 7], [1, 3], [1, 4], [3, 6]], room: 4, goal: 10 }, breaks: 'Striking the first find out of the table. The 7 can be made from the next two as well.', catches: ['Takes the oldest find out of the table'] },
    { name: 'A poorer one that begins later', in: { finds: [[2, 5], [1, 3], [3, 9]], room: 6, goal: 9 }, breaks: 'Keeping only the best value with its beginning. All three bring 17, but the last one alone is enough.', catches: ['Keeps one beginning for each best value'] },
    { name: 'Room for the same one again', in: { finds: [[2, 5], [3, 4]], room: 4, goal: 10 }, breaks: 'Filling the table from the light bags up. Then the find for 5 euros is packed twice.', catches: ['Packs the same find again'] },
    { name: 'Three very dear things', in: { finds: [[1, 1000000000], [1000, 5], [1, 1000000000], [1, 1000000000]], room: 3, goal: 3000000000 }, breaks: 'Counting euros in 32 bits. Three billion do not fit, and the find of 1,000 kilos only counts for the length.', catches: ['Counts the euros in 32 bits'] },
    { name: 'Largest size, by chance', size: 10000, make: 'random', breaks: 'Packing anew from every left end. Here it takes thousands of finds until a bag is good enough.', catches: ['each-left-end', 'Counts the euros in 32 bits'] },
    { name: 'Largest size, never enough', size: 10000, make: (r, n) => ({ finds: r.list(n, () => [r.int(1, 4), r.int(900000000, 1000000000)]), room: 300, goal: 1000000000000 }), want: () => -1, breaks: 'Hoping that a run ends early. No bag brings a thousand billion, so each run goes on to the end of the line.', catches: ['each-left-end'] },
    { name: 'Largest size, both ends are needed', size: 10000, make: (r, n) => ({ finds: r.list(n, (i) => (i === 0 || i === n >> 1 || i === n - 1 ? [100, 1000000000] : [r.int(1, 9), r.int(1, 1000000)])), room: 300, goal: 3000000000 }), want: ({ finds }) => finds.length, breaks: 'Beginning to forget too early. Only three finds together are enough, and they lie at both ends and in the middle.', catches: ['each-left-end', 'Counts the euros in 32 bits'] },
    { name: 'Largest size, partners far apart', size: 10000, make: (r, n) => { const far = Math.max(1, Math.floor(n / 6)); return { finds: r.list(n, (i) => (i % far === 0 ? [(i / far) % 2 ? 250 : 100, 900000000] : [r.int(1, 9), r.int(1, 10000)])), room: 300, goal: 1800000000 } }, want: ({ finds }) => 2 * Math.max(1, Math.floor(finds.length / 6)) + 1, breaks: 'Not looking at the weight of both parts. Neighbours among the dear finds weigh 350 kilos together, only every second one fits.', catches: ['each-left-end', 'Gives the whole room to both parts'] },
  ],
  random(r, n = r.int(1, 7)) {
    if (n > 7) return { finds: r.list(n, () => [r.int(1, 100), r.int(1, 1000000000)]), room: 300, goal: 9000000 * n }
    const room = r.int(2, 7)
    return { finds: r.list(n, () => [r.int(1, room), r.int(1, 12)]), room, goal: r.int(3, 26) }
  },
  worst: (n) => ({ finds: range(0, n).map((i) => [1 + ((i * 7) % 5), 500000 + ((i * 7919) % 1000)]), room: 300, goal: 1000000000000 }),
  approaches: [{ code: { js: `
function put(bag, [kilos, euros]) {
  for (let k = bag.length - 1; k >= kilos; k--) {
    if (bag[k - kilos] + euros > bag[k]) bag[k] = bag[k - kilos] + euros;
  }
}

function bestBag(a, b) {
  let most = 0;
  for (let k = 0, rest = b.length - 1; rest >= 0; k++, rest--) {
    if (a[k] + b[rest] > most) most = a[k] + b[rest];
  }
  return most;
}

function shortestStretch(finds, room, goal) {
  const n = finds.length, front = new Array(n + 1);   //@ begin
  let left = 0, middle = 0, best = n + 1;        //@ begin
  let back = new Float64Array(room + 1);         //@ begin
  front[0] = new Float64Array(room + 1);         //@ begin
  for (let right = 0; right < n; right++) {
    put(back, finds[right]);                     //@ put
    while (bestBag(front[left], back) >= goal) {   //@ ask
      if (right - left + 1 < best) {
        best = right - left + 1;                 //@ best
      }
      if (left === middle) {
        middle = right + 1;                      //@ turn
        back = new Float64Array(room + 1);       //@ turn
        front[middle] = new Float64Array(room + 1);   //@ turn
        for (let j = right; j >= left; j--) {    //@ turn
          front[j] = front[j + 1].slice();       //@ turn
          put(front[j], finds[j]);               //@ turn
        }
      }
      left++;                                    //@ drop
    }
  }
  return best <= n ? best : -1;                  //@ end
}
` } }],
}
