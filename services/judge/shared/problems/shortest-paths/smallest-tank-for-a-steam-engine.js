// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const FIRST = [[0, 1, 4], [2, 1, 5], [2, 3, 4], [4, 2, 1], [1, 5, 2], [0, 6, 3], [3, 6, 9]]
function railway(r, m, cranes, most, asked = m) {
  const n = Math.min(40000, (m + 3) >> 1), tracks = [...range(1, n).map((v) => [v - 1, v, r.int(1, most)]), ...range(2, n).map((v) => [v, v - 2, r.int(1, most)])]
  while (tracks.length < m) { const a = r.int(0, n - 2); tracks.push([a, a + 1, r.int(1, most)]) }
  const water = r.shuffle(range(0, n)).slice(0, Math.max(2, Math.min(n, cranes)))
  return { n, tracks: r.shuffle(tracks), water, questions: ask(r, water, asked) }
}
const ask = (r, water, many) => r.list(Math.max(1, many), () => [r.pick(water), r.pick(water)])
const line = (n, length) => range(1, n).map((v) => [v - 1, v, length(v)])
function parted(r, m) {
  const n = Math.min(40000, Math.max(6, m >> 1)), part = Math.max(3, Math.min(1000, n >> 2)), tracks = []
  for (let v = 1; v < n; v++) if (v % part) tracks.push([v, v - 1, r.int(1, 1000)])
  while (tracks.length < m) { const v = r.int(1, n - 1); if (v % part) tracks.push([v - 1, v, r.int(1, 1000)]) }
  const water = range(0, n).filter((v) => v % part % 3 === 0), parts = Math.ceil(n / part)
  const near = () => { const from = part * r.int(0, parts - 1), here = water.filter((v) => v >= from && v < from + part); return [r.pick(here), r.pick(here)] }
  const inside = r.list(Math.min(200, m), near)
  return { n, tracks: r.shuffle(tracks), water, questions: range(0, m).map((i) => (i % 4 ? [r.pick(water), r.pick(water)] : inside[(i >> 2) % inside.length])) }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'offline-methods'],
  call: {
    name: 'smallestTanks',
    takes: {
      n: { type: 'int', label: 'Stations', min: 1, max: 40000, most: 7 },
      tracks: { type: 'int[][]', label: 'Tracks (two stations, length)', min: 0, max: 1000000, least: 0, upTo: 80000, most: 8 },
      water: { type: 'int[]', label: 'Stations with a crane', min: 0, max: 39999, least: 1, upTo: 40000, most: 6 },
      questions: { type: 'int[][]', label: 'Questions (from, to)', min: 0, max: 39999, least: 1, upTo: 80000, most: 5 },
    },
    gives: 'long[]',
    valid({ n, tracks, water, questions }) {
      for (const track of tracks) {
        if (track.length !== 3) return 'Each track needs two stations and a length, such as [0, 2, 15].'
        if (track[0] >= n || track[1] >= n) return `There is no station ${Math.max(track[0], track[1])}. With ${n} stations the last one is ${n - 1}.`
        if (track[0] === track[1]) return `A track leads from station ${track[0]} to itself.`
        if (track[2] < 1) return 'A track is 1 to 1,000,000 long.'
      }
      const has = new Set(water)
      if (has.size < water.length) return 'A station stands twice in the list of cranes.'
      for (const v of water) if (v >= n) return `There is no station ${v}. With ${n} stations the last one is ${n - 1}.`
      for (const q of questions) {
        if (q.length !== 2) return 'Each question needs two stations, such as [0, 3].'
        for (const v of q) if (!has.has(v)) return `Station ${v} has no crane, so no question can begin or end there.`
      }
    },
  },
  examples: [
    { in: { n: 7, tracks: FIRST, water: [0, 3, 4, 5], questions: [[0, 3], [5, 0], [3, 4]] }, out: [8, 6, 5], why: 'The shortest way from 0 to 3 is 12 long, over station 6 and without water. With 8 litres it works by 5 and 4: 0, 1, 5 takes 6, then 5, 1, 2, 4 takes 8, and 4, 2, 3 takes 5.' },
    { in: { n: 5, tracks: [[0, 1, 3], [1, 0, 5], [1, 2, 4], [3, 4, 2]], water: [2, 0, 4], questions: [[2, 0], [0, 4], [2, 2]] }, out: [7, -1, 0], why: 'From 2 to 0 the shorter one of the two tracks is taken, 4 + 3. No tracks lead to station 4. And from 2 to 2 the engine need not move.' },
    { in: { n: 3, tracks: [[0, 1, 6], [1, 2, 6], [0, 2, 9]], water: [0, 1, 2], questions: [[0, 2], [1, 0]] }, out: [6, 6], why: 'Over station 1 the engine can fill up in between. Each part is 6 long, and the direct track is 9 long.' },
  ],
  hidden: [
    { name: 'A single station', in: { n: 1, tracks: [], water: [0], questions: [[0, 0]] }, breaks: 'Going wrong without any track. The engine is there already and needs no water.' },
    { name: 'No water in between', in: { n: 4, tracks: [[0, 1, 2], [1, 2, 3], [2, 3, 4]], water: [3, 0], questions: [[0, 3], [3, 0]] }, breaks: 'Looking only at the longest track. Between the two cranes the engine has to carry water for the whole way.', catches: ['Counts the longest track only', 'Counts only one end of a track'] },
    { name: 'The water lies off the way', in: { n: 5, tracks: [[0, 1, 5], [1, 2, 5], [1, 3, 1], [4, 3, 2]], water: [0, 2, 4], questions: [[0, 2], [2, 4]] }, breaks: 'Filling up only at cranes on the way itself. From station 1 a side line of length 3 leads to a crane.', catches: ['Fills up only on the shortest way'] },
    { name: 'The long way round is better', in: { n: 6, tracks: [[0, 1, 7], [1, 2, 7], [0, 3, 6], [3, 4, 6], [4, 5, 6], [5, 2, 6]], water: [0, 2, 3, 4, 5], questions: [[0, 2], [2, 3]] }, breaks: 'Taking the shortest way. It is 14 long without water, and the way round has a crane after every 6.', catches: ['Takes the length of the shortest way', 'Fills up only on the shortest way'] },
    { name: 'Two railways and a lost part', in: { n: 7, tracks: [[0, 1, 2], [3, 2, 4], [5, 6, 1], [6, 5, 3]], water: [1, 0, 2, 3], questions: [[0, 2], [3, 2], [1, 0]] }, breaks: 'Forgetting that the map may have several parts. The stations 4, 5 and 6 cannot get any water at all.', catches: ['Says 0 if there is no way'] },
    { name: 'Short tracks far from water', in: { n: 6, tracks: [[0, 1, 4], [1, 2, 1], [2, 3, 4], [0, 4, 5], [4, 5, 2], [5, 3, 2]], water: [0, 3, 4], questions: [[0, 3], [4, 3]] }, breaks: 'Joining the shortest tracks first. The track from 1 to 2 is the shortest one, but it lies far from any crane.', catches: ['Joins the tracks by their length'] },
    { name: 'Several tracks side by side', in: { n: 3, tracks: [[1, 0, 9], [0, 1, 3], [1, 2, 8], [2, 1, 4], [1, 0, 5]], water: [0, 2], questions: [[2, 0]] }, breaks: 'Keeping only the last track between two stations. The shorter ones are in the middle of the list.' },
    { name: 'Everything is equal', in: { n: 6, tracks: [[0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 4, 2], [4, 5, 2], [5, 0, 2]], water: [0, 2, 4], questions: [[0, 4], [2, 4], [4, 4]] }, breaks: 'Losing the way among equal prices. On this ring every track has the same one.', catches: ['Counts the longest track only'] },
    { name: 'Middle size, by chance', size: 300, make: (r, m) => railway(r, m, m >> 3, 1000), breaks: 'Any rule that is a little wrong. With 150 stations, each of them fails somewhere.', catches: ['Fills up only on the shortest way', 'Counts only one end of a track', 'Joins the tracks by their length'] },
    { name: 'A long railway with three cranes', size: 8000, make: (r, n) => ({ n, tracks: [...line(n, () => 1000000), ...line(n, () => r.int(900000, 1000000))], water: [n >> 1, 0, n - 1], questions: [[0, n - 1], [n >> 1, 0], [n - 1, n >> 1], [0, 0]] }), breaks: 'Adding up in 32 bits. From one crane to the next there are 4,000 tracks, almost a million long each.', catches: ['Adds up in 32 bits', 'Counts the longest track only'] },
    { name: 'Largest size, by chance', size: 80000, make: (r, m) => railway(r, m, m >> 4, 1000000), breaks: 'Searching from each crane, or searching once for each question. There are 5,000 cranes and 80,000 questions.', catches: ['from-crane-to-crane', 'a-price-for-each-track', 'Counts only one end of a track', 'Joins the tracks by their length'] },
    { name: 'Largest size, only four cranes', size: 80000, make: (r, m) => railway(r, m, 4, 1000000), breaks: 'Searching the whole map for each of 80,000 questions. With so few cranes the tanks are very large, up to billions of litres.', catches: ['a-price-for-each-track', 'Adds up in 32 bits'] },
    { name: 'Largest size, water everywhere', size: 40000, make: (r, n) => ({ n, tracks: line(n, (v) => v), water: range(0, n), questions: range(0, 2 * n).map((i) => (i % 2 ? [n - 1 - (i >> 2), i >> 2] : [0, n - 1 - (i >> 1)])) }), want: ({ questions }) => questions.map(([a, b]) => (a === b ? 0 : Math.max(a, b))), breaks: 'Hanging the groups together without looking at their size. The tree becomes a chain of 40,000 stations, and each question climbs all of it.', catches: ['from-crane-to-crane', 'a-price-for-each-track'] },
    { name: 'Largest tank', size: 40000, make: (r, n) => ({ n, tracks: line(n, () => 1000000), water: [n - 1, 0], questions: [[0, n - 1], [n - 1, 0], [0, 0]] }), want: ({ n }) => [1000000 * (n - 1), 1000000 * (n - 1), 0], breaks: 'Too small a number for infinity, or a sum in 32 bits. The tank needs 39,999,000,000 litres.', catches: ['Adds up in 32 bits', 'Counts the longest track only'] },
    { name: 'Largest size, forty parts', size: 80000, make: (r, m) => parted(r, m), breaks: 'Searching once for each question, and forgetting -1. Most questions ask for a station in another part, and the search looks at all of its own part first.', catches: ['from-crane-to-crane', 'a-price-for-each-track', 'Says 0 if there is no way'] },
  ],
  random(r, n) {
    if (n) return railway(r, n, n >> 4, 1000000)
    const few = r.int(3, 6), two = range(0, few).flatMap((a) => range(0, few).flatMap((b) => (a === b ? [] : [[a, b]]))), water = r.shuffle(range(0, few)).slice(0, r.int(2, few))
    return { n: few, tracks: r.shuffle(two).slice(0, r.int(few - 1, 8)).map(([a, b]) => [a, b, r.int(1, 9)]), water, questions: ask(r, water, r.int(1, 4)) }
  },
  worst: (m) => { const n = Math.min(40000, (m >> 1) + 1), water = range(0, n).filter((v) => v % 8 === 0); return { n, tracks: [...line(n, (v) => 1 + (v * 7919) % 1000), ...line(n, (v) => 1 + (v * 104729) % 1000)], water, questions: range(0, m).map((i) => [water[(i * 31) % water.length], water[(i * 17 + 5) % water.length]]) } },
  approaches: [{ code: { js: `
// A small heap of pairs, the shortest length on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeShortest(heap) {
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

function smallestTanks(n, tracks, water, questions) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b, length] of tracks) {
    near[a].push([b, length]);
    near[b].push([a, length]);
  }
  const far = Array(n).fill(Infinity), heap = water.map((v) => [0, v]);   //@ nearest
  for (const v of water) far[v] = 0;                 //@ nearest
  while (heap.length) {
    const [length, a] = takeShortest(heap);
    if (length > far[a]) continue;
    for (const [b, more] of near[a]) {
      if (length + more >= far[b]) continue;
      far[b] = length + more;                        //@ nearest
      add(heap, [far[b], b]);
    }
  }

  const prices = [];
  for (const [a, b, length] of tracks) {
    if (far[a] < Infinity) prices.push([far[a] + length + far[b], a, b]);   //@ price
  }
  prices.sort((x, y) => x[0] - y[0]);                //@ price
  const parent = near.map((_, v) => v), size = Array(n).fill(1);
  const joined = Array(n).fill(Infinity);
  const root = (v) => {
    while (parent[v] !== v) v = parent[v];
    return v;
  };
  for (const [price, x, y] of prices) {
    let a = root(x), b = root(y);
    if (a === b) continue;                           //@ skip
    if (size[a] < size[b]) [a, b] = [b, a];          //@ join
    parent[b] = a;                                   //@ join
    joined[b] = price;                               //@ join
    size[a] += size[b];                              //@ join
  }

  const answers = [];
  for (let [a, b] of questions) {
    let tank = 0;
    while (a !== b) {
      if (joined[a] > joined[b]) [a, b] = [b, a];    //@ climb
      if (joined[a] === Infinity) {
        tank = -1;                                   //@ none
        break;
      }
      tank = joined[a];                              //@ climb
      a = parent[a];                                 //@ climb
    }
    answers.push(tank);                              //@ answer
  }
  return answers;                                    //@ end
}
` } }],
}
