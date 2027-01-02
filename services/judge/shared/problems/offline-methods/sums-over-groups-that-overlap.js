// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['hashing', 'graph-search'],
  call: {
    name: 'waterUsed',
    takes: {
      water: { type: 'int[]', label: 'Water so far, plant by plant', min: 0, max: 1000000000, least: 1, upTo: 100000, most: 6 },
      programmes: { type: 'int[][]', label: 'Plants of each programme', min: 0, max: 99999, least: 1, upTo: 100000, most: 4 },
      steps: { type: 'int[][]', label: 'Steps: programme, amount', min: 0, max: 100000, least: 1, upTo: 50000, most: 9 },
    },
    gives: 'long[]',
    valid({ water, programmes, steps }) {
      let members = 0
      for (const list of programmes) {
        if (!list.length) return 'Programmes: each one needs at least one plant.'
        if (list.some((p) => p >= water.length)) return `Programmes: the last plant has the number ${water.length - 1}.`
        if (new Set(list).size < list.length) return `Programmes: in [${list.slice(0, 6).join(', ')}] a plant stands twice.`
        members += list.length
      }
      if (members > 100000) return 'Programmes: together they may name 100,000 plants at most.'
      for (const s of steps) {
        if (s.length !== 2) return 'Steps: each one needs two numbers, a programme and an amount.'
        if (s[0] >= programmes.length) return `Steps: there is no programme ${s[0]}. The last one is ${programmes.length - 1}.`
      }
    },
  },
  examples: [
    { in: { water: [4, 0, 7, 1, 3, 6], programmes: [[0, 1, 2, 3], [2, 3, 4, 5], [4, 1]], steps: [[0, 5], [1, 0], [2, 3], [0, 0], [1, 2], [2, 0], [0, 0]] }, out: [27, 35, 16, 39], why: 'Programme 0 gives 5 ml to plants 0 to 3, and two of them are in programme 1 as well: 12 + 6 + 3 + 6 = 27. Then plants 4 and 1 get 3, and programme 0 has 9 + 8 + 12 + 6 = 35. The 2 ml of programme 1 reach one plant of programme 2 and two of programme 0.' },
    { in: { water: [10, 20], programmes: [[1]], steps: [[0, 0]] }, out: [20], why: 'Only plant 1 is in the programme, and nothing has been watered yet.' },
  ],
  hidden: [
    { name: 'One plant', in: { water: [5], programmes: [[0]], steps: [[0, 0], [0, 3], [0, 0]] }, breaks: 'Dividing the plants into blocks of a length that becomes 0. There is a single plant here, in a single programme.' },
    { name: 'A question before the first drop', in: { water: [2, 9, 4], programmes: [[2, 0], [1]], steps: [[0, 0], [1, 6], [1, 0]] }, breaks: 'Beginning every sum at 0. Each plant has got something already before the first step.' },
    { name: 'The same plants twice', in: { water: [1, 2, 3], programmes: [[0, 1, 2], [2, 1, 0]], steps: [[0, 10], [1, 0], [1, 1], [0, 0]] }, breaks: 'Bringing only the programme itself up to date. The other one has exactly the same plants.', catches: ['Forgets that programmes share plants', 'Adds the amount once, not for each plant'] },
    { name: 'Two large ones that share a plant', in: { water: [1, 1, 1, 1, 1], programmes: [[0, 1, 2], [4, 3, 2]], steps: [[0, 7], [1, 0], [1, 2], [0, 0]] }, breaks: 'Reading only the own note of a large programme. Plant 2 has also got what the other large one gives.', catches: ['Large ones do not read each other’s notes'] },
    { name: 'A small one inside a large one', in: { water: [3, 3, 3, 3], programmes: [[1], [0, 1, 2, 3]], steps: [[0, 4], [1, 0], [0, 1], [1, 0]] }, breaks: 'Watering a small programme by hand and telling nobody. The total of the large one has to grow as well.', catches: ['Small ones do not tell the large ones'] },
    { name: 'A large one over a small one', in: { water: [0, 0, 0, 0], programmes: [[0, 1, 2, 3], [3]], steps: [[0, 6], [1, 0], [0, 6], [1, 0]] }, breaks: 'Looking only at the plants when a small programme is asked. The large one has left a note and has not touched a plant.', catches: ['Small ones do not read the notes'] },
    { name: 'Billions of millilitres', in: { water: [1000000000, 1000000000, 1000000000], programmes: [[0, 1, 2], [1]], steps: [[0, 0], [1, 100000], [0, 0], [1, 0]] }, breaks: 'Counting with 32 bits. Three plants with a billion each are already too much for that.', catches: ['Adds up in 32 bits'] },
    { name: 'Largest size, one for the whole garden', size: 100000, make: (r, n) => ({ water: Array(n).fill(1000000000), programmes: [r.shuffle(range(0, n))], steps: range(0, n >> 1).map((i) => [0, i % 4 === 3 ? 0 : 100000]) }), want: ({ water, steps }) => { let one = 1000000000; return steps.flatMap(([, amount]) => { one += amount; return amount ? [] : [one * water.length] }) }, breaks: 'Going through the plants in each step. The programme has 100,000 of them, and that makes 5 billion additions.', catches: ['plant-by-plant', 'a-total-for-each', 'Adds up in 32 bits'] },
    { name: 'Largest size, many with the same plants', size: 100000, make: (r, n) => { const k = Math.floor(Math.sqrt(n)); return { water: r.ints(k, 0, 1000000000), programmes: range(0, k).map(() => r.shuffle(range(0, k))), steps: range(0, n >> 1).map((i) => [r.int(0, k - 1), i % 10 === 9 ? 0 : r.int(1, 100000)]) } }, breaks: 'Bringing all totals up to date in each step. Every plant is in 316 programmes here, so one watering changes 100,000 numbers.', catches: ['a-total-for-each: js, python', 'Forgets that programmes share plants'], near: ['a-total-for-each: java, cpp'] },
    { name: 'Largest size, few large and many tiny', size: 100000, make: (r, n) => { const wide = Math.min(n >> 1, Math.floor(Math.sqrt(n)) + 2), k = Math.max(1, Math.floor(n / 2 / wide)), tiny = n - k * wide, half = r.int(1, 9); return { water: r.ints(wide, 0, 1000000000), programmes: [...range(0, k).map(() => r.shuffle(range(0, wide))), ...range(0, tiny).map(() => [r.int(0, wide - 1)])], steps: range(0, n >> 1).map((i) => [r.chance(0.1) ? r.int(0, k - 1) : r.int(k, k + tiny - 1), i % half ? r.int(1, 100000) : 0]) } }, breaks: 'A table that says for any two programmes how many plants they share. With 50,000 programmes it would have 2.5 billion fields.', catches: ['a-total-for-each: python', 'Small ones do not read the notes'], near: ['a-total-for-each: js, java, cpp'] },
    { name: 'Largest size, one plant each', size: 100000, make: (r, n) => ({ water: r.ints(n, 0, 1000000000), programmes: range(0, n).map(() => [r.int(0, n - 1)]), steps: range(0, n >> 1).map((i) => [r.int(0, n - 1), i % 2 ? 0 : r.int(1, 100000)]) }), breaks: 'Taking for granted that there is a large programme. All 100,000 of them have a single plant here, and some have the same one.', catches: ['Forgets that programmes share plants'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Keeping only one of the two ways. Some programmes have a few plants, others tens of thousands, and all of them overlap.', catches: ['Forgets that programmes share plants'], near: ['plant-by-plant: python, js', 'a-total-for-each: python, js, cpp'] },
  ],
  random(r, size) {
    const n = size ?? r.int(2, 6), top = size ? 1000000000 : 9, give = size ? 100000 : 9, count = size ? Math.max(1, size >> 1) : r.int(2, 8)
    const programmes = [], all = range(0, n)
    for (let left = size ?? r.int(3, 14); left > 0 && (size || programmes.length < 4);) {
      const k = Math.min(left, n, size ? r.pick([1, 9, 90, 900, 9000]) : r.int(1, n))
      const begin = r.int(0, n - 1), list = size ? range(0, k).map((i) => all[(begin + i) % n]) : r.shuffle(range(0, n)).slice(0, k)
      programmes.push(list)
      left -= k
    }
    return { water: r.ints(n, 0, top), programmes, steps: r.list(count, () => [r.int(0, programmes.length - 1), r.chance(0.5) ? 0 : r.int(1, give)]) }
  },
  worst(size) {
    const k = Math.max(1, Math.floor(Math.sqrt(size)))
    return { water: range(0, k), programmes: range(0, k).map(() => range(0, k)), steps: range(0, Math.max(1, size >> 1)).map((i) => [i % k, i % 2 ? 0 : 1 + (i % 9)]) }
  },
  approaches: [{ code: { js: `
function waterUsed(water, programmes, steps) {
  const held = [...water], answers = [], place = programmes.map(() => -1), large = [];  //@ begin
  const border = Math.sqrt(programmes.reduce((sum, plants) => sum + plants.length, 0));  //@ begin
  programmes.forEach((plants, g) => {                                 //@ begin
    if (plants.length > border) place[g] = large.push(plants) - 1;    //@ begin
  });
  const total = large.map((plants) => plants.reduce((sum, p) => sum + water[p], 0));  //@ begin
  const note = large.map(() => 0), width = large.length;              //@ begin
  const common = new Int32Array(programmes.length * width);           //@ count
  large.forEach((many, i) => {                                        //@ count
    const inside = new Uint8Array(water.length);                      //@ count
    for (const p of many) inside[p] = 1;                              //@ count
    programmes.forEach((plants, g) => {                               //@ count
      for (const p of plants) common[g * width + i] += inside[p];     //@ count
    });
  });
  for (const [g, amount] of steps) {
    const k = place[g], row = g * width;
    if (amount && k >= 0) note[k] += amount;                          //@ note
    else if (amount) {
      for (const p of programmes[g]) held[p] += amount;               //@ hand
      for (let i = 0; i < width; i++) total[i] += amount * common[row + i];  //@ tell
    } else {
      let all = 0;
      if (k >= 0) all = total[k];                                     //@ total
      else for (const p of programmes[g]) all += held[p];             //@ plants
      for (let i = 0; i < width; i++) all += note[i] * common[row + i];  //@ notes
      answers.push(all);                                              //@ notes
    }
  }
  return answers;                                                     //@ end
}
` } }],
}
