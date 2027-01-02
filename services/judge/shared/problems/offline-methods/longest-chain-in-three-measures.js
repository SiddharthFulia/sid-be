// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (i) => 'ABCDEFGH'[i] ?? String(i)
export default {
  level: 'very hard',
  sections: ['dp-sequences', 'sorting'],
  call: {
    name: 'longestRow',
    takes: { shells: { type: 'int[][]', label: 'Shells: length, width, weight', min: 1, max: 1000000, least: 1, upTo: 60000, most: 7 } },
    gives: 'int',
    valid: ({ shells }) => (shells.some((s) => s.length !== 3) ? 'Shells: each one needs three numbers, its length, its width and its weight.' : undefined),
  },
  examples: [
    { in: { shells: [[8, 6, 4], [3, 1, 2], [6, 5, 6], [5, 6, 7], [9, 9, 7], [6, 8, 3], [8, 7, 6]] }, out: 3, why: 'For example 3, 1, 2, then 6, 5, 6, then 9, 9, 7. The two shells of length 6 cannot stand in one row, however different they are otherwise, and the same goes for the two of length 8. There is no row of four.' },
    { in: { shells: [[2, 3, 5], [4, 3, 8], [7, 9, 8]] }, out: 2, why: 'Only the first and the last one fit together. The one in the middle is just as wide as the first and just as heavy as the last.' },
  ],
  hidden: [
    { name: 'One shell', in: { shells: [[5, 5, 5]] }, breaks: 'Counting the steps between shells instead of the shells. A single shell is a row of 1.' },
    { name: 'Equally long', in: { shells: [[4, 1, 1], [4, 2, 2], [4, 3, 3]] }, breaks: 'Sorting by length alone and comparing only width and weight from then on. All three are equally long, so none may follow another.', catches: ['Lets equally long shells follow each other'] },
    { name: 'Equally wide', in: { shells: [[1, 2, 1], [2, 2, 2], [3, 5, 3]] }, breaks: 'Letting shells of the same width into the tree before the question. The first two are equally wide.', catches: ['Lets equally wide shells follow each other'] },
    { name: 'Equally heavy', in: { shells: [[1, 1, 7], [2, 2, 7], [3, 3, 7]] }, breaks: 'Asking the tree up to the own weight and not below it. All three weigh the same.', catches: ['Lets equally heavy shells follow each other'] },
    { name: 'Longer and wider, but lighter', in: { shells: [[1, 1, 9], [2, 2, 5], [3, 3, 1]] }, breaks: 'Solving it for length and width only. The weights fall, so no two fit together.', catches: ['Looks at two measures only'] },
    { name: 'A row of four', in: { shells: [[3, 3, 3], [1, 1, 1], [4, 4, 4], [2, 2, 2]] }, breaks: 'Finishing both halves first and joining them afterwards. The third shell then learns too late that it ends a row of 3, and the fourth never hears of it.', catches: ['Joins the halves after both are done'] },
    { name: 'Three that do not fit together', in: { shells: [[1, 3, 2], [2, 2, 3], [3, 1, 4], [4, 4, 5]] }, breaks: 'Counting how many shells are smaller. Three are smaller than the last one, but no two of them go into one row.', catches: ['Counts all smaller shells'] },
    { name: 'A wide one comes too early', in: { shells: [[1, 1, 1], [2, 9, 2], [3, 2, 3], [4, 3, 4]] }, breaks: 'Taking each shell that fits behind the last one. The very wide second one blocks the two after it.', catches: ['Always takes the next shell that fits'] },
    { name: 'The longest one is narrow', in: { shells: [[1, 3, 2], [2, 4, 1], [3, 2, 3]] }, breaks: 'Leaving the first shell in the tree after the second one has asked. The third is narrower than both, but would find it there.', catches: ['Does not empty the tree'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Comparing all pairs: 1.8 billion of them, and each has up to three measures to look at.', catches: ['compare-with-all-before', 'Joins the halves after both are done'] },
    { name: 'Largest size, one long row', size: 60000, make: (r, n) => ({ shells: r.shuffle(range(1, n + 1)).map((i) => [i, i, i + 940000]) }), want: ({ shells }) => shells.length, breaks: 'Comparing all pairs, or going through the row lengths one by one. All 60,000 shells fit into one row.', catches: ['compare-with-all-before', 'Joins the halves after both are done'] },
    { name: 'Largest size, no two fit', size: 60000, make: (r, n) => ({ shells: r.shuffle(range(1, n + 1)).map((w, i) => [i + 1, w, n + 1 - w]) }), want: () => 1, breaks: 'Comparing all pairs. The wider one is always the lighter one, so every row has a single shell.', catches: ['compare-with-all-before', 'Looks at two measures only'] },
    { name: 'Largest size, many equal measures', size: 60000, make: (r, n) => ({ shells: r.list(n, () => [r.int(1, 90), r.int(1, 90), r.int(1, 90)]) }), breaks: 'Every slip with equal measures. Each length, width and weight occurs about 670 times here.', catches: ['compare-with-all-before', 'Lets equally long shells follow each other', 'Lets equally wide shells follow each other', 'Lets equally heavy shells follow each other'] },
    { name: 'Largest size, a row with many neighbours', size: 60000, make: (r, n) => ({ shells: r.shuffle(range(1, n + 1)).map((i) => [i, i + r.int(0, 300), i + r.int(0, 300)]) }), breaks: 'Taking the next one that fits. The shells grow slowly, so the rows are long and each has hundreds of neighbours that fit almost.', catches: ['compare-with-all-before', 'Always takes the next shell that fits'] },
  ],
  random(r, size) {
    const top = size ? 1000000 : r.pick([3, 5, 9])
    return { shells: r.list(size ?? r.int(1, 7), () => [r.int(1, top), r.int(1, top), r.int(1, top)]) }
  },
  worst: (n) => ({ shells: range(1, n + 1).map((i) => [i, i, i]) }),
  approaches: [{ code: { js: `
function longestRow(shells) {
  const sorted = [...shells].sort((a, b) => a[0] - b[0] || b[1] - a[1]);  //@ sort
  const weights = [...new Set(shells.map((s) => s[2]))].sort((a, b) => a - b);  //@ sort
  const rank = new Map(weights.map((w, r) => [w, r + 1]));  //@ sort
  const n = sorted.length, size = weights.length + 1; //@ sort
  const width = sorted.map((s) => s[1]);              //@ sort
  const weight = sorted.map((s) => rank.get(s[2]));   //@ sort
  const best = new Array(n).fill(1), tree = new Array(size).fill(0);  //@ sort
  const halve = (low, high, byWidth) => {
    if (high - low === 1) return;
    const mid = (low + high) >> 1;                    //@ halve
    const left = byWidth.filter((i) => i < mid);      //@ halve
    const right = byWidth.filter((i) => i >= mid);    //@ halve
    halve(low, mid, left);                            //@ left
    let put = 0;
    for (const i of right) {
      while (put < left.length && width[left[put]] < width[i]) {
        const row = best[left[put]];                  //@ enter
        let w = weight[left[put++]];                  //@ enter
        for (; w < size && tree[w] < row; w += w & -w) tree[w] = row;  //@ enter
      }
      let most = 0;                                   //@ ask
      for (let w = weight[i] - 1; w > 0; w &= w - 1) {  //@ ask
        if (tree[w] > most) most = tree[w];
      }
      if (most >= best[i]) best[i] = most + 1;        //@ ask
    }
    for (let k = 0; k < put; k++) {                   //@ clear
      for (let w = weight[left[k]]; w < size && tree[w]; w += w & -w) tree[w] = 0;
    }
    halve(mid, high, right);                          //@ right
  };
  const order = sorted.map((_, i) => i).sort((a, b) => width[a] - width[b]);  //@ sort
  halve(0, n, order);                                 //@ sort
  let answer = 0;                                     //@ end
  for (const row of best) answer = Math.max(answer, row);  //@ end
  return answer;                                      //@ end
}
` } }],
}
