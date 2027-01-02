// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const nearOf = (n, cables) => { const near = upTo(n).map(() => []); for (const [a, b] of cables) { near[a].push(b); near[b].push(a) } return near }
function star(n) {
  const x = n >> 1
  return { offices: n, cables: upTo(n).filter((i) => i !== x).map((i) => (i % 3 ? [i, x] : [x, i])) }
}
function byChance(r, n, count) {
  const at = r.shuffle(upTo(n)), cables = []
  for (let i = 1; i < n; i++) cables.push([at[i], at[r.int(Math.max(0, i - 20), i - 1)]])
  for (let k = count - n + 1; k > 0; k--) { const i = r.int(1, n - 1); cables.push([at[r.int(Math.max(0, i - 20), i - 1)], at[i]]) }
  return { offices: n, cables: r.shuffle(cables) }
}
export default {
  level: 'hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'callsLost',
    takes: {
      offices: { type: 'int', label: 'Exchanges', min: 1, max: 100000, most: 8 },
      cables: { type: 'int[][]', label: 'Cables', min: 0, max: 99999, least: 0, upTo: 200000, most: 12 },
    },
    gives: 'long[]',
    valid({ offices, cables }) {
      if (cables.some((c) => c.length !== 2)) return 'Each cable needs two exchanges, such as [0, 3].'
      for (const [a, b] of cables) {
        if (a >= offices || b >= offices) return `There is no exchange ${Math.max(a, b)}. With ${offices} ${offices === 1 ? 'exchange' : 'exchanges'} the last one is ${offices - 1}.`
        if (a === b) return 'A cable has to join two different exchanges.'
      }
      const near = nearOf(offices, cables), seen = new Set([0])
      for (const x of seen) for (const y of near[x]) seen.add(y)
      if (seen.size < offices) return `At the beginning all exchanges have to be connected. From 0 nobody can call ${upTo(offices).find((x) => !seen.has(x))}.`
    },
  },
  examples: [
    { in: { offices: 8, cables: [[3, 0], [6, 3], [0, 6], [1, 3], [1, 7], [7, 4], [4, 1], [5, 3], [2, 5]] }, out: [0, 20, 0, 32, 0, 12, 0, 0], why: 'Without 3 there are the groups 0, 6 and 1, 4, 7 and 2, 5. From each of them 2 · 5, 3 · 4 and 2 · 5 calls fail, 32 in all.' },
    { in: { offices: 5, cables: [[2, 0], [2, 1], [3, 2], [4, 2]] }, out: [0, 0, 12, 0, 0], why: 'Without 2 each of the four others is alone. None of the 4 · 3 calls gets through.' },
    { in: { offices: 4, cables: [[0, 2], [2, 1], [1, 3], [3, 0]] }, out: [0, 0, 0, 0], why: 'All stand on a ring. Whichever is closed, calls go round the other way.' },
  ],
  hidden: [
    { name: 'A single exchange', in: { offices: 1, cables: [] }, breaks: 'Code that takes at least one cable for granted. There is nobody who could call.' },
    { name: 'Two exchanges', in: { offices: 2, cables: [[1, 0]] }, breaks: 'Counting calls with the closed exchange itself. Between the others there is no call at all.', catches: ['Counts calls with the closed one too'] },
    { name: 'The walk begins in the middle', in: { offices: 6, cables: [[3, 0], [0, 2], [2, 4], [1, 3], [5, 1]] }, breaks: 'Leaving out exchange 0, because nobody lies above it. Here it stands in the middle of a row.', catches: ['Forgets the start of the walk'] },
    { name: 'A row from its end', in: { offices: 5, cables: [[0, 4], [4, 1], [1, 3], [3, 2]] }, breaks: 'Counting only the calls inside and between the branches. All that lies above the closed one is a group as well.', catches: ['Forgets the group above'] },
    { name: 'A ring of six', in: { offices: 6, cables: [[0, 5], [5, 2], [2, 1], [1, 4], [4, 3], [3, 0]] }, breaks: 'Taking every branch for cut off. On a ring each branch gets round to the others.', catches: ['Takes every branch for cut off'] },
    { name: 'Two rings that share an exchange', in: { offices: 6, cables: [[0, 1], [1, 4], [4, 0], [4, 2], [2, 5], [5, 3], [3, 4]] }, breaks: 'Looking for single cables that hold a branch. Here 4 has two cables into each ring, and still all calls between the rings need it.', catches: ['Counts only branches on a single cable'] },
    { name: 'Two cables side by side', in: { offices: 5, cables: [[1, 0], [0, 1], [1, 2], [3, 1], [1, 3], [3, 4]] }, breaks: 'Taking a second cable for a way round the exchange. It ends at the same one.', catches: ['Counts only branches on a single cable', 'Counts each pair only once'] },
    { name: 'Middle size, by chance', size: 1000, make: 'random', breaks: 'Detours between branches that go wrong only in larger networks.', catches: ['Takes every branch for cut off', 'Counts only branches on a single cable', 'Forgets the group above'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => ({ offices: n, cables: upTo(n - 1).map((i) => (i % 2 ? [i, i + 1] : [i + 1, i])) }), want: ({ offices }) => upTo(offices).map((i) => 2 * i * (offices - 1 - i)), breaks: 'A walk for every closed exchange, 10 billion steps. And a walk that calls itself, 100,000 calls deep.', catches: ['close-each-one', 'Forgets the group above'] },
    { name: 'Largest size, a star', size: 100000, make: (r, n) => star(n), want: ({ offices, cables }) => { const x = cables[0].find((a) => cables[1].includes(a)); return upTo(offices).map((i) => (i === x ? (offices - 1) * (offices - 2) : 0)) }, breaks: 'Counting in 32 bits: 9,999,700,002 calls fail here. And for each group of one looking at all the others again.', catches: ['close-each-one', 'Counts each pair only once'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => byChance(r, n, 2 * n), breaks: 'A walk for every closed exchange, each over 200,000 cables.', catches: ['close-each-one'] },
  ],
  random(r, n) {
    if (n) return byChance(r, n, Math.floor(n * 1.15))
    const offices = r.int(1, 7), cables = []
    for (let i = 1; i < offices; i++) { const j = r.int(Math.max(0, i - 3), i - 1); cables.push(r.chance(0.5) ? [i, j] : [j, i]) }
    if (offices > 1) for (let k = r.int(0, 3); k > 0; k--) { const a = r.int(0, offices - 1), b = r.int(0, offices - 2); cables.push([a, b < a ? b : b + 1]) }
    return { offices, cables: r.shuffle(cables) }
  },
  worst: (n) => ({ offices: n, cables: upTo(n - 1).map((i) => [i, i + 1]) }),
  approaches: [{ code: { js: `
function callsLost(offices, cables) {
  const near = Array.from({ length: offices }, () => []);
  for (const [a, b] of cables) {
    near[a].push(b);
    near[b].push(a);
  }
  const num = Array(offices).fill(-1), low = Array(offices).fill(0);
  const place = Array(offices).fill(0), size = Array(offices).fill(1);
  const cut = Array(offices).fill(0), lost = Array(offices).fill(0), stack = [0];
  let count = 1;
  num[0] = 0;                                     //@ begin
  while (stack.length > 0) {
    const x = stack[stack.length - 1];
    if (place[x] < near[x].length) {
      const y = near[x][place[x]++];
      if (num[y] < 0) {
        num[y] = low[y] = count++;                //@ down
        stack.push(y);                            //@ down
      } else {
        low[x] = Math.min(low[x], num[y]);        //@ up
      }
      continue;
    }
    stack.pop();
    const rest = offices - 1 - cut[x];            //@ rest
    lost[x] += rest * (offices - 1 - rest);       //@ rest
    if (stack.length === 0) break;
    const up = stack[stack.length - 1];
    size[up] += size[x];                          //@ back
    low[up] = Math.min(low[up], low[x]);          //@ back
    if (low[x] >= num[up]) {
      lost[up] += size[x] * (offices - 1 - size[x]);   //@ falls
      cut[up] += size[x];                         //@ falls
    }
  }
  return lost;                                    //@ end
}
` } }],
}
