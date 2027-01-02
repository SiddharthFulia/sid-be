// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sum = (list) => list.reduce((a, b) => a + b, 0)
const topOf = (top, x) => { while (top[x] !== x) { top[x] = top[top[x]]; x = top[x] } return x }
function keep(islands, lines, ids, before = []) {
  const top = range(0, islands), taken = []
  for (const i of before) top[topOf(top, lines[i][0])] = topOf(top, lines[i][1])
  for (const i of ids) { const a = topOf(top, lines[i][0]), b = topOf(top, lines[i][1]); if (a !== b) { top[a] = b; taken.push(i) } }
  return taken
}
const cheapFirst = (ids, price) => [...ids].sort((i, j) => price[i] - price[j] || i - j)
function oneLineOnly({ islands, lines, letters }) {
  const price = lines.map((l) => l[2]), it = letters[0][0], others = cheapFirst(range(0, lines.length).filter((i) => i !== it), price), cost = (ids) => sum(ids.map((i) => price[i]))
  const withIt = cost(keep(islands, lines, others, [it])), alone = keep(islands, lines, others), without = alone.length === islands - 1 ? cost(alone) : Infinity
  return letters.map(([, p]) => Math.min(withIt + p, without))
}
function bundles(r, n) {
  const islands = Math.max(2, Math.floor(n / 5)), gaps = islands - 1, isles = r.shuffle(range(0, islands)), count = Math.max(1, Math.floor(n / 10)), bundle = range(0, gaps).map(() => [])
  const lines = r.shuffle(range(0, n)).map((k) => { const g = k % gaps, far = g < gaps / 2; return [isles[far ? g + 1 : g], isles[far ? g : g + 1], r.int(1, 900000000), g] })
  lines.forEach(([, , p, g], i) => bundle[g].push([p, i]))
  bundle.forEach((b) => b.sort((x, y) => x[0] - y[0]))
  const letters = range(0, count).map((t) => { const b = bundle[r.int(0, gaps - 1)], first = b.shift(), p = 1000000000 - count + 1 + t; b.push([p, first[1]]); return [first[1], p] })
  return { islands, lines: lines.map((l) => l.slice(0, 3)), letters }
}
function cheapestBundles({ lines, letters }) {
  const key = ([a, b]) => Math.min(a, b) * 100000 + Math.max(a, b), price = lines.map((l) => l[2]), bundle = new Map(), least = (b) => b.reduce((m, i) => Math.min(m, price[i]), Infinity)
  lines.forEach((l, i) => { const k = key(l); if (bundle.has(k)) bundle.get(k).push(i); else bundle.set(k, [i]) })
  let total = 0
  for (const b of bundle.values()) total += least(b)
  return letters.map(([i, p]) => { const b = bundle.get(key(lines[i])); total -= least(b); price[i] = p; total += least(b); return total })
}
function anyMap(r, islands, count, top) {
  const isles = r.shuffle(range(0, islands)), lines = range(1, islands).map((i) => r.shuffle([isles[i], isles[r.int(0, i - 1)]]))
  while (lines.length < count) { const a = r.int(0, islands - 1); lines.push([a, (a + r.int(1, islands - 1)) % islands]) }
  return r.shuffle(lines).map(([a, b]) => [a, b, r.int(1, top)])
}
export default {
  level: 'very hard',
  sections: ['shortest-paths', 'advanced-graphs'],
  call: {
    name: 'cheapestAfterEach',
    takes: {
      islands: { type: 'int', label: 'Islands', min: 2, max: 20000, most: 7 },
      lines: { type: 'int[][]', label: 'Lines: island, island, price', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 10 },
      letters: { type: 'int[][]', label: 'Letters: line, new price', min: 0, max: 1000000000, least: 1, upTo: 10000, most: 6 },
    },
    gives: 'long[]',
    valid({ islands, lines, letters }) {
      if (lines.some((l) => l.length !== 3)) return 'Lines: each one needs two islands and a price, such as [0, 2, 5].'
      const far = lines.find(([a, b]) => a >= islands || b >= islands)
      if (far) return `Lines: there is no island ${Math.max(far[0], far[1])}. The last one is ${islands - 1}.`
      if (lines.some(([a, b]) => a === b)) return 'Lines: no line leads back to the same island.'
      if (letters.some((l) => l.length !== 2)) return 'Letters: each one needs the number of a line and a price.'
      if (letters.some(([i]) => i >= lines.length)) return `Letters: the last line has the number ${lines.length - 1}.`
      if (lines.some((l) => l[2] < 1) || letters.some((l) => l[1] < 1)) return 'Each price is at least 1.'
      if (keep(islands, lines, range(0, lines.length)).length < islands - 1) return 'Lines: even with all of them some islands cannot be reached.'
    },
  },
  examples: [
    { in: { islands: 6, lines: [[0, 1, 7], [0, 3, 3], [3, 4, 8], [1, 3, 1], [1, 2, 5], [4, 1, 4], [4, 5, 9], [2, 5, 6]], letters: [[5, 11], [7, 2], [7, 4], [6, 2]] }, out: [23, 19, 21, 15], why: 'At first the best network costs 1 + 3 + 4 + 5 + 6 = 19. Line 5 goes up from 4 to 11, so line 2 takes its place for 8, and it is 23. Line 7 falls from 6 to 2, later it rises to 4. Last, line 6 costs 2, and line 2 is not needed any more: 1 + 3 + 5 + 4 + 2 = 15.' },
    { in: { islands: 2, lines: [[0, 1, 6], [1, 0, 8]], letters: [[1, 5], [1, 7]] }, out: [5, 6], why: 'Two lines join the same two islands, and the cheaper one is enough. First line 1 falls to 5. Then it goes up to 7, and line 0 is the better one again.' },
  ],
  hidden: [
    { name: 'One line, one letter', in: { islands: 2, lines: [[1, 0, 3]], letters: [[0, 9]] }, breaks: 'Leaving the old price in the sum. The line is the only one, so it is booked at any price.' },
    { name: 'A booked line gets dearer', in: { islands: 3, lines: [[2, 1, 2], [0, 1, 1], [2, 0, 4]], letters: [[1, 9]] }, breaks: 'Looking for an exchange only when something gets cheaper. The line for 9 has to make room for the one that costs 4.', catches: ['Looks only for lines that got cheaper', 'Keeps the first network for good'] },
    { name: 'Two letters, two lines', in: { islands: 2, lines: [[0, 1, 5], [1, 0, 6]], letters: [[0, 9], [1, 8]] }, breaks: 'Applying each letter to the prices of the beginning. At the second letter the first line still costs 9, so the answer is 8.', catches: ['Forgets the letters before'] },
    { name: 'Needed, but only for now', in: { islands: 2, lines: [[0, 1, 7], [1, 0, 8]], letters: [[1, 2]] }, breaks: 'Calling the line for 7 certain because nothing else with a fixed price joins the islands. The letter offers the other one for 2.', catches: ['Calls a line certain without freeing the open ones'] },
    { name: 'The open line gets dear', in: { islands: 2, lines: [[0, 1, 4], [0, 1, 3]], letters: [[1, 9]] }, breaks: 'Throwing out the line for 4 because a free line beside it makes it useless. The other line is not free, it costs 9.', catches: ['Throws out what free open lines replace'] },
    { name: 'No line keeps its price', in: { islands: 4, lines: [[0, 1, 3], [1, 2, 3], [2, 3, 3], [3, 0, 3]], letters: [[3, 1], [0, 5], [2, 3], [1, 8]] }, breaks: 'Relying on at least one line with a fixed price. Each of the four is named, one of them even with the price it has already.' },
    { name: 'No line to spare', in: { islands: 4, lines: [[3, 1, 1000000000], [1, 0, 1000000000], [2, 0, 1000000000]], letters: [[1, 999999999], [0, 1]] }, breaks: 'A sum in 32 bits. Three lines for about a billion each are too much for it, and none of them can be left out.', catches: ['Adds up in 32 bits'] },
    { name: 'Two hundred letters', size: 2000, make: 'random', breaks: 'Any slip in the choice of certain and hopeless lines. 200 letters, 400 islands and 2,000 lines give it many chances.', catches: ['Calls a line certain without freeing the open ones', 'Throws out what free open lines replace'] },
    { name: 'Largest size, always the same line', size: 100000, make: (r, n) => { const islands = Math.max(2, Math.floor(n / 5)), it = r.int(0, n - 1); return { islands, lines: anyMap(r, islands, n, 1000000), letters: range(0, Math.max(1, Math.floor(n / 10))).map((j) => [it, j % 2 ? 1 + j : 1000000000 - j]) } }, want: oneLineOnly, breaks: 'Exchanging one line at a time. The same line is cheap and dear in turn, so it comes and goes 10,000 times.', catches: ['build-it-anew', 'mend-the-network'] },
    { name: 'Largest size, each one hits the network', size: 100000, make: bundles, want: cheapestBundles, breaks: 'Exchanging one line at a time. Each letter makes a booked line the dearest, so the islands are walked and all 100,000 lines searched.', catches: ['build-it-anew', 'mend-the-network'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Building the network anew after each of the 10,000 letters.', catches: ['build-it-anew', 'mend-the-network'] },
  ],
  random(r, size) {
    if (size) { const islands = Math.max(2, Math.floor(size / 5)); return { islands, lines: anyMap(r, islands, size, 1000000000), letters: r.list(Math.max(1, Math.floor(size / 10)), () => [r.int(0, size - 1), r.int(1, 1000000000)]) } }
    const islands = r.int(2, 6), count = r.int(islands - 1, 9), top = r.pick([4, 9, 20])
    return { islands, lines: anyMap(r, islands, count, top), letters: r.list(r.int(1, 6), () => [r.int(0, count - 1), r.int(1, top)]) }
  },
  worst(size) {
    const islands = Math.max(2, size >> 1)
    return { islands, lines: range(0, size).map((i) => [i % (islands - 1), (i % (islands - 1)) + 1, 1 + ((i * 7919) % 99991)]), letters: range(0, size).map((i) => [(i * 31) % size, 1 + ((i * 104729) % 99991)]) }
  },
  approaches: [{ code: { js: `
function cheapestAfterEach(islands, lines, letters) {
  const price = lines.map((line) => line[2]), answers = [];  //@ begin
  const find = (top, x) => {
    while (top[x] !== x) x = top[x] = top[top[x]];
    return x;
  };
  const melt = (count, ends) => {
    const top = Array.from({ length: count }, (_, x) => x);
    for (const [, a, b] of ends) top[find(top, a)] = find(top, b);
    return top;
  };
  const pick = (top, fixed) => {
    const taken = [], left = [];
    for (const line of fixed) {
      const a = find(top, line[1]), b = find(top, line[2]);
      (a === b ? left : taken).push(line);
      top[a] = b;
    }
    return [taken, left];
  };
  const split = (low, high, count, fixed, open, paid) => {
    const [sure, left] = pick(melt(count, open), fixed);  //@ certain
    for (const line of sure) paid += line[0];         //@ certain
    const top = melt(count, sure), name = new Array(count).fill(-1);  //@ certain
    let towns = 0;                                    //@ certain
    for (let x = 0; x < count; x++) {                 //@ certain
      const t = find(top, x);                         //@ certain
      if (name[t] < 0) name[t] = towns++;             //@ certain
      name[x] = name[t];                              //@ certain
    }
    const renamed = (list) => list.map(([x, a, b]) => [x, name[a], name[b]]);
    const [needed] = pick(melt(towns, []), renamed(left));  //@ hopeless
    const ends = renamed(open);                       //@ hopeless
    if (high - low === 1) {
      const [i, now] = letters[low], [, a, b] = ends[0];  //@ letter
      price[i] = now;                                 //@ letter
      if (a !== b) paid += needed.length ? Math.min(now, needed[0][0]) : now;  //@ take
      answers.push(paid);                             //@ note
      return;
    }
    const mid = (low + high) >> 1;                    //@ halve
    for (const [start, stop] of [[low, mid], [mid, high]]) {  //@ halve
      const named = new Set(letters.slice(start, stop).map((letter) => letter[0]));
      const later = ends.filter(([i]) => named.has(i));
      const all = [...needed];
      for (const [i, a, b] of ends) if (!named.has(i)) all.push([price[i], a, b]);
      all.sort((x, y) => x[0] - y[0]);
      split(start, stop, towns, all, later, paid);
    }
  };
  const named = new Set(letters.map((letter) => letter[0]));  //@ begin
  const fixed = [], open = [];                        //@ begin
  lines.forEach(([a, b, p], i) => {                   //@ begin
    if (named.has(i)) open.push([i, a, b]);           //@ begin
    else fixed.push([p, a, b]);                       //@ begin
  });
  fixed.sort((x, y) => x[0] - y[0]);                  //@ begin
  split(0, letters.length, islands, fixed, open, 0);
  return answers;                                     //@ end
}
` } }],
}
