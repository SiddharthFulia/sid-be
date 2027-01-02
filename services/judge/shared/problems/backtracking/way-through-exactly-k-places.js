// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const pairs = (route) => route.slice(1).map((h, i) => [route[i], h])
const isTour = (route, huts, trails, nights) => {
  const there = new Set(trails.map(([a, b]) => a * huts + b))
  return Array.isArray(route) && route.length === nights && new Set(route).size === nights && route.every((h) => Number.isInteger(h) && h >= 0 && h < huts) && pairs(route).every(([a, b]) => there.has(a * huts + b))
}
const twoLarge = (last) => upTo(last - 1).flatMap((i) => [[0, i + 2], [i + 2, 0], [1, i + 2], [i + 2, 1]])
const oneDoor = () => {
  const sides = upTo(570), others = upTo(61).map((i) => 570 + i).filter((h) => h !== 600), doors = [...sides.slice(0, 285), 600, ...sides.slice(285)]
  return [
    [990, 950], ...doors.map((h) => [950, h]), ...sides.flatMap((h) => [[h, 958], [958, h]]),
    ...upTo(61).map((i) => [570 + i, 966]), ...upTo(250).map((i) => [966, 661 + i]), [994, 786], ...others.map((h) => [786, h]), [786, 975], [975, 983],
  ]
}
export default {
  level: 'very hard',
  sections: ['advanced-graphs', 'dp-advanced'],
  call: {
    name: 'findTour',
    takes: {
      huts: { type: 'int', label: 'Number of huts', min: 1, max: 1000, most: 8 },
      trails: { type: 'int[][]', label: 'Trails (from, to)', min: 0, max: 999, least: 0, upTo: 5000, most: 16 },
      nights: { type: 'int', label: 'Nights', min: 1, max: 7 },
    },
    gives: 'int[]',
    valid({ huts, trails }) {
      if (trails.some((t) => t.length !== 2)) return 'Each trail needs two huts, such as [0, 3].'
      const far = trails.flat().find((h) => h >= huts)
      if (far !== undefined) return `There is no hut ${far}. With ${huts} ${huts === 1 ? 'hut' : 'huts'} the last one is ${huts - 1}.`
      if (trails.some(([a, b]) => a === b)) return 'A trail has to lead to another hut.'
      if (new Set(trails.map(([a, b]) => a * huts + b)).size < trails.length) return 'From one hut to another there is at most one trail.'
    },
  },
  same: (got, want, { huts, trails, nights }) => (want.length ? isTour(got, huts, trails, nights) : Array.isArray(got) && got.length === 0),
  examples: [
    { in: { huts: 7, trails: [[0, 2], [2, 1], [1, 0], [2, 3], [3, 5], [5, 3], [4, 1], [6, 5]], nights: 5 }, out: [1, 0, 2, 3, 5], why: 'The tour 4, 1, 0, 2, 3 is right as well. But 0, 2, 1, 0, 2 is none: it sleeps twice in hut 0 and in hut 2.' },
    { in: { huts: 5, trails: [[0, 1], [1, 0], [0, 2], [2, 0], [0, 3], [3, 0], [0, 4], [4, 0]], nights: 4 }, out: [], why: 'From each small hut the only trail leads back to hut 0. So a tour has three huts at most, such as 1, 0, 2.' },
    { in: { huts: 3, trails: [[2, 0]], nights: 1 }, out: [0], why: 'For a single night no trail is needed. Hut 1 or hut 2 would be right too.' },
  ],
  hidden: [
    { name: 'One hut, one night', in: { huts: 1, trails: [], nights: 1 }, breaks: 'Expecting at least one trail. The tour is hut 0 alone.', catches: ['Counts trails instead of huts'] },
    { name: 'More nights than huts', in: { huts: 3, trails: [[0, 1], [1, 2], [2, 0]], nights: 4 }, breaks: 'Going round in a circle. Three huts are not enough for four nights, so the list is empty.', catches: ['Forgets which huts it has seen'] },
    { name: 'To and fro', in: { huts: 4, trails: [[0, 1], [1, 0], [2, 3], [3, 2]], nights: 3 }, breaks: 'Forbidding only the hut of the last night, or nothing at all. Here each way comes back after one day.', catches: ['Forgets which huts it has seen'] },
    { name: 'Against the numbers', in: { huts: 6, trails: [[5, 4], [4, 3], [3, 2], [2, 1], [1, 0]], nights: 6 }, breaks: 'Searching once and marking huts for good. Only hut 5 begins a tour of six, and a search from hut 0 has already been everywhere else.', catches: ['Marks huts as seen for good'] },
    { name: 'The wrong trail comes first', in: { huts: 6, trails: [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 1]], nights: 6 }, breaks: 'Taking the first trail and never trying the second one. From hut 0 the trail to 1 ends at once.', catches: ['Takes the first free trail'] },
    { name: 'A shorter way over the same hut', in: { huts: 7, trails: [[0, 1], [1, 2], [2, 0], [0, 3], [3, 1], [2, 4], [4, 6]], nights: 6 }, breaks: 'Keeping one way for each hut. Two ways arrive at the same hut on the same night, and only one of them can go on.', catches: ['Keeps one way for each hut'] },
    { name: 'Two huts that always look alike', in: { huts: 7, trails: [[2, 1], [5, 1], [1, 6], [6, 2], [3, 4], [4, 0]], nights: 4 }, breaks: 'Taking the colour from the number of the hut. Huts 1 and 5 have the same remainder by 4, so their tour stays hidden in every try.', catches: ['Gives the colours only once', 'Keeps one way for each hut'] },
    { name: 'Two come to hut 0', in: { huts: 5, trails: [[3, 0], [2, 0], [0, 4], [4, 3], [3, 1]], nights: 5 }, breaks: 'Noting only the first way that arrives. Hut 0 is reached from 3 and from 2, but whoever comes from 3 cannot go there again later.', catches: ['Keeps one way for each hut', 'Marks huts as seen for good'] },
    { name: 'Two large huts, no tour', make: () => ({ huts: 1000, trails: twoLarge(999), nights: 7 }), want: () => [], breaks: 'Walking every way. Nobody gets further than five huts, but there are 2 billion ways over five, and all of them have to be given up one by one.', catches: ['every-way', 'Forgets which huts it has seen'] },
    { name: 'One tour behind a wall of ways', make: () => ({ huts: 1000, trails: [...twoLarge(899), ...pairs([917, 903, 945, 931, 910, 938, 924])], nights: 7 }), want: () => [917, 903, 945, 931, 910, 938, 924], breaks: 'Too few colourings. There is one single tour, and a colouring finds it in one of 52 cases.', catches: ['every-way', 'Gives the colours only once', 'Stops after three colourings'] },
    { name: 'One right door among 571', make: () => ({ huts: 1000, trails: oneDoor(), nights: 7 }), want: () => [990, 950, 600, 966, 786, 975, 983], breaks: 'Walking by chance, or giving up after some steps. All doors of hut 950 but one lead into a dead end, and 60 other ways reach hut 966 on the same night.', catches: ['Takes the first free trail', 'Gives the colours only once'] },
    { name: 'Circles of six', make: () => ({ huts: 1000, trails: upTo(166).flatMap((g) => upTo(6).flatMap((a) => upTo(6).filter((b) => b !== a).map((b) => [g * 6 + a, g * 6 + b]))), nights: 7 }), want: () => [], breaks: 'Promising a tour that is none. In groups of six huts there is always a next trail, but never a seventh hut.', catches: ['Forgets which huts it has seen'] },
    {
      name: 'Six levels, 5,000 trails',
      make: (r) => {
        const there = new Set()
        while (there.size < 5000) { const a = r.int(0, 999), b = r.int(0, 165) * 6 + (a % 6) + 1; if (a % 6 < 5 && b < 1000) there.add(a * 1000 + b) }
        return { huts: 1000, trails: [...there].map((x) => [Math.floor(x / 1000), x % 1000]), nights: 7 }
      },
      want: () => [],
      breaks: 'Work for nothing in every round. Each trail leads one level up, and there are six levels, so a tour of seven is missing by one hut.',
    },
    { name: '5,000 trails by chance', size: 1000, make: 'random', breaks: 'Coming back to a hut without noticing. There are many tours here, and nearly every long way is one.' },
  ],
  random: (r, size) => {
    const huts = size || r.int(1, 7), there = new Set(), many = Math.min(huts * (huts - 1), size ? 5 * size : r.int(0, 2 * huts))
    while (there.size < many) { const a = r.int(0, huts - 1), b = r.int(0, huts - 1); if (a !== b) there.add(a * huts + b) }
    return { huts, trails: [...there].map((x) => [Math.floor(x / huts), x % huts]), nights: size ? 7 : r.int(r.chance(0.2) ? 1 : 3, 5) }
  },
  approaches: [{ code: { js: `
const TRIES = 1024;

function findTour(huts, trails, nights) {
  const into = Array.from({ length: huts }, () => []);    //@ begin
  for (const [start, goal] of trails) into[goal].push(start);   //@ into
  for (let t = 0; t < TRIES; t += 32) {
    const route = tryMany(into, nights);
    if (route.length) return route;
  }
  return [];                                              //@ none
}

// 32 tries at once, one for each bit
function tryMany(into, nights) {
  const huts = into.length;
  // bit t of paint[c][hut]: in try t this hut has colour c
  const paint = Array.from({ length: 8 }, () => new Int32Array(huts).fill(-1));
  for (let hut = 0; hut < huts; hut++) {
    for (let i = 0; i < 3; i++) {
      const toss = Math.random() * 2 ** 32 | 0;           //@ paint
      for (let c = 0; c < 8; c++) paint[c][hut] &= c >> i & 1 ? toss : ~toss;   //@ paint
    }
  }
  // bit t of reach[group][hut]: in try t a way with just these colours ends here
  const reach = Array.from({ length: 256 }, () => new Int32Array(huts));
  for (let c = 0; c < 8; c++) reach[1 << c] = paint[c];
  for (let group = 1; group < 256; group++) {
    const size = [0, 1, 2, 3, 4, 5, 6, 7].filter((c) => group >> c & 1).length;
    if (size > nights) continue;
    for (let hut = 0; hut < huts; hut++) {
      if (size === nights) {
        const t = 31 - Math.clz32(reach[group][hut]);     //@ found
        if (t >= 0) return walkBack(into, paint, reach, group, hut, t);   //@ found
        continue;
      }
      let coming = 0;
      for (const before of into[hut]) coming |= reach[group][before];   //@ grow
      if (coming === 0) continue;
      for (let c = 0; c < 8; c++) {
        if ((group >> c & 1) === 0) reach[group | 1 << c][hut] |= coming & paint[c][hut];   //@ spread
      }
    }
  }
  return [];
}

function walkBack(into, paint, reach, group, hut, t) {
  const route = [hut];
  while (true) {
    for (let c = 0; c < 8; c++) if (paint[c][hut] >> t & 1) group ^= 1 << c;   //@ trace
    if (group === 0) return route.reverse();              //@ end
    hut = into[hut].find((h) => reach[group][h] >> t & 1);   //@ trace
    route.push(hut);                                      //@ trace
  }
}
` } }],
}
