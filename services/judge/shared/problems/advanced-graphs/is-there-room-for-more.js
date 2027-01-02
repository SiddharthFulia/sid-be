// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
function airport(r, places, count, most, deep = 0) {
  const belts = [], beside = new Map(), pair = (a, b) => `${Math.min(a, b)},${Math.max(a, b)}`
  // In a small picture there is only space for a few belts between the same two places
  const fits = (some) => some.every(([a, b]) => (beside.get(pair(a, b)) ?? 0) < (places > 3 ? 2 : 1))
  const add = (some) => { for (const x of some) { belts.push(x); beside.set(pair(...x), (beside.get(pair(...x)) ?? 0) + 1) } }
  for (let k = 0; k < count && belts.length < count / 2; k++) {
    const now = r.int(1, most), stops = places > 2 ? [...new Set(r.list(r.int(deep, deep + Math.min(4, places - 2)), () => r.int(1, places - 2)))] : [], way = [0, ...stops, places - 1]
    const some = way.slice(1).map((b, i) => [way[i], b, now + (r.chance(0.55) ? 0 : r.int(1, most)), now])
    if (belts.length + some.length <= count && fits(some)) add(some)
  }
  for (let k = 0; k < 3 * count && belts.length < count; k++) {
    const a = r.int(0, places - 1), b = r.int(0, places - 2), one = [[a, b < a ? b : b + 1, r.int(1, most), 0]]
    if (fits(one)) add(one)
  }
  return { places, belts: r.shuffle(belts) }
}
function crossed(r) {
  const places = r.int(4, 7), last = places - 1, [a, b, c, d] = r.shuffle(upTo(places).slice(1, -1)), now = r.int(1, 6), free = () => r.int(1, 9)
  const belts = [[0, a, now, now], [a, b, now + r.int(0, 4), now], [b, last, now, now]]
  belts.push(...(c === undefined ? [[0, b, free(), 0]] : [[0, c, free(), 0], [c, b, free(), 0]]), ...(d === undefined ? [[a, last, free(), 0]] : [[a, d, free(), 0], [d, last, free(), 0]]))
  return { places, belts: r.shuffle(belts) }
}
function row(r, n) {
  const belts = []
  for (let i = 0; i + 1 < n; i++) {
    const now = r.int(400, 1000)
    belts.push([i, i + 1, now + (r.chance(0.5) ? 0 : r.int(400, 1000)), now], [i + 1, i, now + r.int(0, 2000), now])
  }
  return { places: n, belts: r.shuffle(belts) }
}
function through({ places, belts }) {
  const best = Array(places - 1).fill(0)
  for (const [a, b, room, now] of belts) { const i = Math.min(a, b); best[i] = Math.max(best[i], a < b ? room - now : now) }
  return best.reduce((x, y) => Math.min(x, y))
}
export default {
  level: 'medium',
  sections: ['graph-search'],
  call: {
    name: 'moreSuitcases',
    takes: {
      places: { type: 'int', label: 'Places', min: 2, max: 50000, most: 8 },
      belts: { type: 'int[][]', label: 'Belts: from, to, room, now', min: 0, max: 1000000000, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'int',
    valid({ places, belts }) {
      if (belts.some((x) => x.length !== 4)) return 'Each belt needs four numbers, such as [0, 1, 5, 3].'
      const balance = Array(places).fill(0)
      for (const [a, b, room, now] of belts) {
        if (a >= places || b >= places) return `There is no place ${Math.max(a, b)}. With ${places} places the last one is ${places - 1}.`
        if (a === b) return 'A belt has to lead to another place.'
        if (now > room) return `On the belt from ${a} to ${b} are ${now} suitcases, but it only has room for ${room}.`
        balance[a] -= now
        balance[b] += now
      }
      const off = upTo(places).find((x) => x > 0 && x < places - 1 && balance[x] !== 0)
      if (off !== undefined) return `At place ${off} there ${balance[off] > 0 ? 'arrive more than leave' : 'leave more than arrive'}.`
    },
  },
  examples: [
    { in: { places: 7, belts: [[0, 1, 4, 4], [0, 3, 3, 1], [1, 4, 5, 4], [3, 4, 9, 1], [0, 2, 6, 0], [4, 6, 5, 5], [2, 4, 5, 0], [1, 5, 7, 0], [5, 6, 8, 0]] }, out: 4, why: 'Send 4 more over 2 to 4. From 4 the belt is full, but 4 suitcases come to it from place 1. Take these off and send them from 1 over 5 to the planes.' },
    { in: { places: 3, belts: [[0, 1, 9, 6], [1, 2, 7, 6], [1, 2, 5, 0]] }, out: 3, why: 'From 0 to 1 there is room for 3 more. From 1 you can take the second belt, which is empty and has room for 5.' },
    { in: { places: 4, belts: [[0, 1, 2, 2], [1, 3, 8, 2], [2, 3, 6, 0]] }, out: 0, why: 'The only belt that leaves place 0 is full, and none comes back to it.' },
  ],
  hidden: [
    { name: 'No belts', in: { places: 2, belts: [] }, breaks: 'Code that takes at least one way for granted. Without belts nothing arrives, neither now nor later.' },
    { name: 'One very large belt', in: { places: 2, belts: [[0, 1, 1000000000, 0]] }, breaks: 'Beginning with a limit that is too small for "as many as you like". The whole 1,000,000,000 fit on the belt.' },
    { name: 'Two belts side by side', in: { places: 3, belts: [[0, 1, 9, 2], [0, 1, 4, 0], [1, 2, 20, 2]] }, breaks: 'Adding up what comes over different belts. One way uses one belt at each step, so 7 get through and not 11.', catches: ['Adds up the ways that meet'] },
    { name: 'The long way has more room', in: { places: 4, belts: [[0, 3, 3, 1], [0, 1, 8, 0], [1, 2, 9, 0], [2, 3, 7, 0]] }, breaks: 'Looking for the widest way of all. Over 1 and 2 there is room for 7, but the direct belt has fewer steps.', catches: ['Looks for the widest way, however long'] },
    { name: 'Two steps or three', in: { places: 5, belts: [[0, 1, 9, 1], [1, 4, 4, 1], [1, 2, 8, 0], [2, 4, 8, 0], [3, 2, 5, 0], [0, 3, 2, 0]] }, breaks: 'Looking for the widest way of all. From 1 a detour over 2 allows 8, but the way with two steps comes first, and it allows 3.', catches: ['Looks for the widest way, however long'] },
    { name: 'Three ways of two steps', in: { places: 5, belts: [[0, 1, 3, 0], [1, 4, 9, 0], [0, 2, 8, 0], [2, 4, 2, 0], [2, 1, 8, 0], [0, 3, 8, 2], [3, 4, 7, 2]] }, breaks: 'Keeping the first way that is found. Of the ways with two steps the one over 3 allows the most. And 0, 2, 1, 4 has three steps.', catches: ['Takes the first way it finds', 'Adds up the ways that meet', 'Looks for the widest way, however long'] },
    { name: 'Only by holding back', in: { places: 6, belts: [[0, 2, 3, 3], [2, 1, 3, 3], [1, 5, 3, 3], [0, 3, 4, 0], [3, 1, 6, 0], [2, 4, 5, 0], [4, 5, 9, 0]] }, breaks: 'Going along the belts only. All the 3 suitcases between 2 and 1 have to be held back here.', catches: ['Never goes against a belt'] },
    { name: 'Two on a wide belt', in: { places: 4, belts: [[0, 1, 2, 2], [1, 2, 9, 2], [2, 3, 2, 2], [0, 2, 7, 0], [1, 3, 6, 0]] }, breaks: 'Taking off as many as the belt has room for. Only 2 are on it, and no more than these can be held back.', catches: ['Takes off more than is on the belt', 'Never goes against a belt'] },
    { name: 'Stuck in a corner', in: { places: 5, belts: [[0, 1, 6, 2], [1, 4, 2, 2], [1, 2, 5, 0], [2, 3, 5, 0], [3, 1, 4, 0]] }, breaks: 'Counting the whole room of a belt. The one into the last place is full, so the walk goes round in a circle and ends.', catches: ['Counts the whole room, also where it is taken'] },
    { name: 'Largest size, one long row', size: 50000, make: (r, n) => row(r, n), want: through, breaks: 'Going through all belts for each step. The way has 49,999 steps, and about half of them lead against a belt.', catches: ['belt-after-belt', 'Never goes against a belt'] },
    { name: 'Largest size, side by side', size: 50000, make: (r, n) => ({ places: n, belts: r.shuffle(upTo(n - 2).flatMap((i) => [[0, i + 1, r.int(1, 1000000000), 0], [i + 1, n - 1, r.int(1, 1000000000), 0]])) }), want: ({ places, belts }) => { const narrow = Array(places).fill(Infinity); for (const [a, b, room] of belts) narrow[a || b] = Math.min(narrow[a || b], room); return narrow.reduce((x, y) => (y < Infinity && y > x ? y : x), 0) }, breaks: 'Keeping the first way. There are 49,998 of them, all with two steps, and only one allows the most.', catches: ['Takes the first way it finds', 'Adds up the ways that meet'] },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => airport(r, n, 2 * n, 500000000, 4), breaks: 'Whatever goes wrong only when full, empty and half full belts come together.', catches: ['Counts the whole room, also where it is taken'] },
  ],
  random(r, n) {
    if (n) return airport(r, n, 2 * n, 1000)
    return r.chance(0.3) ? crossed(r) : airport(r, r.int(2, 7), r.int(1, 10), 9)
  },
  worst: (n) => ({ places: n, belts: upTo(n - 1).reverse().flatMap((i) => [[i, i + 1, 5, 5], [i + 1, i, 9, 5]]) }),
  approaches: [{ code: { js: `
function moreSuitcases(places, belts) {
  const near = Array.from({ length: places }, () => []);
  for (const [a, b, room, now] of belts) {
    if (now < room) near[a].push([b, room - now]);
    if (now > 0) near[b].push([a, now]);
  }

  const ring = Array(places).fill(-1), most = Array(places).fill(0);
  ring[0] = 0;
  most[0] = Infinity;
  const queue = [0];                              //@ start
  for (const x of queue) {                        //@ take
    for (const [y, free] of near[x]) {
      if (ring[y] < 0) {
        ring[y] = ring[x] + 1;                    //@ reach
        queue.push(y);                            //@ reach
      }
      if (ring[y] === ring[x] + 1) most[y] = Math.max(most[y], Math.min(most[x], free));   //@ best
    }
  }
  return most[places - 1];                        //@ end
}
` } }],
}
