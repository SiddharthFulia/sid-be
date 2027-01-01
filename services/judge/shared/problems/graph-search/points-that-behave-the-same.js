// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['hashing', 'advanced-strings'],
  call: {
    name: 'smallestMachine',
    takes: { machine: { type: 'int[][]', label: 'States: lamp, then button goals', min: 0, max: 999, least: 1, upTo: 1000, most: 7 } },
    gives: 'int[][]',
    valid({ machine }) {
      const wide = machine[0].length
      if (wide < 2 || wide > 5 || machine.some((row) => row.length !== wide)) return 'Each state needs the lamp and then one to four buttons, the same number in every row.'
      if (machine.some((row) => row[0] > 1)) return 'A row begins with 1 for a lamp that is on or 0 for one that is off.'
      const far = machine.flatMap((row) => row.slice(1)).find((x) => x >= machine.length)
      if (far !== undefined) return `There is no state ${far}. With ${machine.length} rows the last state is ${machine.length - 1}.`
    },
  },
  examples: [
    { in: { machine: [[0, 2, 4], [0, 3, 4], [0, 1, 0], [1, 3, 0], [0, 5, 0], [0, 1, 4], [1, 1, 6]] }, out: [[0, 1, 0], [0, 2, 0], [0, 3, 0], [1, 3, 0]], why: 'The lamp goes on when the first button is pressed three times in a row, and the second one starts all over. Four states are enough: pressed 0, 1, 2 or 3 times. State 6 can never be reached.' },
    { in: { machine: [[1, 1], [1, 2], [1, 0]] }, out: [[1, 0]], why: 'Three states in a ring, and the lamp is on in all of them. From outside that looks like a single state.' },
    { in: { machine: [[0, 1], [0, 2], [1, 0]] }, out: [[0, 1], [0, 2], [1, 0]], why: 'The lamp is on after every third press. This needs three states, so nothing can be saved.' },
  ],
  hidden: [
    { name: 'A single state', in: { machine: [[0, 0]] }, breaks: 'Code that always makes two groups, one for each lamp. Here one of them would be empty.' },
    { name: 'Two states that point at each other', in: { machine: [[1, 1], [1, 0]] }, breaks: 'Joining only states with equal rows. These two rows are different, and yet the lamp is always on.', catches: ['Joins only states with equal rows'] },
    { name: 'A state out of reach', in: { machine: [[0, 0], [1, 1]] }, breaks: 'Keeping state 1. It behaves differently, but no button ever leads there.', catches: ['Keeps states that are never reached'] },
    { name: 'The difference shows late', in: { machine: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 4]] }, breaks: 'Splitting once and then stopping. 0 and 1 differ only after three more presses.', catches: ['Stops after one round'] },
    { name: 'Different lamp, same goals', in: { machine: [[0, 1], [1, 1]] }, breaks: 'Comparing only where the buttons lead. Both states lead to 1, but in one of them the lamp is off.', catches: ['Looks only at where the buttons lead'] },
    { name: 'Mirror images', in: { machine: [[0, 1, 2], [0, 3, 0], [0, 0, 3], [1, 3, 3]] }, breaks: 'Forgetting which button leads where. 1 and 2 lead to the same two states, but with exchanged buttons.', catches: ['Forgets which button leads where'] },
    { name: 'The other button does it', in: { machine: [[1, 1, 2], [0, 0, 1], [0, 1, 0]] }, breaks: 'Sorting the goals of a row. Button A switches the lamp on in state 1, but in state 2 only button B does.', catches: ['Forgets which button leads where'] },
    { name: 'Found in another order', in: { machine: [[0, 3, 1], [1, 2, 0], [1, 2, 2], [0, 3, 2]] }, breaks: 'Numbering the new states by the old numbers. Button A leads from 0 to 3 first, so 3 becomes state 1.', catches: ['Numbers the states by the old numbers'] },
    { name: 'A ring that repeats itself', in: { machine: [[0, 1], [1, 2], [0, 3], [1, 4], [0, 5], [1, 0]] }, breaks: 'Waiting for two equal rows. In this ring of six no row is there twice, and still two states are enough.', catches: ['Joins only states with equal rows'] },
    { name: 'Large, by chance', size: 400, make: 'random', breaks: 'Giving new numbers in the order of the old ones. With hundreds of states the two orders have little in common.', catches: ['Numbers the states by the old numbers', 'Stops after one round'] },
    { name: 'Large, a ring with two directions', size: 120, make: (r, n) => ({ machine: range(0, n).map((x) => [Number(x === 0), (x + 1) % n, (x + n - 1) % n]) }), breaks: 'Joining the two halves of the ring. Button A goes on and B goes back, so the two neighbours of state 0 are not the same.', catches: ['Forgets which button leads where'] },
    { name: 'Largest size, told apart only at the end', size: 1000, make: 'worst', want: ({ machine }) => machine, breaks: 'Trying out pairs one by one. The lamp is on in the last state only, so it takes hundreds of presses to tell two states apart.', catches: ['tell-two-apart', 'Stops after one round'] },
    { name: 'Largest size, a ring and a dead part', size: 1000, make: (r, n, ring = 10 * Math.max(1, Math.floor(n / 20))) => ({ machine: range(0, Math.max(n, ring)).map((x) => (x < ring ? [Number(x % 10 === 9), (x + 1) % ring] : [r.int(0, 1), r.int(0, n - 1)])) }), want: () => range(0, 10).map((x) => [Number(x === 9), (x + 1) % 10]), breaks: 'Keeping the 500 states that are never reached. The other 500 form a ring in which the lamp is on at every tenth state.', catches: ['Keeps states that are never reached', 'Joins only states with equal rows'] },
    { name: 'Largest size, light in one state only', size: 1000, make: (r, n) => ({ machine: range(0, n).map((x) => [Number(x === 0), ...r.ints(4, 0, n - 1)]) }), breaks: 'Comparing each state with all that are kept. The lamp is on in state 0 only, so most comparisons take hundreds of looks.', catches: ['tell-two-apart', 'Stops after one round'] },
    { name: 'Large, the lamp is always on', size: 300, make: (r, n) => ({ machine: range(0, n).map(() => [1, ...r.ints(4, 0, n - 1)]) }), want: () => [[1, 0, 0, 0, 0]], breaks: 'Joining equal rows. With four buttons and 300 states hardly two rows are alike, but all states behave the same.', catches: ['Joins only states with equal rows'] },
  ],
  random(r, n = r.int(1, 7)) {
    // A few kinds are thrown first, then each state is one of these kinds and leads to some state of the right kind
    const few = n <= 7, k = few ? r.int(1, 2) : 4, kinds = few ? r.int(1, Math.min(4, n)) : Math.ceil(n / 4)
    const kind = range(0, n).map((x) => (x < kinds ? x : r.int(0, kinds - 1))), mix = r.shuffle(range(0, n)), rows = range(0, kinds).map(() => [r.int(0, 1), ...r.ints(k, 0, kinds - 1)])
    const of = rows.map((_, t) => range(0, n).filter((x) => kind[x] === t).map((x) => mix[x])), machine = []
    for (let x = 0; x < n; x++) machine[mix[x]] = [rows[kind[x]][0], ...rows[kind[x]].slice(1).map((t) => (few && r.chance(0.1) ? r.int(0, n - 1) : r.pick(of[t])))]
    return { machine }
  },
  worst: (n) => ({ machine: range(0, n).map((x) => [Number(x === n - 1), Math.min(x + 1, n - 1), x >> 1, x >> 2, x >> 3]) }),
  approaches: [{ code: { js: `
function smallestMachine(machine) {
  const reached = [0], seen = new Set([0]), buttons = machine[0].length;
  for (let i = 0; i < reached.length; i++) {
    for (const y of machine[reached[i]].slice(1)) {
      if (seen.has(y)) continue;
      seen.add(y);                                       //@ reach
      reached.push(y);                                   //@ reach
    }
  }

  let group = machine.map((row) => row[0]);              //@ lamp
  let count = new Set(reached.map((x) => group[x])).size;    //@ lamp
  while (true) {
    const names = new Map(), fresh = group.slice();
    for (const x of reached) {
      let key = group[x];                                //@ split
      for (let c = 1; c < buttons; c++) key = key * 1024 + group[machine[x][c]];    //@ split
      if (!names.has(key)) names.set(key, names.size);   //@ split
      fresh[x] = names.get(key);                         //@ split
    }
    group = fresh;
    if (names.size === count) break;                     //@ quiet
    count = names.size;
  }

  const answer = Array(count);
  for (const x of reached) {
    const goals = machine[x].slice(1);
    answer[group[x]] = [machine[x][0], ...goals.map((y) => group[y])];    //@ build
  }
  return answer;                                         //@ build
}
` } }],
}
