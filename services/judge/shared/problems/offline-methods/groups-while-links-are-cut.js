// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'medium',
  sections: ['graph-search'],
  call: {
    name: 'networksLeft',
    takes: {
      computers: { type: 'int', label: 'Computers', min: 2, max: 200000, most: 8 },
      cables: { type: 'int[][]', label: 'Cables', min: 0, max: 199999, least: 1, upTo: 200000, most: 9 },
      pulled: { type: 'int[]', label: 'Numbers of the pulled cables', min: 0, max: 199999, least: 1, upTo: 200000, most: 9 },
    },
    gives: 'int[]',
    valid({ computers, cables, pulled }) {
      if (cables.some((c) => c.length !== 2)) return 'Cables: each one has two ends, such as [0, 3].'
      const far = cables.flat().find((x) => x >= computers)
      if (far !== undefined) return `Cables: there is no computer ${far}. The last one is ${computers - 1}.`
      if (cables.some(([a, b]) => a === b)) return 'Cables: no cable leads back to the same computer.'
      if (pulled.some((c) => c >= cables.length)) return `Pulled: the last cable has the number ${cables.length - 1}.`
      if (new Set(pulled).size < pulled.length) return 'Pulled: each cable can be pulled out only once.'
    },
  },
  examples: [
    { in: { computers: 7, cables: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [4, 5], [3, 5]], pulled: [0, 3, 1, 5] }, out: [2, 3, 4, 4], why: 'Computer 6 never had a cable, so there are two networks at first. Without cable 0 the machines 0 and 1 still meet over 2. Cable 3 is the only way from 2 to 3, so there are three. Cable 1 cuts off computer 1. After cable 5 machines 4 and 5 still meet over 3.' },
    { in: { computers: 3, cables: [[0, 1], [1, 2]], pulled: [1, 0] }, out: [2, 3], why: 'There is no way round here, so each cable makes one network more.' },
  ],
  hidden: [
    { name: 'One cable', in: { computers: 2, cables: [[1, 0]], pulled: [0] }, breaks: 'Writing down the number before the cable is out. Afterwards both computers are alone, so there are two networks.' },
    { name: 'Two cables side by side', in: { computers: 2, cables: [[0, 1], [0, 1]], pulled: [1, 0] }, breaks: 'Counting one more network for each cable. The second one joins the same two computers, so the first pull changes nothing.', catches: ['Counts one more for each cable'] },
    { name: 'Cables that stay', in: { computers: 4, cables: [[0, 1], [1, 2], [2, 3]], pulled: [1] }, breaks: 'Beginning backwards with no cable at all. Two of the three are never pulled and have to be in from the start.', catches: ['Forgets the cables that stay'] },
    { name: 'Alone from the beginning', in: { computers: 5, cables: [[3, 1]], pulled: [0] }, breaks: 'Counting only computers that have a cable. Three of them never had one, and each is a network.', catches: ['Forgets computers without a cable'] },
    { name: 'A chain from the left', in: { computers: 4, cables: [[0, 1], [1, 2], [2, 3]], pulled: [0, 1, 2] }, breaks: 'Returning the answers in the order in which they are found backwards. They have to go up here: 2, 3, 4.', catches: ['Returns the answers from last to first'] },
    { name: 'A ring opens, then breaks', in: { computers: 5, cables: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], pulled: [2, 4, 0] }, breaks: 'Counting one more network for each cable. The first pull only opens the ring.', catches: ['Counts one more for each cable'] },
    { name: 'Largest size, one long chain', size: 200000, make: (r, n) => ({ computers: n, cables: range(0, n - 1).map((i) => [i, i + 1]), pulled: r.shuffle(range(0, n - 1)) }), want: ({ pulled }) => pulled.map((_, k) => k + 2), breaks: 'Searching the room again after each cable. And groups without short ways to the top turn into a chain of 200,000 themselves.', catches: ['search-the-room-again', 'Returns the answers from last to first'] },
    { name: 'Largest size, half of them stay', size: 200000, make: (r, n) => ({ computers: n, cables: range(0, n).map(() => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }), pulled: r.shuffle(range(0, n)).slice(0, n >> 1) }), breaks: 'Beginning backwards with no cable at all. 100,000 cables are never pulled here.', catches: ['search-the-room-again', 'Forgets the cables that stay'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the room again after each cable: 200,000 times up to 400,000 machines and cables.', catches: ['search-the-room-again', 'Counts one more for each cable'] },
  ],
  random(r, size) {
    const computers = size ?? r.int(2, 7), count = size ?? r.int(1, 9)
    const cables = r.list(count, () => { const a = r.int(0, computers - 1); return [a, (a + r.int(1, computers - 1)) % computers] })
    return { computers, cables, pulled: r.shuffle(range(0, count)).slice(0, size ? count : r.int(1, count)) }
  },
  worst(size) {
    const n = Math.max(2, size)
    return { computers: n, cables: range(0, size).map((i) => [i % n, (i + 1) % n]), pulled: range(0, size) }
  },
  approaches: [{ code: { js: `
function networksLeft(computers, cables, pulled) {
  const parent = Array.from({ length: computers }, (_, i) => i);  //@ begin
  let networks = computers;                           //@ begin
  const top = (x) => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  };
  const plug = (c) => {
    const a = top(cables[c][0]), b = top(cables[c][1]);  //@ back
    if (a === b) return;                              //@ same
    parent[a] = b;                                    //@ join
    networks--;                                       //@ join
  };
  const gone = new Set(pulled), answers = new Array(pulled.length).fill(0);
  for (let c = 0; c < cables.length; c++) if (!gone.has(c)) plug(c);  //@ stay
  for (let k = pulled.length - 1; k >= 0; k--) {
    answers[k] = networks;                            //@ note
    plug(pulled[k]);                                  //@ back
  }
  return answers;                                     //@ end
}
` } }],
}
