// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const sound = (r, n, on, most) => ({ source: range(0, n).map((i) => (i ? on(i) : -1)), metres: range(0, n).map((i) => (i ? r.int(0, most) : 0)) })
export default {
  level: 'very hard',
  sections: ['heaps', 'dp-advanced'],
  call: {
    name: 'evenCables',
    takes: {
      source: { type: 'int[]', label: 'Signal comes from point', min: -1, max: 49998, least: 1, upTo: 50000, most: 8 },
      metres: { type: 'int[]', label: 'Cable to the point in metres', min: 0, max: 1000, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int',
    valid({ source, metres }) {
      if (metres.length !== source.length) return 'Both lists need the same length, one entry for each point.'
      if (source[0] !== -1 || metres[0] !== 0) return 'Point 0 is the desk. Its entries are -1 and 0.'
      const odd = source.findIndex((p, i) => i && (p < 0 || p >= i))
      return odd > 0 ? `Point ${odd} has to get its signal from a point with a smaller number, 0 to ${odd - 1}.` : undefined
    },
  },
  examples: [
    { in: { source: [-1, 0, 0, 1, 1, 1, 2, 2], metres: [0, 2, 4, 2, 2, 3, 2, 4] }, out: 5, why: 'Make every way 6 metres long. Two more metres in front of box 1 serve all three loudspeakers behind it. Then the cable to 5 loses one metre and the cable to 7 loses two: 2 + 1 + 2 = 5.' },
    { in: { source: [-1, 0, 0, 0, 1, 1, 1], metres: [0, 1, 3, 2, 5, 5, 5] }, out: 6, why: 'The cable in front of box 1 is cut down to 0 metres, so the three behind it have 5. The other two become 5 metres long as well: 1 + 2 + 3 = 6. With one metre less than nothing it would be cheaper, but there is no such cable.' },
    { in: { source: [-1, 0, 1], metres: [0, 4, 7] }, out: 0, why: 'Only point 2 is a loudspeaker. With a single one there is nothing to make even.' },
  ],
  hidden: [
    { name: 'Only the desk', in: { source: [-1], metres: [0] }, breaks: 'Code that expects at least one cable. Nothing has to be changed.' },
    { name: 'Two boxes with two each', in: { source: [-1, 0, 0, 1, 1, 2, 2], metres: [0, 2, 5, 1, 1, 1, 1] }, breaks: 'Changing the last cables only. The cable in front of a box counts for all behind it and costs once.', catches: ['Changes only the last cables'] },
    { name: 'Both boxes too uneven', in: { source: [-1, 0, 1, 1, 2, 2], metres: [0, 1, 6, 3, 4, 3] }, breaks: 'Choosing one length for each box before the rest is known. Box 2 costs 1 at a length of 3 and of 4, and one of them is worse further on.', catches: ['Makes each box even by itself'] },
    { name: 'One long cable', in: { source: [-1, 0, 0, 0], metres: [0, 3, 3, 9] }, breaks: 'Only making cables longer. Here it is cheaper to cut the long one down.', catches: ['Only makes cables longer'] },
    { name: 'No cable below nothing', in: { source: [-1, 0, 0, 0, 1, 1, 1], metres: [0, 1, 2, 1, 4, 3, 3] }, breaks: 'Letting a cable shrink below 0 metres. That would save a coin here.', catches: ['Lets a cable get shorter than nothing'] },
    { name: 'A box behind a box', in: { source: [-1, 0, 1, 1, 0, 1], metres: [0, 3, 1, 4, 1, 5] }, breaks: 'Forgetting that one longer cable in front is enough for a whole branch.', catches: ['Leaves the rising side as steep as it is', 'Moves the whole valley by the cable', 'Takes out one bend too few at the desk'] },
    { name: 'Three hundred by chance', size: 300, make: (r, n) => sound(r, n, (i) => r.int(Math.max(0, i - 20), i - 1), 6), breaks: 'Pouring two heaps together in the wrong way, so that a smaller bend lies on top.' },
    { name: 'Largest size, five thousand boxes', size: 50000, make: (r, n) => sound(r, n, (i) => (i <= Math.ceil(n / 10) ? 0 : 1 + (i % Math.ceil(n / 10))), 1000), breaks: 'Comparing every new distance with every old one. For 5,000 boxes that makes ten billion steps.', catches: ['a-table-with-every-distance'] },
    { name: 'Largest size, a long row', size: 50000, make: (r, n) => sound(r, n, (i) => (i % 2 || i < 2 ? i - 1 : i - 2), 1000), breaks: 'Copying all bends from box to box, or recursion from the desk on. 25,000 boxes lie behind each other.', catches: ['a-table-with-every-distance'] },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => sound(r, n, (i) => r.int(0, i - 1), 1000), breaks: 'A table with one place for each distance.', catches: ['a-table-with-every-distance'] },
  ],
  random(r, n = r.int(2, 8)) {
    const near = r.chance(0.5)
    return sound(r, n, (i) => r.int(near ? Math.max(0, i - 3) : 0, i - 1), r.pick([3, 6, 9]))
  },
  worst: (n) => sound({ int: (a, b) => (a + b) >> 1 }, n, (i) => (i - 1) >> 1, 20),
  approaches: [{ code: { js: `
function evenCables(source, metres) {
  const n = source.length, kids = Array(n).fill(0), heap = Array(n).fill(0);
  const key = [0], left = [0], right = [0], rank = [0];
  const single = (at) => {
    left.push(0);
    right.push(0);
    rank.push(1);
    return key.push(at) - 1;
  };
  const pour = (a, b) => {
    if (a === 0 || b === 0) return a + b;
    if (key[a] < key[b]) [a, b] = [b, a];
    right[a] = pour(right[a], b);
    if (rank[left[a]] < rank[right[a]]) [left[a], right[a]] = [right[a], left[a]];
    rank[a] = rank[right[a]] + 1;
    return a;
  };
  const without = (top) => pour(left[top], right[top]);
  for (let i = 1; i < n; i++) kids[source[i]]++;
  for (let i = n - 1; i > 0; i--) {
    let bends = heap[i], start = metres[i], end = metres[i];
    for (let k = 1; k < kids[i]; k++) bends = without(bends);  //@ cut
    if (kids[i] > 0) {
      end += key[bends];
      bends = without(bends);
      start += key[bends];                                     //@ move
      bends = without(bends);
    }
    bends = pour(bends, pour(single(start), single(end)));
    heap[source[i]] = pour(heap[source[i]], bends);            //@ add
  }
  let bends = heap[0], coins = 0;
  for (const w of metres) coins += w;
  for (let k = 0; k < kids[0]; k++) bends = without(bends);    //@ desk
  for (; bends > 0; bends = without(bends)) coins -= key[bends];
  return coins;                                                //@ end
}
` } }],
}
