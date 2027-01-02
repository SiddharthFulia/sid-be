// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['range-queries'],
  call: {
    name: 'askTheBook',
    takes: {
      takings: { type: 'int[]', label: 'Takings of each day', min: 0, max: 1000000, least: 1, upTo: 100000, most: 7 },
      events: { type: 'int[][]', label: 'Events: kind and two numbers', min: 0, max: 1000000, least: 1, upTo: 100000, most: 7 },
    },
    gives: 'long[]',
    valid({ takings, events }) {
      const last = takings.length - 1
      if (events.some((e) => e.length !== 3)) return 'Events: each one has three numbers, such as [1, 0, 4].'
      if (events.some(([kind]) => kind > 1)) return 'Events: the first number is 0 for a correction or 1 for a question.'
      if (events.some(([kind, x, y]) => x > last || (kind === 1 && y > last))) return `Events: the last day in the book is ${last}.`
      if (events.some(([kind, x, y]) => kind === 1 && x > y)) return 'Events: a question cannot end before it begins.'
      if (events.filter(([kind]) => kind === 0).length > 50) return 'Events: at most 50 of them are corrections.'
    },
  },
  examples: [
    { in: { takings: [4, 7, 2, 9, 5, 3], events: [[1, 1, 4], [0, 2, 6], [1, 1, 4], [0, 2, 3], [0, 5, 8], [1, 0, 2]] }, out: [23, 27, 14], why: 'At first days 1 to 4 give 7 + 2 + 9 + 5 = 23. Then day 2 is corrected from 2 to 6, and the same question gives 27. Later day 2 goes down to 3. So days 0 to 2 give 4 + 7 + 3 = 14, and the new amount of day 5 does not matter.' },
    { in: { takings: [10, 20], events: [[0, 0, 0], [1, 0, 1]] }, out: [20], why: 'The entry of day 0 is corrected to nothing, so only the 20 of day 1 are left.' },
  ],
  hidden: [
    { name: 'One day, one question', in: { takings: [1000000], events: [[1, 0, 0]] }, breaks: 'Leaving out the last day. First and last are the same here, and the day counts.' },
    { name: 'The same day twice', in: { takings: [5, 5, 5], events: [[0, 1, 9], [0, 1, 7], [1, 0, 2]] }, breaks: 'Comparing both corrections with the first amount. The second one goes from 9 to 7, and not from 5 to 7.', catches: ['Compares with the first amount'] },
    { name: 'A new amount is no difference', in: { takings: [8, 3], events: [[0, 0, 6], [1, 0, 1], [1, 0, 0]] }, breaks: 'Adding the new amount to the totals. Day 0 has lost 2, so the sum goes down.', catches: ['Adds the new amount'] },
    { name: 'Corrections beside the question', in: { takings: [1, 2, 3, 4, 5], events: [[0, 0, 10], [0, 4, 50], [1, 1, 3], [1, 0, 0], [1, 4, 4]] }, breaks: 'Using every correction for every question. Days 0 and 4 lie outside of days 1 to 3.', catches: ['Uses corrections outside of the days'] },
    { name: 'Asked before the correction', in: { takings: [2, 2, 0], events: [[1, 0, 2], [0, 1, 1000000], [1, 0, 2]] }, breaks: 'Using a correction that comes later. The first question is asked while the book still says 2.', catches: ['Uses corrections that come later'] },
    { name: 'Largest size, nearly the whole book', size: 100000, make: (r, n) => { const c = Math.min(50, n >> 2), edge = n >> 4; return { takings: Array(n).fill(1000000), events: [...range(0, c).map((i) => [0, 0, i * 1000]), ...r.list(n - c, () => [1, r.int(0, edge), n - 1 - r.int(0, edge)])] } }, breaks: 'Adding up day after day. Each question covers more than 87,000 days. And day 0 is corrected 50 times.', catches: ['add-up-every-time', 'Compares with the first amount'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Adding up day after day. The corrections come at any time between the questions, so the order counts as well.', catches: ['add-up-every-time: python', 'Uses corrections that come later', 'Uses corrections outside of the days'], near: ['add-up-every-time: js, java, cpp'] },
  ],
  random(r, size) {
    const n = size ?? r.int(1, 6), m = size ?? r.int(1, 7), top = size ? 1000000 : 9
    const fixed = new Set(size ? r.list(50, () => r.int(0, m - 1)) : range(0, m).filter(() => r.int(0, 1)))
    return { takings: r.ints(n, 0, top), events: range(0, m).map((i) => { const a = r.int(0, n - 1), b = r.int(0, n - 1); return fixed.has(i) ? [0, a, r.int(0, top)] : [1, Math.min(a, b), Math.max(a, b)] }) }
  },
  worst: (n) => ({ takings: range(0, n).map((i) => 1 + (i % 1000000)), events: range(0, n).map((i) => (i < Math.min(50, n >> 1) ? [0, i, 7] : [1, 0, n - 1])) }),
  approaches: [{ code: { js: `
function askTheBook(takings, events) {
  const now = [...takings], before = [0], fixes = [], answers = [];  //@ begin
  for (const amount of takings) before.push(before[before.length - 1] + amount);  //@ begin
  for (const [kind, x, y] of events) {
    if (kind === 0) {
      fixes.push([x, y - now[x]]);                    //@ fix
      now[x] = y;                                     //@ fix
    } else {
      let total = before[y + 1] - before[x];          //@ ask
      for (const [day, change] of fixes) {
        if (day >= x && day <= y) total += change;    //@ look
      }
      answers.push(total);                            //@ note
    }
  }
  return answers;                                     //@ end
}
` } }],
}
