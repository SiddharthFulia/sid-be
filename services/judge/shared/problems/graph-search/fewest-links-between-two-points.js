// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : String(xs[0]))
const nodesOf = (n) => Array.from({ length: n }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'fewestHandovers',
    takes: {
      n: { type: 'int', label: 'People', min: 1, max: 50000, most: 8 },
      friends: { type: 'int[][]', label: 'Pairs of friends', min: 0, max: 49999, least: 0, upTo: 50000, most: 12 },
      sender: { type: 'int', label: 'Sender', min: 0, max: 49999 },
      receiver: { type: 'int', label: 'Receiver', min: 0, max: 49999 },
    },
    gives: 'int',
    valid({ n, friends, sender, receiver }) {
      if (friends.some((f) => f.length !== 2)) return 'Each entry needs two people, such as [0, 3].'
      const far = [...friends.flat(), sender, receiver].find((x) => x >= n)
      if (far !== undefined) return `There is no person ${far}. With ${n} people the last one is ${n - 1}.`
      const same = friends.find(([a, b]) => a === b)
      if (same) return `[${same.join(', ')}]: a pair of friends needs two different people.`
    },
  },
  examples: [
    { in: { n: 8, friends: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [2, 6], [4, 5], [6, 5]], sender: 0, receiver: 5 }, out: 3, why: '0 hands it to 2, 2 to 6, and 6 to 5. The ways over 3 and 4 also arrive, but they are longer.' },
    { in: { n: 4, friends: [[1, 0], [2, 1], [3, 2]], sender: 0, receiver: 3 }, out: 3, why: 'There is only one way, over 1 and 2. Friendship goes in both directions, so the order in a pair means nothing.' },
    { in: { n: 5, friends: [[2, 0], [1, 2], [4, 3]], sender: 0, receiver: 4 }, out: -1, why: 'The note gets to 1 and 2 at most. Neither of them knows 3 or 4.' },
  ],
  cases: [
    { name: 'One person alone', in: { n: 1, friends: [], sender: 0, receiver: 0 } },
    { name: 'A note to yourself', in: { n: 3, friends: [[0, 1], [1, 2]], sender: 1, receiver: 1 } },
    { name: 'Direct friends', in: { n: 3, friends: [[0, 1], [1, 2], [2, 0]], sender: 2, receiver: 0 } },
    { name: 'Nobody has a friend', in: { n: 2, friends: [], sender: 0, receiver: 1 } },
    { name: 'A ring, the short way is backwards', in: { n: 7, friends: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]], sender: 0, receiver: 5 } },
    { name: 'A direct line named last', in: { n: 5, friends: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 4]], sender: 0, receiver: 4 } },
    { name: 'One person knows everybody', in: { n: 6, friends: [[3, 0], [3, 1], [3, 2], [3, 4], [3, 5]], sender: 1, receiver: 5 } },
    { name: 'Large circles of friends, no way', in: { n: 8, friends: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4]], sender: 2, receiver: 6 } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ?? r.int(2, 8), friends = r.list(size ?? r.int(1, 10), () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] })
    return { n, friends, sender: r.int(0, n - 1), receiver: r.int(0, n - 1) }
  },
  worst: (n) => ({ n, friends: nodesOf(n - 1).map((i) => [i, i + 1]), sender: 0, receiver: n - 1 }),
  approaches: [{ code: { js: `
function fewestHandovers(n, friends, sender, receiver) {
  if (sender === receiver) return 0;           //@ same
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of friends) {
    near[a].push(b);
    near[b].push(a);
  }

  const side = Array(n).fill(null);            //@ begin
  side[sender] = 0;                            //@ begin
  side[receiver] = 1;                          //@ begin
  const ring = [[sender], [receiver]];         //@ begin
  let rounds = 0;                              //@ begin
  while (ring[0].length > 0 && ring[1].length > 0) {
    const me = ring[1].length < ring[0].length ? 1 : 0;   //@ pick
    rounds++;                                  //@ pick
    const grown = [];                          //@ grow
    for (const person of ring[me]) {           //@ grow
      for (const other of near[person]) {      //@ grow
        if (side[other] === 1 - me) return rounds;   //@ meet
        if (side[other] === null) {            //@ grow
          side[other] = me;                    //@ join
          grown.push(other);                   //@ join
        }
      }
    }
    ring[me] = grown;                          //@ grow
  }

  return -1;                                   //@ none
}
` } }],
}
