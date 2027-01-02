// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const FIRST = [[2, 3, 3], [0, 1, 5], [4, 6, 6], [1, 2, 4], [3, 4, 4], [2, 0, 7], [4, 5, 2], [6, 3, 5]]
const connected = (n, passages) => parts(n, passages).tree.length === n - 1
function parts(n, passages) {
  const group = range(0, n), find = (v) => { while (group[v] !== v) v = group[v] = group[group[v]]; return v }, tree = [], extra = []
  for (const passage of passages) { const a = find(passage[0]), b = find(passage[1]); if (a === b) extra.push(passage); else { group[a] = b; tree.push(passage) } }
  return { tree, extra }
}
function cave(r, n, extra, q, { row = false, length, more = length }) {
  const name = r.shuffle(range(0, n)), passages = range(1, n).map((v) => [name[row ? v - 1 : r.int(0, v - 1)], name[v], length(v)])
  for (let i = 0; i < extra; i++) { const a = r.int(0, n - 1); passages.push([a, (a + r.int(1, n - 1)) % n, more(i)]) }
  return { n, passages: r.shuffle(passages), questions: r.list(q, () => [r.int(0, n - 1), r.int(0, n - 1)]) }
}
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'graph-search'],
  call: {
    name: 'caveLengths',
    takes: {
      n: { type: 'int', label: 'Halls', min: 1, max: 30000, most: 8 },
      passages: { type: 'int[][]', label: 'Passages (two halls, length)', min: 0, max: 1000000000, least: 0, upTo: 30009, most: 10 },
      questions: { type: 'int[][]', label: 'Questions (from, to)', min: 0, max: 29999, least: 1, upTo: 30000, most: 5 },
    },
    gives: 'long[]',
    valid({ n, passages, questions }) {
      for (const passage of passages) {
        if (passage.length !== 3) return 'Each passage needs two halls and a length, such as [0, 2, 15].'
        if (passage[0] >= n || passage[1] >= n) return `There is no hall ${Math.max(passage[0], passage[1])}. With ${n} halls the last one is ${n - 1}.`
        if (passage[0] === passage[1]) return `A passage leads from hall ${passage[0]} to itself.`
        if (passage[2] < 1) return 'Each passage is at least 1 long.'
      }
      for (const question of questions) {
        if (question.length !== 2) return 'Each question needs two halls, such as [0, 3].'
        if (question[0] >= n || question[1] >= n) return `There is no hall ${Math.max(question[0], question[1])}. With ${n} halls the last one is ${n - 1}.`
      }
      if (passages.length > n + 9) return `With ${n} halls there can be at most ${n + 9} passages.`
      if (!connected(n, passages)) return 'Some halls cannot be reached from the others. All have to be connected.'
    },
  },
  examples: [
    { in: { n: 7, passages: FIRST, questions: [[0, 6], [5, 6], [1, 6]] }, out: [15, 8, 12], why: 'From 0 to 6 it is best to go 0-2-3-6, with 7 + 3 + 5. From 5 to 6 the way over 4 takes 2 + 6. From 1 to 6 it is 1-2-3-6 with 4 + 3 + 5.' },
    { in: { n: 2, passages: [[0, 1, 9], [1, 0, 4]], questions: [[1, 0], [1, 1]] }, out: [4, 0], why: 'The shorter of the two passages counts. Who stays in hall 1 walks nothing.' },
    { in: { n: 4, passages: [[3, 1, 2], [0, 1, 8], [1, 2, 6]], questions: [[0, 3], [2, 3]] }, out: [10, 8], why: 'Without a way round there is only one way each, and both lead through hall 1.' },
  ],
  hidden: [
    { name: 'One hall', in: { n: 1, passages: [], questions: [[0, 0]] }, breaks: 'Going wrong in a cave without passages. The answer is 0.' },
    { name: 'No way round', in: { n: 6, passages: [[2, 0, 3], [2, 1, 4], [2, 3, 5], [3, 4, 6], [3, 5, 7]], questions: [[4, 5], [0, 1], [1, 5], [4, 3]] }, breaks: 'Walking up to hall 0 and down again. 4 and 5 meet in hall 3, so it is 6 + 7 = 13.', catches: ['Always walks over hall 0'] },
    { name: 'The ends are far away', in: { n: 6, passages: [[0, 1, 2], [1, 2, 2], [2, 0, 2], [2, 3, 50], [3, 4, 1], [3, 5, 1]], questions: [[4, 5], [3, 5], [0, 4]] }, breaks: 'Asking only for ways over an extra passage. From 4 to 5 that would be a detour of 100.', catches: ['Looks only at ways over the ends of extra passages', 'Always walks over hall 0'] },
    { name: 'Two short cuts on one way', in: { n: 7, passages: [[0, 1, 10], [1, 2, 10], [2, 3, 10], [3, 4, 10], [4, 5, 10], [5, 6, 10], [0, 2, 1], [3, 6, 1]], questions: [[0, 6], [6, 1], [5, 0]] }, breaks: 'Allowing one extra passage at most. From 0 to 6 both are needed: 1 + 10 + 1.', catches: ['Takes at most one extra passage', 'Never uses an extra passage'] },
    { name: 'Three short cuts in a row', in: { n: 7, passages: [[0, 1, 9], [1, 2, 9], [2, 3, 9], [3, 4, 9], [4, 5, 9], [5, 6, 9], [0, 2, 2], [2, 4, 2], [4, 6, 2]], questions: [[0, 6], [1, 5], [6, 2]] }, breaks: 'Combining two extra passages and stopping there. 0-2-4-6 needs three and takes 6.', catches: ['Takes at most one extra passage', 'Never uses an extra passage'] },
    { name: 'Few passages, long way', in: { n: 5, passages: [[0, 4, 30], [0, 1, 2], [1, 2, 2], [2, 3, 2], [3, 4, 2], [1, 3, 20]], questions: [[0, 4], [4, 1], [3, 0]] }, breaks: 'Counting passages in place of lengths. 0-4 is one passage with 30, and the four others take 8.', catches: ['Searches as if all passages were equally long', 'Never uses an extra passage'] },
    { name: 'A long passage first', in: { n: 6, passages: [[3, 0, 40], [0, 1, 1], [1, 2, 1], [3, 2, 1], [3, 4, 1], [4, 5, 7], [5, 0, 30]], questions: [[0, 3], [5, 0], [1, 5], [1, 2]] }, breaks: 'Closing a hall when it is seen for the first time. Hall 3 is next to 0 with 40, but 3 away.', catches: ['Searches as if all passages were equally long', 'Looks only at ways over the ends of extra passages'] },
    { name: 'Three passages side by side', in: { n: 3, passages: [[0, 1, 8], [1, 0, 5], [0, 1, 6], [1, 2, 3]], questions: [[0, 2], [0, 1]] }, breaks: 'Keeping the first passage between two halls. The second one is the shortest.', catches: ['Never uses an extra passage'] },
    { name: 'Three hundred halls', size: 300, make: (r, n) => cave(r, n, 10, 200, { row: true, length: () => r.int(1, 50), more: () => r.int(1, 400) }), breaks: 'Being right only in a small cave. Ten short cuts cross a long row in all ways.' },
    { name: 'Largest size, by chance', size: 30000, make: 'random', breaks: 'A search through the cave for each question, nearly a billion halls in all.', catches: ['every-question'] },
    { name: 'Largest size, one long row', size: 30000, make: 'worst', breaks: 'Walking from hall to hall up to the place where two ways meet. It can be thousands of halls away.', catches: ['every-question'] },
    { name: 'Largest size, longest ways', size: 30000, make: (r, n) => ({ n, passages: [...range(1, n).map((v) => [v - 1, v, 1000000000]).reverse(), ...range(0, 10).map((i) => [i, i + 1, 1000000000])], questions: range(0, n).map((i) => (i % 2 ? [0, n - 1 - (i >> 1)] : [n - 1, i >> 1])) }), want: ({ questions }) => questions.map(([a, b]) => Math.abs(a - b) * 1000000000), breaks: 'Adding up in 32 bits. From one end to the other it is 29,999,000,000,000.', catches: ['every-question'] },
  ],
  random(r, n) {
    if (n) return cave(r, n, 10, n, { length: (v) => (v === 1 ? 1 : v === 2 ? 1000000000 : r.int(1, 1000000000)) })
    const size = r.int(2, 6), alike = ([a, b], [x, y]) => a + b === x + y && a * b === x * y, made = cave(r, size, r.int(0, 3), r.int(1, 4), { row: r.chance(0.6), length: () => r.int(1, 9) })
    const passages = made.passages.filter((x, i, all) => all.slice(0, i).filter((y) => alike(x, y)).length < 2)
    return { ...made, passages }
  },
  worst: (n) => ({ n, passages: [...range(1, n).map((v) => [v - 1, v, 1 + (v % 1000)]).reverse(), ...(n > 40 ? range(1, 11).map((i) => [Math.floor((i * n) / 24), n - 1 - i, 1000000 + i]) : [])], questions: range(0, n).map((i) => (i % 2 ? [0, n - 1 - ((i * 7) % Math.ceil(n / 9))] : [n - 1, (i * 5) % Math.ceil(n / 9)])) }),
  approaches: [{ code: { js: `
// A small heap of pairs, the shortest length on top
function add(heap, item) {
  let i = heap.push(item) - 1;
  for (let up; i > 0 && heap[(up = (i - 1) >> 1)][0] > item[0]; i = up) heap[i] = heap[up];
  heap[i] = item;
}
function takeLeast(heap) {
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
function search(near, start) {
  const best = near.map(() => Infinity), heap = [[0, start]];
  best[start] = 0;
  while (heap.length) {
    const [length, v] = takeLeast(heap);
    if (length > best[v]) continue;
    for (const [w, more] of near[v]) {
      if (length + more < best[w]) add(heap, [(best[w] = length + more), w]);
    }
  }
  return best;
}

function caveLengths(n, passages, questions) {
  const group = Array.from({ length: n }, (_, v) => v);
  const find = (v) => {
    while (group[v] !== v) v = group[v] = group[group[v]];
    return v;
  };
  const near = group.map(() => []), tree = group.map(() => []), ends = [];
  for (const [a, b, length] of passages) {
    near[a].push([b, length]);
    near[b].push([a, length]);
    if (find(a) === find(b)) {
      ends.push(a);                                  //@ split
    } else {
      group[find(a)] = find(b);
      tree[a].push([b, length]);                     //@ split
      tree[b].push([a, length]);                     //@ split
    }
  }

  const depth = Array(n).fill(-1), far = Array(n).fill(0), order = [0];
  const up = [Array(n).fill(0)];
  depth[0] = 0;
  for (const v of order) {                           //@ hang
    for (const [w, length] of tree[v]) {
      if (depth[w] >= 0) continue;
      depth[w] = depth[v] + 1;                       //@ hang
      far[w] = far[v] + length;                      //@ hang
      up[0][w] = v;                                  //@ hang
      order.push(w);
    }
  }
  // Jumps of 2, 4, 8 … steps
  for (let k = 1; 1 << k < n; k++) up.push(up[k - 1].map((v) => up[k - 1][v]));

  function meeting(a, b) {
    if (depth[a] < depth[b]) [a, b] = [b, a];
    for (let k = up.length - 1; k >= 0; k--) {
      if (depth[a] - depth[b] >= 1 << k) a = up[k][a];
    }
    if (a === b) return a;
    for (let k = up.length - 1; k >= 0; k--) {
      if (up[k][a] !== up[k][b]) [a, b] = [up[k][a], up[k][b]];
    }
    return up[0][a];
  }

  const tables = ends.map((v) => search(near, v));   //@ tables
  return questions.map(([a, b]) => {
    let best = far[a] + far[b] - 2 * far[meeting(a, b)];       //@ tree
    for (const table of tables) best = Math.min(best, table[a] + table[b]);      //@ over
    return best;                                     //@ end
  });
}
` } }],
}
