// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function mixed(r, computers, cables) {
  const name = r.shuffle(upTo(computers)), seen = {}
  let loops = 0
  // Small networks are drawn: two cables between the same two at most, and one that leads to itself
  const few = cables.filter(([a, b]) => { const key = Math.min(a, b) * computers + Math.max(a, b); seen[key] = (seen[key] ?? 0) + 1; return a === b ? ++loops < 2 : seen[key] < 3 })
  return { computers, cables: r.shuffle(few).map(([a, b]) => (r.int(0, 1) ? [name[a], name[b]] : [name[b], name[a]])) }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'shapeOf',
    takes: {
      computers: { type: 'int', label: 'Computers', min: 1, max: 100000, most: 8 },
      cables: { type: 'int[][]', label: 'Cables', min: 0, max: 99999, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'string',
    valid({ computers, cables }) {
      if (cables.some((c) => c.length !== 2)) return 'Each cable needs two ends, such as [0, 3].'
      for (const [a, b] of cables) if (a >= computers || b >= computers) return `There is no computer ${Math.max(a, b)}. The last one is ${computers - 1}.`
    },
  },
  examples: [
    { in: { computers: 6, cables: [[3, 0], [5, 2], [1, 3], [2, 1], [0, 4], [4, 5]] }, out: 'ring', why: 'From 0 over 3, 1, 2, 5 and 4 you come back to 0. You have passed each computer and used each cable once.' },
    { in: { computers: 6, cables: [[4, 0], [5, 2], [1, 4], [3, 5], [0, 1]] }, out: 'none', why: '0, 1 and 4 are a ring, and 2, 5 and 3 are a line. Both alone would be fine, but they do not hang together.' },
    { in: { computers: 5, cables: [[2, 4], [3, 2], [2, 0], [1, 2]] }, out: 'star', why: 'Computer 2 is in the middle and has a cable to each of the other four.' },
    { in: { computers: 3, cables: [[0, 2], [1, 0]] }, out: 'line', why: 'The row is 2, 0, 1. It would be a star around 0 as well, but the line comes first.' },
  ],
  hidden: [
    { name: 'One computer alone', in: { computers: 1, cables: [] }, breaks: 'Looking for an end with one cable. A single computer has none, and it is a line all the same.', catches: ['Asks for the star before the line'] },
    { name: 'Two cables for two', in: { computers: 2, cables: [[0, 1], [1, 0]] }, breaks: 'Calling this a ring because each has two cables. A ring needs three computers.', catches: ['Takes two computers for a ring', 'Lays double cables together'] },
    { name: 'A cable that ends where it begins', in: { computers: 1, cables: [[0, 0]] }, breaks: 'Counting two ends at one computer and calling it a ring.', catches: ['Takes two computers for a ring'] },
    { name: 'Two rings', in: { computers: 7, cables: [[0, 3], [3, 5], [5, 0], [1, 2], [2, 6], [6, 4], [4, 1]] }, breaks: 'Counting only the cables at each computer. They all have two, and yet there are two rings.', catches: ['Counts only the cables at each computer'] },
    { name: 'A ring and somebody alone', in: { computers: 5, cables: [[4, 1], [1, 3], [3, 0], [0, 4]] }, breaks: 'Comparing only the number of cables. It is one less than the number of computers, as in a line, but 2 stands apart.', catches: ['Counts only the cables at each computer'] },
    { name: 'A ring with a tail', in: { computers: 5, cables: [[2, 0], [0, 4], [4, 2], [4, 3], [3, 1]] }, breaks: 'Being content that there are as many cables as computers. One of them has three, one only one.', catches: ['Takes a ring with a tail for a ring'] },
    { name: 'Three arms', in: { computers: 5, cables: [[1, 0], [1, 4], [3, 1], [2, 3]] }, breaks: 'Taking every middle with many cables for a star. Computer 2 hangs on 3 and not on the middle.', catches: ['Takes every network with a branch for a star'] },
    { name: 'A star with one longer arm', in: { computers: 6, cables: [[0, 4], [4, 1], [5, 4], [2, 4], [5, 3]] }, breaks: 'Being content with a middle that has many cables. It reaches four of the other five, and 3 hangs on 5.', catches: ['Takes every network with a branch for a star'] },
    { name: 'A star with one cable more', in: { computers: 5, cables: [[3, 1], [0, 3], [3, 4], [2, 3], [4, 0]] }, breaks: 'Looking only for somebody who is joined to all others. Here two of the others are joined too.', catches: ['Is content with a middle joined to all'] },
    { name: 'A line with a double cable', in: { computers: 4, cables: [[0, 2], [2, 1], [1, 2], [1, 3]] }, breaks: 'Laying the two cables between 1 and 2 together. The game does not start then.', catches: ['Lays double cables together'] },
    { name: 'Three that look like a line', in: { computers: 3, cables: [[1, 1], [0, 2]] }, breaks: 'Counting ends. One computer has two and the others have one, as in a line. But the two ends are those of one cable.', catches: ['Counts only the cables at each computer'] },
    { name: 'Largest size, one line', size: 100000, make: (r, n) => mixed(r, n, upTo(n - 1).map((i) => [i, i + 1])), want: () => 'line', breaks: 'Searching the whole list for the next cable. That makes billions of looks. And a walk that calls itself goes 100,000 calls deep.', catches: ['follow-the-cables'] },
    { name: 'Largest size, a star with one cable more', size: 99999, make: (r, n) => mixed(r, n, [...upTo(n - 1).map((i) => [0, i + 1]), [1, 2]]), want: () => 'none', breaks: 'Looking only for somebody who is joined to all others. Two of the others are joined as well.', catches: ['Is content with a middle joined to all'] },
    { name: 'Largest size, by chance', size: 100000, make: (r, n) => mixed(r, n, upTo(n - 1).map((i) => [r.int(0, i), i + 1])), want: () => 'none', breaks: 'Taking everything that hangs together and has no circle for a star. Here there are branches everywhere.', catches: ['Takes every network with a branch for a star'] },
    { name: 'Largest size, two rings', size: 100000, make: (r, n) => mixed(r, n, upTo(n).map((i) => (i < n - 3 ? [i, (i + 1) % (n - 3)] : [i, i < n - 1 ? i + 1 : n - 3]))), want: () => 'none', breaks: 'Counting only the cables at each computer. Three of 100,000 computers have a ring of their own.', catches: ['Counts only the cables at each computer', 'follow-the-cables'] },
  ],
  random(r, n) {
    const size = n ?? r.int(1, 7), cut = r.int(1, size), last = upTo(size - 1)
    const cables = [
      () => last.map((i) => [i, i + 1]),
      () => last.map((i) => [0, i + 1]),
      () => last.map((i) => [r.int(0, i), i + 1]),
      () => last.map((i) => [r.int(i >> 1, i), i + 1]),
      () => upTo(size).map((i) => [i, (i + 1) % size]),
      () => upTo(size).map((i) => (i < cut ? [i, (i + 1) % cut] : [i, i + 1 < size ? i + 1 : cut])),
    ][r.int(0, 5)]()
    // Small ones often get one cable too many, anywhere
    if (!n && r.chance(0.5)) cables.push(cables.length && r.chance(0.5) ? r.pick(cables) : [r.int(0, size - 1), r.int(0, size - 1)])
    return mixed(r, size, cables)
  },
  worst: (n) => ({ computers: n, cables: upTo(n - 1).map((i) => [n - 2 - i, n - 1 - i]) }),
  approaches: [{ code: { js: `
function shapeOf(computers, cables) {
  const ends = Array(computers).fill(0);
  const leader = Array.from({ length: computers }, (_, x) => x);
  const find = (x) => {
    while (leader[x] !== x) x = leader[x] = leader[leader[x]];
    return x;
  };

  let groups = computers;                          //@ begin
  for (const [a, b] of cables) {
    ends[a]++;                                     //@ plug
    ends[b]++;                                     //@ plug
    if (find(a) !== find(b)) {
      leader[find(a)] = find(b);                   //@ join
      groups--;                                    //@ join
    }
  }
  if (groups > 1) return 'none';                   //@ apart
  let most = 0;
  for (const e of ends) most = Math.max(most, e);
  if (cables.length === computers - 1 && most <= 2) return 'line';   //@ line
  if (cables.length === computers - 1 && most === computers - 1) return 'star';   //@ star
  if (cables.length === computers && most === 2 && computers >= 3) return 'ring';   //@ ring
  return 'none';                                   //@ none
}
` } }],
}
