// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: n }, (_, i) => i)
const places = (n) => upTo(n).map((i) => { const a = (2 * Math.PI * i) / n - Math.PI; return [1.5 * Math.cos(a), Math.sin(a)] })
const map = (boats, values, tone = {}, way = []) => ({
  nodes: boats.map((_, i) => `${i}`), edges: boats.flatMap((list, i) => list.map((to) => [i, to])), pos: places(boats.length),
  notes: Object.fromEntries(values.map((v, i) => [i, `= ${v}`])), tone, paths: way.length ? { pair: way } : {},
})
const some = (r, i, most) => r.shuffle(upTo(i)).slice(0, r.int(0, Math.min(i, most)))
export default {
  level: 'easy',
  sections: ['hashing'],
  call: {
    name: 'valuesOf',
    takes: { boats: { type: 'int[][]', label: 'Lines from each island', min: 0, max: 998, least: 1, upTo: 1000, most: 7 } },
    gives: 'int[]',
    valid: ({ boats }) => (boats.some((list, i) => list.some((to) => to >= i)) ? 'A line may only lead to an island with a smaller number.' : boats.some((list) => new Set(list).size !== list.length) ? 'From one island no two lines lead to the same place.' : boats.some((list) => list.length > 100) ? 'An island has at most 100 lines.' : undefined),
  },
  examples: [
    { in: { boats: [[], [0], [0, 1], [1], [3, 2], [1, 2]] }, out: [0, 1, 2, 0, 1, 0], why: 'From island 4 lines lead to the values 0 and 2. The smallest number missing there is 1. From island 5 they lead to 1 and 2, so its value is 0.' },
    { in: { boats: [[], [], [1, 0], [2], [0, 2]] }, out: [0, 0, 1, 0, 2], why: 'Island 1 has no lines, so nothing is in the way of 0. Both lines of island 2 lead to a 0, and 1 is the next number.' },
    { in: { boats: [[], [0], [1], [2], [3]] }, out: [0, 1, 0, 1, 0], why: 'Each island only leads to the one before it, so 0 and 1 take turns.' },
  ],
  hidden: [
    { name: 'A single island', in: { boats: [[]] }, breaks: 'Code that looks for the largest value among the lines. Here there is none, and the answer is 0.' },
    { name: 'Only to a 1', in: { boats: [[], [0], [1], [1]] }, breaks: 'Beginning the search at 1 as soon as there is a line. 0 is missing behind the lines of islands 2 and 3.', catches: ['Begins the search at 1', 'Takes the largest value plus one'] },
    { name: 'A gap in the middle', in: { boats: [[], [0], [0, 1], [0, 2]] }, breaks: 'Going one above the largest value. Island 3 leads to 0 and 2, and the gap between them is free.', catches: ['Takes the largest value plus one'] },
    { name: 'Two lines to equal values', in: { boats: [[], [], [0, 1]] }, breaks: 'Counting the lines. Both lead to a 0, so the next free number is 1 and not 2.', catches: ['Counts the lines'] },
    { name: 'Numbers of islands are no values', in: { boats: [[], [], [1], [2, 0]] }, breaks: 'Looking for the smallest missing number of an island. What counts is the value that stands there.', catches: ['Uses the numbers of the islands'] },
    { name: 'More than won and lost', in: { boats: [[], [0], [0, 1], [2, 1, 0]] }, breaks: 'Writing 1 for every island from which one can win. Island 3 leads to 0, 1 and 2, and its value is 3.', catches: ['Knows only won and lost'] },
    { name: 'Nothing but larger values', in: { boats: [[], [0], [1, 0], [2, 1], [2]] }, breaks: 'Counting how many different values there are. Islands 3 and 4 do not reach a 0, so that is their value.', catches: ['Counts the different values', 'Takes the largest value plus one'] },
    { name: 'A long chain', size: 1000, make: (r, n) => ({ boats: upTo(n).map((i) => (i ? [i - 1] : [])) }), want: ({ boats }) => boats.map((_, i) => i % 2), breaks: 'Going one above the value before. In a chain 0 and 1 take turns, up to the last island.', catches: ['Takes the largest value plus one', 'Counts the different values'] },
    { name: 'Two lines from each island', size: 1000, make: (r, n) => ({ boats: upTo(n).map((i) => [i - 2, i - 1].filter((x) => x >= 0)) }), want: ({ boats }) => boats.map((_, i) => i % 3), breaks: 'Working out a value anew for every line that leads to it. The number of ways grows with every island.' },
    { name: 'A hundred lines from each island', size: 1000, make: 'worst', want: ({ boats }) => boats.map((_, i) => i % 101), breaks: 'Values that go up to 100. Whoever has less room for ticks, or stops the search earlier, goes wrong.', catches: ['Knows only won and lost'] },
    { name: 'Largest size, lines by chance', size: 1000, make: (r, n) => ({ boats: upTo(n).map((i) => { const list = new Set(); while (list.size < Math.min(i, i % 10 ? 7 : 100)) list.add(r.int(0, i - 1)); return [...list] }) }), breaks: 'Counting the different values. With lines in all directions there is nearly always a gap.', catches: ['Counts the different values', 'Uses the numbers of the islands', 'Counts the lines'] },
  ],
  random: (r, n = r.int(1, 7)) => ({ boats: upTo(n).map((i) => some(r, i, n > 7 ? 100 : 3)) }),
  worst: (n) => ({ boats: upTo(n).map((i) => upTo(Math.min(i, 100)).map((k) => i - 1 - k)) }),
  approaches: [{ code: { js: `
function valuesOf(boats) {
  const values = [];                                 //@ begin
  for (const targets of boats) {
    const ticked = Array(targets.length + 1).fill(false);   //@ boxes
    for (const to of targets) {
      if (values[to] < ticked.length) ticked[values[to]] = true;   //@ tick
    }
    let value = 0;                                   //@ find
    while (ticked[value]) value++;                   //@ find
    values.push(value);                              //@ find
  }
  return values;                                     //@ end
}
` } }],
}
