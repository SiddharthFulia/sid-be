// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function counted({ shirts, orders }) {
  const ids = new Map(), id = (colour) => { if (!ids.has(colour)) ids.set(colour, ids.size); return ids.get(colour) }
  const now = Int32Array.from(shirts, id), changes = orders.map((o) => (o.length === 2 ? id(o[1]) : 0)), count = new Int32Array(ids.size), out = []
  orders.forEach((o, t) => {
    if (o.length === 2) { now[o[0]] = changes[t]; return }
    const [a, b, k] = o
    let fits = (b - a + 1) % k === 0
    if (fits && k > 1) {
      for (let i = a; i <= b; i++) count[now[i]]++
      for (let i = a; i <= b; i++) { if (count[now[i]] % k) fits = false; count[now[i]] = 0 }
    }
    out.push(fits)
  })
  return out
}
const inTeams = (r, n, k, colour) => r.shuffle(range(0, n).map((i) => colour(Math.floor(i / k))))
const LONG = 50000
export default {
  level: 'very hard',
  sections: ['range-queries', 'offline-methods'],
  call: {
    name: 'teamsFit',
    takes: {
      shirts: { type: 'int[]', label: 'Shirt colours', min: 1, max: 1000000000, least: 1, upTo: LONG, most: 8 },
      orders: { type: 'int[][]', label: 'Orders', min: 0, max: 1000000000, least: 1, upTo: LONG, most: 5 },
    },
    gives: 'bool[]',
    valid: ({ shirts, orders }) => {
      const n = shirts.length
      for (const o of orders) {
        if (o.length !== 2 && o.length !== 3) return 'An order has two numbers, place and colour, or three, the two ends and the size of a team.'
        if (o[0] >= n || (o.length === 3 && o[1] >= n)) return `The places go from 0 to ${n - 1}.`
        if (o.length === 2 && o[1] < 1) return 'The colours begin with 1.'
        if (o.length === 3 && o[0] > o[1]) return 'A range begins at its smaller end.'
        if (o.length === 3 && (o[2] < 1 || o[2] > LONG)) return 'A team has 1 to 50,000 children.'
      }
    },
  },
  examples: [
    { in: { shirts: [4, 9, 4, 4, 9, 9, 2, 9], orders: [[0, 5, 2], [0, 5, 3], [6, 9], [4, 7, 2]] }, out: [false, true, true], why: 'In the first six places 4 and 9 occur three times each. That does not make teams of 2, but it makes two teams of 3. Then the 2 becomes a 9, and the last four children all wear a 9.' },
    { in: { shirts: [1, 7, 7, 1], orders: [[0, 3, 2], [0, 2, 1], [1, 2, 4]] }, out: [true, true, false], why: 'The two children in colour 1 stand apart, and that does no harm. Teams of 1 always work. And two children are too few for a team of 4.' },
  ],
  hidden: [
    { name: 'One child', in: { shirts: [6], orders: [[0, 0, 1]] }, breaks: 'A range of one place. One child is a full team of 1.', catches: ['Joins the random numbers with XOR'] },
    { name: 'Three and three', in: { shirts: [8, 3, 8, 3, 3, 8], orders: [[0, 5, 6], [0, 5, 2], [0, 5, 3]] }, breaks: 'Asking only whether the number of children fits. Six is a multiple of 6 and of 2, but each colour comes three times.', catches: ['Only asks whether the number of children fits'] },
    { name: 'Enough, but one too many', in: { shirts: [5, 2, 5, 2, 5], orders: [[0, 4, 2], [0, 3, 2]] }, breaks: 'Asking whether each colour comes at least k times. The third child in colour 5 is left over.', catches: ['Asks for at least one team of each colour'] },
    { name: 'Colours that add up', in: { shirts: [1, 5, 7, 4, 10, 8, 15, 9, 14, 10, 13], orders: [[0, 1, 2], [2, 4, 3], [5, 10, 3]] }, breaks: 'Adding up the colours. 1 + 5 is a multiple of 2, and 7 + 4 + 10 one of 3, but all colours are different.', catches: ['Adds up the colours', 'Chooses the colours by their bits'] },
    { name: 'Four different children', in: { shirts: [1, 2, 4, 7, 9, 10, 12, 15], orders: [[0, 3, 2], [4, 7, 2]] }, breaks: 'A fixed choice of colours instead of a random one. Each bit is set in 7 and in one other colour of 1, 2 and 4.', catches: ['Chooses the colours by their bits'] },
    { name: 'Three times the same', in: { shirts: [6, 6, 6, 1, 1, 1], orders: [[0, 5, 3], [0, 2, 3], [1, 4, 2]] }, breaks: 'Joining random numbers with XOR. That only tells odd from even, so it is no help for teams of 3.', catches: ['Joins the random numbers with XOR'] },
    { name: 'Changed and changed back', in: { shirts: [3, 3, 3, 3], orders: [[0, 3, 2], [1, 8], [0, 3, 2], [1, 3], [0, 3, 4]] }, breaks: 'Forgetting that a shirt was changed. One 8 between three children in colour 3 leaves nobody in a full set of teams.', catches: ['Forgets the changes'] },
    { name: 'A colour that comes late', in: { shirts: [999999999, 1], orders: [[1, 1000000000], [0, 1, 2], [0, 1000000000], [0, 1, 2]] }, breaks: 'Tossing coins only for the colours that are there at the start. 1,000,000,000 arrives with an order.', catches: ['Forgets the changes'] },
    { name: 'All colours different', in: { shirts: range(1, 13), orders: [...range(0, 11).map((i) => [i, i + 1, 2]), [3, 6, 2]] }, breaks: 'Trusting a single coin. Two different colours both show heads or both show tails in half of all cases.', catches: ['Tosses a single coin', 'Chooses the colours by their bits'] },
    { name: 'Largest size, by chance', size: LONG, make: 'random', want: counted, breaks: 'Counting the colours of the range for each question, and adding up all totals again after each change.', catches: ['count-the-colours', 'totals-anew'] },
    { name: 'Largest size, nobody changes', size: LONG, make: (r, n) => {
      const shirts = range(0, Math.ceil(n / 60)).flatMap((i) => inTeams(r, 60, 6, (team) => 1 + ((i * 7 + team) % 1000))).slice(0, n), last = Math.floor(n / 60)
      return { shirts, orders: r.list(n, () => { if (last < 1) return [0, n - 1, r.int(1, 6)]; const a = r.int(0, last - 1), b = r.int(a, last - 1), off = r.chance(0.2) ? 1 : 0; return [60 * a + off, 60 * b + 59, r.pick([1, 2, 3, 6, 4, 12])] }) }
    }, breaks: 'Walking through the range for each question. On average that is a third of the row, 50,000 times.', catches: ['count-the-colours'] },
    { name: 'Largest size, one wrong shirt', size: LONG, make: (r, n) => {
      const k = Math.min(100, n), full = n - (n % k), shirts = [...inTeams(r, full, k, (team) => 1000 + team), ...range(0, n % k).map(() => 7)], orders = []
      while (orders.length + 4 <= n) { const p = r.int(0, full - 1); orders.push([p, 999999999 - (orders.length % 1000)], [0, full - 1, k], [p, shirts[p]], [0, full - 1, k]) }
      return { shirts, orders }
    }, want: ({ orders }) => orders.filter((o) => o.length === 3).map((_, i) => i % 2 === 1), breaks: 'Working anything out anew after a change. 25,000 times a shirt is changed, and each time all children are asked for.', catches: ['count-the-colours', 'totals-anew', 'Only asks whether the number of children fits'] },
    { name: 'Largest size, always two alone', size: LONG, make: (r, n) => {
      const long = n - (n % 2), shirts = range(0, n).map((i) => 1 + (i % 2)), orders = []
      while (orders.length < n) { const a = 2 * r.int(0, Math.floor(long / 80)), b = long - 1 - 2 * r.int(0, Math.floor(long / 80)); orders.push([a, b, ((b - a + 1) / 2) % 2 ? 2 : 4 * ((b - a + 1) / 4)]) }
      return { shirts, orders }
    }, want: counted, breaks: 'Trusting one coin. Two colours come equally often here, and heads for both or for none hides what is left over.', catches: ['count-the-colours', 'Only asks whether the number of children fits'] },
    { name: 'Largest size, one colour', size: LONG, make: (r, n) => ({ shirts: Array(n).fill(1000000000), orders: r.list(n, (i) => { const a = r.int(0, n >> 3), long = r.int(1, n - a), k = i ? r.int(1, 9) : n; return i ? [a, a + long - 1, k] : [0, n - 1, k] }) }), want: ({ orders }) => orders.map(([a, b, k]) => (b - a + 1) % k === 0), breaks: 'Keeping the counts in fields that are too small. All 50,000 children wear the same colour.', catches: ['count-the-colours'] },
  ],
  random: (r, n = 0) => {
    if (!n) {
      const size = r.int(1, 8), kinds = r.pick([[1, 2], [3, 5, 6], [1, 2, 4, 7]])
      const question = () => { const a = r.int(0, size - 1), b = r.int(a, size - 1); return [a, b, r.pick([1, 2, 2, 2, 3, 3, 4])] }
      return { shirts: r.list(size, () => r.pick(kinds)), orders: r.list(r.int(1, 5), () => (r.chance(0.3) ? [r.int(0, size - 1), r.pick(kinds)] : question())) }
    }
    const k = Math.min(20, n), shirts = range(0, Math.ceil(n / k)).flatMap(() => { const colour = r.int(1, 1000000000); return Array(k).fill(colour) }).slice(0, n), groups = Math.floor(n / k)
    return { shirts, orders: r.list(n, () => {
      if (r.chance(0.5)) { const p = r.int(0, n - 1); return [p, r.chance(0.98) ? shirts[p] : r.int(1, 1000000000)] }
      const a = r.int(0, groups - 1), b = r.int(a, groups - 1)
      return [a * k, b * k + k - 1, r.pick([1, 2, 4, 5, 10, 20, 7])]
    }) }
  },
  approaches: [{ code: { js: `
const COINS = 40;

function teamsFit(shirts, orders) {
  const n = shirts.length, now = [...shirts];      //@ toss
  const coins = new Map(), answers = [];           //@ toss
  const tree = new Int32Array((n + 1) * COINS);    //@ toss
  const coinsOf = (colour) => {
    if (!coins.has(colour)) {
      coins.set(colour, Array.from({ length: COINS }, () => (Math.random() < 0.5 ? 1 : 0)));
    }
    return coins.get(colour);
  };
  const add = (place, colour, times) => {
    const sides = coinsOf(colour);
    for (let i = place + 1; i <= n; i += i & -i) {
      for (let c = 0; c < COINS; c++) tree[i * COINS + c] += times * sides[c];
    }
  };
  const addCounts = (marked, places, times) => {
    for (let i = places; i > 0; i -= i & -i) {
      for (let c = 0; c < COINS; c++) marked[c] += times * tree[i * COINS + c];
    }
  };
  for (let i = 0; i < n; i++) add(i, now[i], 1);   //@ build
  for (const order of orders) {
    if (order.length === 2) {
      const [place, colour] = order;               //@ change
      add(place, now[place], -1);                  //@ change
      add(place, colour, 1);                       //@ change
      now[place] = colour;                         //@ change
    } else {
      const [a, b, k] = order, marked = new Int32Array(COINS);     //@ ask
      addCounts(marked, b + 1, 1);                 //@ ask
      addCounts(marked, a, -1);                    //@ ask
      const fits = marked.every((m) => m % k === 0);       //@ check
      answers.push(fits);                          //@ check
    }
  }
  return answers;                                  //@ end
}
` } }],
}
