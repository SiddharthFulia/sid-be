// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const play = (wagons, sides) => {
  const sidings = { A: [], B: [] }
  let need = 1
  wagons.forEach((x, i) => {
    sidings[sides[i]].push(x)
    for (let s; (s = sidings.A.at(-1) === need ? sidings.A : sidings.B.at(-1) === need ? sidings.B : null); need++) s.pop()
  })
  return need - 1
}
const yard = (r, n, arrive) => {
  const row = [], sidings = [[], []]
  let came = 0, left = 0
  while (left < n) {
    const full = sidings.filter((s) => s.length)
    if (came < n && (!full.length || r.chance(arrive))) sidings[r.int(0, 1)].push(came++)
    else row[r.pick(full).pop()] = ++left
  }
  return row
}
export default {
  level: 'very hard',
  sections: ['graph-search'],
  call: {
    name: 'chooseSidings',
    takes: { wagons: { type: 'int[]', label: 'Numbers in the order of arrival', min: 1, max: 200000, least: 1, upTo: 200000, most: 8 } },
    gives: 'string',
    valid({ wagons }) {
      const n = wagons.length, seen = new Set(wagons)
      if (seen.size !== n || wagons.some((x) => x > n)) return `With ${n === 1 ? 'one wagon' : `${n} wagons`} each number from 1 to ${n} has to come exactly once.`
    },
  },
  examples: [
    { in: { wagons: [6, 3, 5, 2, 1, 8, 4, 7] }, out: 'BABAAAAA', why: 'The 6 and the 5 stand in B, the others go to A. After the 1 has come, 1, 2 and 3 roll out. So the 8 finds siding A empty, the 4 stops in front of it, and then 4, 5 and 6 can leave, and at last 7 and 8.' },
    { in: { wagons: [2, 4, 3, 5, 1] }, out: '', why: 'Nobody can leave before the 1, and it comes last. Until then 2, 4 and 5 all wait. Each of the three would block a smaller one in the same siding, and there are only two sidings.' },
    { in: { wagons: [4, 3, 1, 2] }, out: 'AAAA', why: 'One siding is enough. The 1 leaves at once, then the 2, and 3 and 4 follow.' },
  ],
  same: (got, want, { wagons }) => (want === '' ? got === '' : typeof got === 'string' && got.length === wagons.length && !/[^AB]/.test(got) && play(wagons, got) === wagons.length),
  hidden: [
    { name: 'A single wagon', in: { wagons: [1] }, breaks: 'Waiting for more wagons. It rolls in and out again, and either letter is right.' },
    { name: 'In order already', in: { wagons: [1, 2, 3, 4, 5] }, breaks: 'Believing that all have to arrive before the first one leaves. Each of these can go at once, so nobody is in the way.', catches: ['Lets nobody leave before all have come'] },
    { name: 'Two that wait for the 1', in: { wagons: [3, 1, 4, 2] }, breaks: 'Comparing only wagons that arrive one right after the other. The 3 and the 4 have the 1 between them and still must not share a siding.', catches: ['Compares only wagons that follow each other'] },
    { name: 'A free choice that matters later', in: { wagons: [2, 5, 1, 4, 6, 3] }, breaks: 'Deciding for a siding as soon as one is free. The 4 may go into the empty one or in front of the 5, and only the 6 shows which was right.', catches: ['Takes the first siding that is free'] },
    { name: 'More than the smallest one', in: { wagons: [1, 3, 6, 2, 5, 7, 4] }, breaks: 'Asking only the smallest wagon that waits. The 7 quarrels with the 5 and with the 6, so both have to stand opposite.', catches: ['Takes the first siding that is free'] },
    { name: 'The last one leaves too late', in: { wagons: [3, 4, 2, 5, 1] }, breaks: 'Returning sides without playing them through. The 3, the 4 and the 5 all wait for the 1, and there is no third siding.', catches: ['Never plays its choice through'] },
    { name: 'No three in a quarrel, and still not', in: { wagons: [5, 2, 7, 4, 1, 6, 3] }, breaks: 'Searching for three wagons that are all in each other’s way. Here there are none, but five of them quarrel in a ring.', catches: ['Never plays its choice through'] },
    { name: 'Two blocks turned at once', in: { wagons: [1, 6, 3, 5, 2, 7, 4] }, breaks: 'Turning only the block on top. The 7 meets smaller wagons of two blocks, and both have to stand on the same side.', catches: ['Takes the first siding that is free', 'Takes the siding with the closest larger wagon'] },
    { name: 'Smaller and smaller', in: { wagons: [7, 6, 5, 4, 3, 2, 1] }, breaks: 'Using both sidings where one is enough is fine. But all seven wait until the end, and then they leave in one go.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Comparing all pairs, 20 billion of them. Or a wrong turn somewhere in the middle that shows only at the end.', catches: ['every-pair-in-two-camps', 'Takes the first siding that is free', 'Takes the siding with the closest larger wagon', 'Compares only wagons that follow each other'] },
    { name: 'Largest size, low and high in turn', size: 200000, make: 'worst', want: ({ wagons: w }) => w.map((x, i) => (i === w.length - 1 || x <= w.length >> 1 ? 'A' : 'B')).join(''), breaks: 'Storing every pair that is in each other’s way. Here that are about 5 billion, because all wait for the 1 at the very end.', catches: ['every-pair-in-two-camps', 'Compares only wagons that follow each other'] },
    { name: 'Largest size, in order', size: 200000, make: (r, n) => ({ wagons: range(1, n + 1) }), want: ({ wagons }) => 'A'.repeat(wagons.length), breaks: 'Keeping wagons that have left long ago. Each of the 200,000 leaves at once, and nobody ever waits.', catches: ['every-pair-in-two-camps', 'Lets nobody leave before all have come'] },
    { name: 'Largest size, one quarrel at the end', size: 200000, make: (r, n) => ({ wagons: [...range(6, n + 1).reverse(), ...[2, 4, 3, 5, 1].slice(0, Math.min(5, n))] }), want: () => '', breaks: 'Stopping too early with a yes. 199,995 wagons stand in perfect order, and the last five cannot be sorted.', catches: ['every-pair-in-two-camps', 'Never plays its choice through'] },
  ],
  random: (r, n = r.int(1, 8)) => ({ wagons: n > 8 ? yard(r, n, 0.55) : r.chance(0.5) ? yard(r, n, 0.6) : r.shuffle(range(1, n + 1)) }),
  worst: (n) => {
    const h = n >> 1, row = []
    for (let k = 0; k < n; k++) { if (h - k > 1) row.push(h - k); if (n - k > h) row.push(n - k) }
    return { wagons: [...row, 1] }
  },
  approaches: [{ code: { js: `
function chooseSidings(wagons) {
  const n = wagons.length;
  const below = Array(n + 1).fill(0);            //@ begin
  const partner = Array(n + 1).fill(0), turned = Array(n + 1).fill(0);   //@ begin
  const blocks = [];                             //@ begin
  let need = 1;                                  //@ begin

  // A side is [wagon at the open end, wagon at the closed end], 0 for none.
  function putBehind(front, back) {
    if (!back[0]) return;
    if (front[0]) below[front[1]] = back[0];
    else front[0] = back[0];
    front[1] = back[1];
  }

  for (const x of wagons) {
    const own = [x, x], other = [0, 0];          //@ top
    while (blocks.length) {
      const [near, far, newest] = blocks.at(-1);
      const nearSmall = near[0] > 0 && near[0] < x, farSmall = far[0] > 0 && far[0] < x;
      if (nearSmall && farSmall) return '';      //@ both
      if (!nearSmall && !farSmall) break;
      blocks.pop();                              //@ turn
      partner[newest] = x;                       //@ turn
      turned[newest] = nearSmall ? 1 : 0;        //@ turn
      putBehind(own, nearSmall ? far : near);    //@ turn
      putBehind(other, nearSmall ? near : far);  //@ turn
    }
    blocks.push([own, other, x]);                //@ push
    while (blocks.length) {
      const [near, far] = blocks.at(-1);
      if (near[0] !== need && far[0] !== need) break;
      const side = near[0] === need ? near : far;   //@ leave
      side[0] = side[0] === side[1] ? 0 : below[need];   //@ leave
      need++;                                    //@ leave
      if (!near[0] && !far[0]) {                 //@ leave
        blocks.pop();
      }
    }
  }

  const letter = Array(n + 1).fill(0);           //@ letters
  for (let i = n - 1; i >= 0; i--) {             //@ letters
    letter[wagons[i]] = letter[partner[wagons[i]]] ^ turned[wagons[i]];   //@ letters
  }
  return wagons.map((x) => 'AB'[letter[x]]).join('');   //@ done
}
` } }],
}
