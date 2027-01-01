// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`)
const FIRST = [[0, 1], [2, 0], [1, 2], [3, 2], [2, 4], [5, 4], [6, 2]]
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'countTwins',
    takes: {
      towns: { type: 'int', label: 'Towns', min: 1, max: 100000, most: 8 },
      trains: { type: 'int[][]', label: 'Direct trains', min: 0, max: 99999, least: 0, upTo: 100000, most: 12 },
    },
    gives: 'long',
    valid({ towns, trains }) {
      if (trains.some((x) => x.length !== 2)) return 'Each train needs two towns, such as [0, 3].'
      if (trains.some(([a, b]) => a >= towns || b >= towns)) return `The towns go from 0 to ${towns - 1}.`
      if (trains.some(([a, b]) => a === b)) return 'A train needs two different towns.'
      if (new Set(trains.map(([a, b]) => key(a, b))).size < trains.length) return 'Each train is listed once, and [1, 0] is the same as [0, 1].'
    },
  },
  examples: [
    { in: { towns: 7, trains: FIRST }, out: 2, why: 'From 3 and from 6 the only train goes to 2. A train joins 0 and 1, and besides that each has only the one to 2. Town 4 has 2 as well, but 5 on top.' },
    { in: { towns: 4, trains: [] }, out: 6, why: 'No train runs at all, so all towns have the same ones: none. Of four towns you can form 6 pairs.' },
    { in: { towns: 5, trains: [[4, 1], [1, 3], [3, 0], [0, 4]] }, out: 2, why: '3 and 4 both have trains to 0 and 1, and 0 and 1 both have trains to 3 and 4. Town 2 has no train and no twin.' },
  ],
  hidden: [
    { name: 'One town', in: { towns: 1, trains: [] }, breaks: 'Code that begins with a first pair. There is none, so the answer is 0.' },
    { name: 'Two towns and one train', in: { towns: 2, trains: [[1, 0]] }, breaks: 'Comparing the lists as they are: 0 has 1, and 1 has 0. Without each other both have none, so they are twins.', catches: ['Misses the twins with a train between them'] },
    { name: 'Some have no train', in: { towns: 5, trains: [[1, 3]] }, breaks: 'Passing over towns without a train. 0, 2 and 4 make three pairs of twins, and 1 and 3 one more.', catches: ['Passes over towns without a train', 'Counts one pair less than a group has towns'] },
    { name: 'Four in a row', in: { towns: 4, trains: [[0, 1], [1, 2], [2, 3]] }, breaks: 'Comparing how many trains a town has. The two ends have one each, but not the same one. There are no twins at all.', catches: ['Compares only how many trains there are'] },
    { name: 'Equal sums', in: { towns: 6, trains: [[0, 1], [0, 4], [5, 2], [5, 3]] }, breaks: 'Adding the numbers of the towns themselves. 0 has 1 and 4, 5 has 2 and 3, and both make 5.', catches: ['Adds the numbers of the towns themselves'] },
    { name: 'A train between any two', in: { towns: 5, trains: upTo(5).flatMap((a) => upTo(a).map((b) => [a, b])) }, breaks: 'Looking only for equal lists. No two are equal here, and still all 10 pairs are twins.', catches: ['Misses the twins with a train between them', 'Counts one pair less than a group has towns'] },
    { name: 'One in the middle', in: { towns: 6, trains: [[3, 0], [3, 1], [2, 3], [3, 4], [5, 3]] }, breaks: 'Writing each town into its own list every time. The five around 3 have no trains among them, and such twins get lost then.', catches: ['Puts each town into its own list every time', 'Counts each pair from both sides'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Comparing each of 5 billion pairs of towns.', catches: ['each-pair'] },
    { name: 'Largest size, no train at all', size: 100000, make: (r, n) => ({ towns: n, trains: [] }), want: ({ towns }) => (towns * (towns - 1)) / 2, breaks: 'Counting in 32 bits. All 4,999,950,000 pairs are twins.', catches: ['each-pair', 'Counts in 32 bits', 'Passes over towns without a train'] },
    { name: 'Largest size, two in the middle', size: 100000, make: (r, n) => ({ towns: n, trains: r.shuffle(upTo(Math.max(0, (n >> 1) - 1)).flatMap((i) => [[0, i + 2], [i + 2, 1]])) }), want: ({ towns, trains }) => { const around = trains.length / 2, alone = towns - 2 - around; return 1 + (around * (around - 1)) / 2 + (alone * (alone - 1)) / 2 }, breaks: 'Comparing long lists again and again. Towns 0 and 1 have 49,999 trains each, and the towns at the other end have just these two.', catches: ['each-pair', 'Counts in 32 bits', 'Puts each town into its own list every time'] },
    { name: 'Largest size, groups of three', size: 100000, make: (r, n) => { const who = r.shuffle(upTo(n)); return { towns: n, trains: r.shuffle(upTo(n).flatMap((i) => upTo(i % 3).map((k) => [who[i], who[i - k - 1]]))) } }, want: ({ towns }) => towns - (towns % 3) + (towns % 3 === 2 ? 1 : 0), breaks: 'Looking only for equal lists. In each group all three are joined, and that makes 99,999 pairs of twins with a train between them.', catches: ['each-pair', 'Misses the twins with a train between them', 'Compares only how many trains there are'] },
  ],
  random: (r, n = 0) => {
    const towns = n || r.int(1, 7), most = (towns * (towns - 1)) / 2, want = n ? Math.min(towns, most) : r.int(0, Math.min(10, most)), seen = new Set(), trains = []
    while (trains.length < want) { const a = r.int(0, towns - 1), b = r.int(0, towns - 1); if (a !== b && !seen.has(key(a, b))) { seen.add(key(a, b)); trains.push([a, b]) } }
    return { towns, trains }
  },
  approaches: [{ code: { js: `
const LIMIT = 2 ** 52;

function equalPairs(totals) {
  const seen = new Map();
  let pairs = 0;
  for (const total of totals) {
    const same = seen.get(total) ?? 0;
    pairs += same;
    seen.set(total, same + 1);
  }
  return pairs;
}

function countTwins(towns, trains) {
  const number = Array.from({ length: towns }, () => Math.floor(Math.random() * LIMIT));   //@ roll
  const total = new Array(towns).fill(0);          //@ roll
  for (const [a, b] of trains) {
    total[a] = (total[a] + number[b]) % LIMIT;     //@ add
    total[b] = (total[b] + number[a]) % LIMIT;     //@ add
  }
  let twins = equalPairs(total);                   //@ apart
  for (let i = 0; i < towns; i++) {
    total[i] = (total[i] + number[i]) % LIMIT;     //@ own
  }
  twins += equalPairs(total);                      //@ joined
  return twins;                                    //@ end
}
` } }],
}
