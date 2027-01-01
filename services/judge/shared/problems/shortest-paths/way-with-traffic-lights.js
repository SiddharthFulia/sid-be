// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[0, 1, 2], [2, 0, 4], [1, 2, 2], [1, 3, 1], [4, 2, 1], [3, 4, 3], [3, 5, 2], [5, 4, 1]]
const anyLight = (r, most) => { const green = r.int(1, most), red = r.int(0, most); return [green, red, r.int(0, green + red - 1)] }
function longTown(r, n, m) {
  const roads = range(1, n).map((v) => [Math.max(0, v - r.int(1, 3)), v, r.int(1, 1000)])
  while (roads.length < m) { const a = r.int(0, n - 2); roads.push([a, Math.min(n - 1, a + r.int(1, 3)), r.int(1, 1000)]) }
  return r.shuffle(roads)
}
const row = (n, m, length) => range(0, m).map((i) => { const a = n - 2 - Math.floor((i * (n - 1)) / m); return [a, a + 1, length(i)] })
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'earliestArrival',
    takes: {
      lights: { type: 'int[][]', label: 'Lights (green, red, shift)', min: 0, max: 999, least: 1, upTo: 20000, most: 6 },
      roads: { type: 'int[][]', label: 'Roads (two crossings, seconds)', min: 0, max: 19999, least: 0, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ lights, roads }) {
      const n = lights.length
      for (const light of lights) {
        if (light.length !== 3) return 'Each light needs its green seconds, its red seconds and its shift, such as [4, 5, 0].'
        if (light[0] < 1 || light[0] > 500 || light[1] > 500) return 'A light is green for 1 to 500 seconds and red for 0 to 500.'
        if (light[2] >= light[0] + light[1]) return `The shift ${light[2]} is not inside the cycle of ${light[0] + light[1]} seconds.`
      }
      for (const road of roads) {
        if (road.length !== 3) return 'Each road needs two crossings and its seconds, such as [0, 2, 15].'
        if (road[0] >= n || road[1] >= n) return `There is no crossing ${Math.max(road[0], road[1])}. With ${n} lights the last one is ${n - 1}.`
        if (road[0] === road[1]) return `A road leads from crossing ${road[0]} to itself.`
        if (road[2] < 1 || road[2] > 1000) return 'A road takes 1 to 1,000 seconds.'
      }
    },
  },
  examples: [
    { in: { lights: [[4, 5, 6], [5, 2, 0], [2, 5, 6], [4, 4, 4], [3, 1, 2], [4, 5, 2]], roads: FIRST }, out: 11, why: 'The van waits 3 seconds at 0 and is at crossing 2 at second 7. After 1 second more it goes on and is at 4 at second 9. There it waits 1 second again and arrives at 11. Over 1 and 3 the roads are shorter, but the lights make it 14.' },
    { in: { lights: [[3, 2, 0], [2, 4, 1], [1, 9, 4]], roads: [[1, 0, 4], [2, 1, 5]] }, out: 10, why: 'The light at 0 is green. At second 4 the van is at crossing 1, where it is red for 1 second more. It goes on at 5 and arrives at 10. The last light is red then, but that does not matter.' },
    { in: { lights: [[2, 2, 0], [2, 2, 0], [2, 2, 0]], roads: [[0, 1, 3]] }, out: -1, why: 'No road leads to crossing 2.' },
  ],
  hidden: [
    { name: 'The factory is at the beach', in: { lights: [[1, 9, 5]], roads: [] }, breaks: 'Waiting for green although the van has arrived. With one crossing the answer is 0.', catches: ['Waits at the beach, too'] },
    { name: 'Red at the start', in: { lights: [[3, 4, 3], [5, 0, 0]], roads: [[0, 1, 2]] }, breaks: 'Driving off at second 0 without looking. The light at crossing 0 has just turned red, and it stays so for 4 seconds.', catches: ['Does not look at the first light'] },
    { name: 'Just as the red begins', in: { lights: [[9, 1, 0], [6, 3, 0], [1, 0, 0]], roads: [[0, 1, 6], [1, 2, 1]] }, breaks: 'Driving on in the second in which green ends. The green seconds are those from 0 to 5, and at 6 it is red.', catches: ['Drives in the first red second'] },
    { name: 'One second before green', in: { lights: [[500, 500, 999], [1, 0, 0]], roads: [[0, 1, 5]] }, breaks: 'Waiting for 500 seconds, or for a whole cycle. At second 0 the last red second runs, so the van goes on at second 1.', catches: ['Waits for the whole red phase'] },
    { name: 'Half of the red is over', in: { lights: [[9, 1, 0], [2, 6, 0], [1, 0, 0]], roads: [[0, 1, 5], [1, 2, 1]] }, breaks: 'Waiting for all red seconds. At second 5 three of the six are over, so only three are left.', catches: ['Waits for the whole red phase'] },
    { name: 'The light began earlier', in: { lights: [[9, 1, 0], [3, 5, 4], [1, 0, 0]], roads: [[0, 1, 4], [1, 2, 1]] }, breaks: 'Forgetting the shift. At second 4 the light is at the beginning of its cycle, not in the middle.', catches: ['Forgets the shift'] },
    { name: 'The shorter road, the longer wait', in: { lights: [[9, 1, 0], [1, 9, 0], [5, 0, 0], [1, 0, 0]], roads: [[0, 1, 1], [1, 3, 1], [0, 2, 4], [2, 3, 4]] }, breaks: 'Choosing the way by the roads alone. Over 1 it is 2 seconds of driving, but 9 of waiting.', catches: ['Finds the shortest way first, then waits'] },
    { name: 'Roads named from the far end', in: { lights: [[5, 5, 0], [5, 5, 0], [5, 5, 0]], roads: [[2, 1, 2], [1, 0, 2]] }, breaks: 'Driving each road from its first crossing to its second only.', catches: ['Uses each road in one direction only'] },
    { name: 'Largest size, a round square', size: 100000, make: (r, m) => { const n = Math.min(20000, Math.max(3, Math.floor(m / 5))); return { lights: r.list(n, () => anyLight(r, 500)), roads: range(0, m).map((i) => (i < n - 1 ? [0, i + 1, i === n - 2 ? 1000 : r.int(1, 400)] : [1 + (i % (n - 1)), 1 + ((i + 1 + (i % 7)) % (n - 1)), r.int(1, 400)])).filter((p) => p[0] !== p[1]) } }, breaks: 'Forgetting a light somewhere. All crossings lie around one square, and the quickest way leads over several of them.', catches: ['Forgets the shift'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Choosing the way by the roads alone. With thousands of lights on the way this is far from the best.', catches: ['rounds', 'Finds the shortest way first, then waits'] },
    { name: 'Largest size, all in a row', size: 100000, make: (r, m) => { const n = Math.min(20000, Math.max(2, Math.floor(m / 5))); return { lights: r.list(n, () => anyLight(r, 500)), roads: row(n, m, () => r.int(1, 1000)) } }, breaks: 'Going over all roads in rounds. They are listed from the far end, so each round gets one crossing further.', catches: ['rounds', 'Waits for the whole red phase'] },
    { name: 'Largest size, always the full red', size: 100000, make: (r, m) => { const n = Math.min(20000, Math.max(2, Math.floor(m / 5))); return { lights: range(0, n).map((v) => [500, 500, v % 2 ? 0 : 500]), roads: row(n, m, () => 1000) } }, want: ({ lights }) => (lights.length - 1) * 1500, breaks: 'Driving on in the second in which the red begins. That happens at each of the 19,999 lights on the way.', catches: ['rounds', 'Drives in the first red second'] },
  ],
  random(r, n) {
    if (n) { const size = Math.min(20000, Math.max(3, Math.floor(n / 5))); return { lights: r.list(size, () => anyLight(r, 500)), roads: longTown(r, size, n) } }
    const few = r.int(3, 6), pairs = r.shuffle(range(0, few).flatMap((a) => range(a + 1, few).map((b) => [a, b]))).slice(0, r.int(few - 1, 8))
    return { lights: r.list(few, () => anyLight(r, 4)), roads: pairs.map(([a, b]) => (r.chance(0.5) ? [a, b, r.int(1, 5)] : [b, a, r.int(1, 5)])) }
  },
  worst: (n) => ({ lights: range(0, n).map((v) => [2, 3, v % 5]), roads: row(n, 2 * n, () => 2) }),
  approaches: [{ code: { js: `
// A small heap of pairs, the earliest second on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeEarliest(heap) {
  const top = heap[0], last = heap.pop(), size = heap.length;
  if (!size) return top;
  let i = 0;
  for (let kid; (kid = 2 * i + 1) < size; i = kid) {
    if (kid + 1 < size && heap[kid + 1][0] < heap[kid][0]) kid++;
    if (heap[kid][0] >= last[0]) break;
    heap[i] = heap[kid];
  }
  heap[i] = last;
  return top;
}

function earliestArrival(lights, roads) {
  const near = lights.map(() => []);
  for (const [a, b, s] of roads) {
    near[a].push([b, s]);
    near[b].push([a, s]);
  }

  const arrive = Array(lights.length).fill(Infinity);          //@ begin
  arrive[0] = 0;                                     //@ begin
  const heap = [[0, 0]];                             //@ begin
  while (heap.length) {
    let [time, a] = takeEarliest(heap);              //@ take
    if (time > arrive[a]) continue;                  //@ old
    if (a === lights.length - 1) return time;        //@ end
    const [green, red, shift] = lights[a];           //@ light
    const phase = (time + shift) % (green + red);    //@ light
    if (phase >= green) {
      time += green + red - phase;                   //@ wait
    }
    for (const [b, s] of near[a]) {
      if (time + s >= arrive[b]) continue;
      arrive[b] = time + s;                          //@ better
      add(heap, [time + s, b]);                      //@ better
    }
  }
  return -1;                                         //@ none
}
` } }],
}
