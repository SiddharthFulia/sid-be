// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const trips = (n) => (n === 1 ? '1 trip' : `${n} trips`)
const equalTolls = ({ tolls, k }) => { let left = k, total = 0; for (let n = 1; left > 0; n++) { const many = Math.min(left, tolls.length - n + 1); total += many * n * tolls[0]; left -= many } return total }
export default {
  level: 'very hard',
  sections: ['two-pointers', 'arrays'],
  call: {
    name: 'cheapestTrips',
    takes: {
      tolls: { type: 'int[]', label: 'Toll at each station', min: 1, max: 1000, least: 1, upTo: 100000, most: 6 },
      k: { type: 'int', label: 'How many trips, k', min: 1, max: 1000000000, most: 21 },
    },
    gives: 'long',
    valid: ({ tolls, k }) => (k <= (tolls.length * (tolls.length + 1)) / 2 ? undefined : `There are only ${trips((tolls.length * (tolls.length + 1)) / 2)} past ${tolls.length === 1 ? 'one station' : `${tolls.length} stations`}.`),
  },
  examples: [
    { in: { tolls: [2, 1, 3, 1, 2], k: 6 }, out: 12, why: 'In order the 15 costs are 1, 1, 2, 2, 3, 3, 3, 4, 4, 5 and so on. The first six make 12. Only two of the three trips for 3 belong to them.' },
    { in: { tolls: [4, 1, 9], k: 4 }, out: 19, why: 'The six costs are 1, 4, 5, 9, 10 and 14. Two stations together for 5 are cheaper than the last one alone for 9.' },
    { in: { tolls: [2, 2, 2], k: 6 }, out: 20, why: 'All trips count: three for 2, two for 4 and one for 6.' },
  ],
  hidden: [
    { name: 'One station', in: { tolls: [7], k: 1 }, breaks: 'A search whose upper end is never the answer. Only one trip exists, and it costs as much as the whole road.' },
    { name: 'The cheapest one only', in: { tolls: [5, 3, 4, 3], k: 1 }, breaks: 'Adding all trips that cost as much as the last one. Two cost 3, and only one of them is asked for.', catches: ['Adds every trip of the same cost'] },
    { name: 'Equal tolls', in: { tolls: [2, 2, 2, 2], k: 6 }, breaks: 'Taking one trip for 4, or all three of them. Four trips for 2 come first, so two for 4 belong to the answer.', catches: ['Adds the last cost only once', 'Adds every trip of the same cost'] },
    { name: 'A dear station in the middle', in: { tolls: [1, 1, 9, 1, 1], k: 6 }, breaks: 'Taking short trips first. Both trips past two cheap stations cost less than the single dear one.', catches: ['Takes the shortest trips first'] },
    { name: 'Several fall out at once', in: { tolls: [1, 2, 1, 6, 1], k: 7 }, breaks: 'Taking off a toll when a station leaves the window. The whole trip that began there leaves the total.', catches: ['Takes off one toll and not the whole trip'] },
    { name: 'Every trip there is', in: { tolls: [3, 1, 2, 5], k: 10 }, breaks: 'Counting only the longest trip for each last station. All shorter ones inside it count as well.', catches: ['Adds only the longest trip of a window'] },
    { name: 'The highest tolls', in: { tolls: [1000, 1000, 1, 1000], k: 9 }, breaks: 'A table or a search made for small costs. The whole road costs 3,001 here.' },
    { name: 'Two thousand stations', size: 2000, make: (r, n) => ({ tolls: r.ints(n, 1, 1000), k: Math.ceil(n * n * 0.175) }), breaks: 'Short trips first. Among two million trips many long ones past cheap stations come before short ones past dear ones.', catches: ['Takes the shortest trips first'] },
    { name: 'Largest size, few trips', size: 100000, make: (r, n) => ({ tolls: r.ints(n, 1, 1000), k: n }), breaks: 'Writing down the costs of all trips before the first one is added. There are 5 billion, which would fill 40 gigabytes.', catches: ['all-trips'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Taking the next cheapest trip k times. With hundreds of millions of trips even a heap is far too slow.', catches: ['all-trips', 'cheapest-next'] },
    { name: 'Largest size, every toll 1,000', size: 100000, make: (r, n) => ({ tolls: Array(n).fill(1000), k: Math.min(1000000000, (n * (n + 1)) / 2) }), want: equalTolls, breaks: 'A total in 32 bits. Here it is more than 5 million billion, the largest that is possible.', catches: ['all-trips', 'cheapest-next'] },
    { name: 'Largest size, every toll 1', size: 100000, make: (r, n) => ({ tolls: Array(n).fill(1), k: Math.min(999999999, Math.floor((n * n) / 2)) }), want: equalTolls, breaks: 'Mending the ties carelessly. At the border almost 90,000 trips cost the same, and only some of them count.', catches: ['all-trips', 'cheapest-next', 'Adds every trip of the same cost', 'Adds the last cost only once'] },
  ],
  random(r, n = r.int(1, 6)) {
    const all = (n * (n + 1)) / 2
    if (n > 6) return { tolls: r.ints(n, 1, 1000), k: Math.min(1000000000, r.int(Math.ceil(all / 8), Math.ceil(all / 5))) }
    return { tolls: r.ints(n, 1, r.pick([2, 4, 9])), k: r.int(1, all) }
  },
  worst(n) { return { tolls: range(0, n).map((i) => 1 + ((i * 7919 + 31) % 997)), k: Math.min(1000000000, Math.ceil((n * (n + 1)) / 10)) } },
  approaches: [{ code: { js: `
function cheapestTrips(tolls, k) {
  let lo = 0, hi = 0;                          //@ begin
  for (const toll of tolls) hi += toll;        //@ begin
  while (hi - lo > 1) {
    const guess = Math.floor((lo + hi) / 2);   //@ guess
    if (walk(tolls, guess)[0] >= k) hi = guess;   //@ enough
    else lo = guess;                           //@ few
  }
  const [count, total] = walk(tolls, hi);      //@ again
  return total - (count - k) * hi;             //@ repair
}

function walk(tolls, limit) {
  let left = 0, window = 0, inside = 0, count = 0, total = 0;
  for (let end = 0; end < tolls.length; end++) {
    window += tolls[end];                      //@ grow
    inside += tolls[end] * (end - left + 1);   //@ inside
    while (window > limit) {
      inside -= window;                        //@ leave
      window -= tolls[left];                   //@ shrink
      left++;                                  //@ shrink
    }
    count += end - left + 1;                   //@ count
    total += inside;                           //@ total
  }
  return [count, total];
}
` } }],
}
