// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const MOD = 1000000007
function notes(r, n, pick) {
  const names = r.shuffle(range(1, n + 1)), doors = Array.from({ length: n }, () => [])
  for (let k = 0, made = 1; made < n; k++) for (let c = Math.max(pick(k), made === k + 1 ? 1 : 0); c > 0 && made < n; c--) doors[k].push(made++)
  const enter = [], leave = [], open = [[0, 0]]
  while (open.length) {
    const top = open.at(-1), [k, done] = top
    if (!done) enter.push(names[k])
    if (done < doors[k].length) { top[1]++; open.push([doors[k][done], 0]) } else { leave.push(names[k]); open.pop() }
  }
  return { enter, leave }
}
const spoil = ({ enter, leave }) => ({ enter, leave: [...leave.slice(0, -2), leave.at(-1), leave.at(-2)] })
function single({ enter, leave }) {
  const place = []
  leave.forEach((x, i) => { place[x] = i })
  let plans = 1
  for (let i = 1; i < enter.length; i++) if (place[enter[i]] === place[enter[i - 1]] - 1) plans = (plans * 2) % MOD
  return plans
}
export default {
  level: 'hard',
  sections: ['numbers'],
  call: {
    name: 'countPlans',
    takes: {
      enter: { type: 'int[]', label: 'Chambers when entered', min: 1, max: 50000, least: 1, upTo: 50000, most: 8 },
      leave: { type: 'int[]', label: 'Chambers when left', min: 1, max: 50000, least: 1, upTo: 50000, most: 8 },
    },
    gives: 'int',
    valid({ enter, leave }) {
      if (enter.length !== leave.length) return 'Both lists need the same number of chambers.'
      for (const list of [enter, leave]) if (new Set(list).size < list.length || list.some((x) => x > list.length)) return `Both lists need the numbers 1 to ${enter.length}, each of them once.`
      return undefined
    },
  },
  examples: [
    { in: { enter: [5, 2, 4, 1, 6, 7, 3], leave: [4, 6, 1, 2, 3, 7, 5] }, out: 4, why: 'Behind 5 are 2 and 7, behind 2 are 4 and 1. Behind 1 there is only 6 and behind 7 only 3, each on the left or on the right. That makes 2 · 2 plans.' },
    { in: { enter: [2, 1], leave: [1, 2] }, out: 2, why: '1 is behind 2, either through the left door or through the right one.' },
    { in: { enter: [1, 2, 3, 4], leave: [2, 3, 4, 1] }, out: 0, why: '2, 3 and 4 would all be right behind 1, but a chamber has no third door.' },
  ],
  hidden: [
    { name: 'One chamber', in: { enter: [1], leave: [1] }, breaks: 'Code that looks for a second chamber. There is one plan, the one without any door.' },
    { name: 'Two doors everywhere', in: { enter: [1, 2, 4, 5, 3, 6, 7], leave: [4, 5, 2, 6, 7, 3, 1] }, breaks: 'Counting two ways for each chamber without a door behind it. Here nothing is open, one plan fits.', catches: ['Doubles at every dead end'] },
    { name: 'One line of chambers', in: { enter: [3, 6, 1, 5, 2, 4], leave: [4, 2, 5, 1, 6, 3] }, breaks: 'Returning 1 because the lists fit. Five doors can be on either side, so there are 32 plans.', catches: ['Returns one plan'] },
    { name: 'Left before the next one is entered', in: { enter: [2, 1, 3], leave: [2, 3, 1] }, breaks: 'A second chamber at the entrance. 2 is left at once, so 1 cannot be behind it, and there is nothing else it could be behind.', catches: ['Allows a second chamber at the entrance'] },
    { name: 'Crossed ways', in: { enter: [1, 2, 3, 4], leave: [3, 1, 4, 2] }, breaks: 'Counting without checking. 1 is left before 2, although 2 was entered after it and not yet left.', catches: ['Does not check whether the lists fit'] },
    { name: 'A third door further back', in: { enter: [5, 3, 1, 2, 4], leave: [1, 2, 4, 3, 5] }, breaks: 'Checking the number of doors only at the entrance. Behind 3 lie 1, 2 and 4 side by side.', catches: ['Accepts a third door'] },
    { name: 'The two last ones exchanged', in: { enter: [4, 2, 1, 3], leave: [1, 3, 4, 2] }, breaks: 'Stopping when all chambers were entered. 4 is left before 2 and would have to wait for it.', catches: ['Does not check whether the lists fit'] },
    { name: 'Two tombs', in: { enter: [1, 2, 3, 4], leave: [2, 1, 4, 3] }, breaks: 'Going in again after everybody has come out. 1 and 2 fit together, and so do 3 and 4, but nothing joins the two halves.', catches: ['Allows a second chamber at the entrance'] },
    { name: 'Just more than the remainder', size: 31, make: (r, n) => notes(r, n, () => 1), want: single, breaks: 'Forgetting the remainder. 30 single doors make 1,073,741,824 plans, a little more than the divisor.', catches: ['try-every-split', 'Returns the number without the remainder'] },
    { name: 'Largest size, one line', size: 50000, make: (r, n) => notes(r, n, () => 1), want: single, breaks: 'Trying both sides of every door. And a recursion of 50,000 calls, one inside the other.', catches: ['try-every-split', 'Returns the number without the remainder'] },
    { name: 'Largest size, by chance', size: 50000, make: 'random', want: single, breaks: 'Trying both sides of every single door, with more than 2,000 of them behind each other. And numbers that lose their last digits above 9,007,199,254,740,991.', catches: ['try-every-split', 'Returns the number without the remainder', 'Doubles at every dead end'] },
    { name: 'Largest size, fits nearly', size: 50000, make: (r, n) => spoil(notes(r, n, (k) => r.pick([1, 2, 2]))), want: () => 0, breaks: 'Counting first and never looking at the end of the second list. Only its last two entries are exchanged.', catches: ['Does not check whether the lists fit'] },
    { name: 'Largest size, two halves', size: 50000, make: (r, n) => { const a = notes(r, n >> 1, () => r.pick([1, 2])), b = notes(r, n - (n >> 1), () => r.pick([1, 2])), on = (list) => list.map((x) => x + (n >> 1)); return { enter: [...a.enter, ...on(b.enter)], leave: [...a.leave, ...on(b.leave)] } }, want: () => 0, breaks: 'Two tombs of 25,000 chambers, one list behind the other. Everything fits until you stand outside in the middle of the lists.', catches: ['Allows a second chamber at the entrance'] },
    { name: 'Largest size, one door too many', size: 50000, make: (r, n) => notes(r, n, (k) => (k === (n >> 2) ? 3 : 2)), want: () => 0, breaks: 'Believing that lists which can be played through always fit. One chamber in the middle has three doors.', catches: ['Accepts a third door'] },
  ],
  random(r, n = r.int(1, 8)) {
    // Hundreds of levels: every chamber with one door doubles the work of whoever tries both sides.
    if (n > 8) return notes(r, n, () => r.pick([0, 1, 1, 1, 2]))
    const kind = r.int(0, 99), lists = notes(r, n, () => r.pick(kind < 12 ? [0, 1, 2, 3, 3] : [0, 1, 1, 2, 2]))
    if (kind < 85 || n < 2) return lists
    const leave = [...lists.leave], i = r.int(0, n - 2)
    ;[leave[i], leave[i + 1]] = [leave[i + 1], leave[i]]
    return { enter: lists.enter, leave }
  },
  worst: (n) => ({ enter: range(1, n + 1), leave: range(1, n + 1).reverse() }),
  approaches: [{ code: { js: `
function countPlans(enter, leave) {
  const doors = new Array(enter.length + 1).fill(0), inside = [];
  let gone = 0;
  for (const chamber of enter) {
    if (inside.length > 0) {
      doors[inside[inside.length - 1]]++;              //@ door
    } else if (gone > 0) {
      return 0;                                        //@ second
    }
    inside.push(chamber);                              //@ enter
    while (inside.length > 0 && inside[inside.length - 1] === leave[gone]) {
      inside.pop();                                    //@ leave
      gone++;                                          //@ leave
    }
  }
  if (inside.length > 0 || doors.some((count) => count > 2)) {
    return 0;                                          //@ misfit
  }
  let plans = 1;
  for (const count of doors) {
    if (count === 1) plans = (plans * 2) % 1000000007; //@ double
  }
  return plans;                                        //@ end
}
` } }],
}
