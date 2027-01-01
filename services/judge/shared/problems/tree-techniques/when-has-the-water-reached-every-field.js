// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function flow(above) {
  const below = above.map(() => []), spring = above.indexOf(-1), order = spring < 0 ? [] : [spring]
  above.forEach((p, i) => below[p]?.push(i))
  for (const v of order) for (const w of below[v]) order.push(w)
  return { below, spring, order }
}
const laidOut = (n, names, on, time) => { const above = Array(n).fill(-1), minutes = Array(n); for (let i = 0; i < n; i++) { if (i) above[names[i]] = names[on(i)]; minutes[names[i]] = time(i) } return { above, minutes } }
export default {
  level: 'easy',
  sections: ['graph-search', 'binary-trees'],
  call: {
    name: 'lastFieldWet',
    takes: {
      above: { type: 'int[]', label: 'Water comes from field', min: -1, max: 99999, least: 1, upTo: 100000, most: 8 },
      minutes: { type: 'int[]', label: 'Minutes until it runs over', min: 0, max: 1000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int',
    valid({ above, minutes }) {
      if (above.length !== minutes.length) return 'Both rows need the same length, one entry for each field.'
      if (above.filter((p) => p === -1).length !== 1) return 'Exactly one field is at the spring. Write -1 there.'
      if (above.some((p) => p >= above.length)) return `The fields have the numbers 0 to ${above.length - 1}.`
      if (flow(above).order.length < above.length) return 'Some fields pass the water round in a circle. All of it has to come from the spring.'
      return undefined
    },
  },
  examples: [
    { in: { above: [2, 5, -1, 0, 2, 0, 4, 5], minutes: [2, 1, 3, 8, 9, 4, 2, 5] }, out: 12, why: 'Field 2 runs over after 3 minutes, field 4 after another 9. So field 6 gets wet at minute 12. Fields 1 and 7 lie lower, but there the water comes at minute 3 + 2 + 4 = 9 already.' },
    { in: { above: [1, 2, 3, -1], minutes: [7, 0, 4, 1] }, out: 5, why: 'One after the other: 3, 2, 1, 0. Field 1 lets the water through at once. Field 0 gets it at minute 1 + 4 + 0 = 5, and its own 7 minutes do not count.' },
    { in: { above: [-1, 0, 0], minutes: [6, 20, 30] }, out: 6, why: 'Fields 1 and 2 both get wet when field 0 runs over.' },
  ],
  hidden: [
    { name: 'A single field', in: { above: [-1], minutes: [1000] }, breaks: 'Adding the minutes of a field that feeds nobody. It is wet at minute 0, and nothing comes after it.', catches: ['Waits until the last field is full'] },
    { name: 'The lowest field is not the last', in: { above: [-1, 0, 1, 0, 3, 4], minutes: [1, 50, 0, 1, 1, 0] }, breaks: 'Looking only at the field with the most fields above it. That is 5, wet at minute 3, but 2 waits for 51 minutes.', catches: ['Takes the field that lies lowest'] },
    { name: 'Numbers that run backwards', in: { above: [1, 2, 3, 4, -1], minutes: [9, 5, 4, 3, 2] }, breaks: 'One round from field 0 upwards. Each field stands in the list before the one that feeds it, and nothing is known there yet.', catches: ['Goes through the numbers only once'] },
    { name: 'Two long branches', in: { above: [-1, 0, 1, 0, 3, 4], minutes: [10, 40, 0, 10, 5, 0] }, breaks: 'Adding up the minutes of all fields that feed others, which gives 65. But both branches fill up at the same time, and it is 50.', catches: ['Adds up all fields that feed others', 'Takes the field that lies lowest'] },
    { name: 'A slow field beside the way', in: { above: [-1, 0, 0, 2], minutes: [5, 900, 6, 0] }, breaks: 'Adding the slowest field of each level. Field 1 takes 900 minutes, but nothing hangs on it.', catches: ['Adds the slowest field of every level', 'Waits until the last field is full'] },
    { name: 'Nobody holds the water back', in: { above: [3, 3, 0, -1], minutes: [0, 0, 0, 0] }, breaks: 'Taking 0 for a sign that a field was not seen yet. Here every field is wet at minute 0.' },
    { name: 'Largest size, many short ways', size: 100000, make: (r, n) => laidOut(n, r.shuffle(range(0, n)), (i) => (i - 1) >> 1, () => r.int(0, 1000)), breaks: 'Mistakes that only show on a wide hill. 50,000 fields feed nobody, and one of them is the last.', catches: ['Adds the slowest field of every level', 'Waits until the last field is full'] },
    { name: 'Largest size, one long row', size: 100000, make: (r, n) => laidOut(n, range(0, n).reverse(), (i) => i - 1, () => 1000), want: ({ above: { length: n } }) => (n - 1) * 1000, breaks: 'Climbing back to the spring from each field, 5 billion steps. And a recursion that goes 100,000 fields deep.', catches: ['climb-from-every-field', 'Goes through the numbers only once'] },
    { name: 'Largest size, a row with side fields', size: 100000, make: (r, n) => laidOut(n, r.shuffle(range(0, n)), (i) => Math.max(0, i - (i % 2 ? 2 : 1)), (i) => (i % 2 ? r.int(0, 9) : 1000)), breaks: 'Long ways again, now with a side field at every step. The list is mixed, so no order of the numbers helps.', catches: ['climb-from-every-field'] },
  ],
  random(r, n = r.int(1, 8)) {
    const near = r.chance(0.5), most = n <= 8 ? 9 : 1000
    return laidOut(n, r.shuffle(range(0, n)), (i) => r.int(near ? Math.max(0, i - 3) : 0, i - 1), () => r.int(0, most))
  },
  worst: (n) => laidOut(n, range(0, n).reverse(), (i) => i - 1, (i) => i % 10),
  approaches: [{ code: { js: `
function lastFieldWet(above, minutes) {
  const below = above.map(() => []);
  above.forEach((up, field) => { if (up >= 0) below[up].push(field); });
  const wet = above.map(() => 0);
  const fields = [above.indexOf(-1)];             //@ spring
  let last = 0;
  for (const field of fields) {
    last = Math.max(last, wet[field]);
    for (const other of below[field]) {
      wet[other] = wet[field] + minutes[field];   //@ pass
      fields.push(other);                         //@ pass
    }
  }
  return last;                                    //@ end
}
` } }],
}
