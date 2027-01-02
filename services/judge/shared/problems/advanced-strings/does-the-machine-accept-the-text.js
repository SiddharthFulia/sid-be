// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const evens = (code) => [...code].filter((sign) => sign % 2 === 0).length
const lock = (r, states, without) => range(0, states).reverse().flatMap((s) => range(0, 10).filter((d) => s > 1 || d !== without).map((d) => [s, d, s > 1 ? r.int(0, states - 1) : states < 2 ? 0 : d % 2 ? s : 1 - s]))
const TABLE = `
function gateIsOpen(states, arrows, openIn, code) {
  const table = Array.from({ length: states }, () => Array(10).fill(-1));  //@ fill
  for (const [from, digit, to] of arrows) table[from][digit] = to;  //@ fill

  let state = 0;                                          //@ begin
  for (const sign of code) {
    state = table[state][Number(sign)];                   //@ step
    if (state < 0) return false;                          //@ jam
  }
  return openIn.includes(state);                          //@ end
}
`
export default {
  level: 'easy',
  sections: ['graph-search', 'strings'],
  call: {
    name: 'gateIsOpen',
    takes: {
      states: { type: 'int', label: 'States', min: 1, max: 2000, most: 5 },
      arrows: { type: 'int[][]', label: 'Arrows: from, digit, to', min: 0, max: 1999, least: 1, upTo: 20000, most: 7 },
      openIn: { type: 'int[]', label: 'Open in these states', min: 0, max: 1999, least: 1, upTo: 2000, most: 4 },
      code: { type: 'string', label: 'Code', least: 0, upTo: 500000, most: 8, letters: '0-9', lettersSay: 'only digits from 0 to 9' },
    },
    gives: 'bool',
    valid({ states, arrows, openIn }) {
      const seen = new Set()
      for (const arrow of arrows) {
        if (arrow.length !== 3) return 'Each arrow needs three numbers: from, digit, to.'
        const [from, digit, to] = arrow
        if (from >= states || to >= states) return `With ${states} states the last one is ${states - 1}.`
        if (digit > 9) return 'The digit of an arrow is from 0 to 9.'
        if (seen.has(from * 10 + digit)) return `State ${from} has two arrows for the digit ${digit}.`
        seen.add(from * 10 + digit)
      }
      if (openIn.some((state) => state >= states)) return `With ${states} states the last one is ${states - 1}.`
    },
  },
  examples: [
    { in: { states: 3, arrows: [[0, 4, 1], [1, 4, 1], [1, 7, 2], [2, 4, 1]], openIn: [2], code: '47447' }, out: true, why: 'The states are 0, 1, 2, 1, 1, 2. The last one is in the list, so the gate is open.' },
    { in: { states: 3, arrows: [[0, 4, 1], [1, 4, 1], [1, 7, 2], [2, 4, 1]], openIn: [2], code: '474' }, out: false, why: 'After 47 the gate was open. The last 4 leads back to state 1, and there it is shut.' },
    { in: { states: 3, arrows: [[0, 4, 1], [1, 4, 1], [1, 7, 2], [2, 4, 1]], openIn: [2], code: '747' }, out: false, why: 'State 0 has no arrow for the 7, so the lock jams at the first digit. The 47 behind it does not help any more.' },
  ],
  hidden: [
    { name: 'Nothing is pressed', in: { states: 2, arrows: [[0, 5, 1]], openIn: [0], code: '' }, breaks: 'Taking an empty code for a wrong one. The machine is in state 0, and there this gate is open.', catches: ['Says no to an empty code'] },
    { name: 'Nothing pressed, gate shut', in: { states: 2, arrows: [[0, 5, 1]], openIn: [1], code: '' }, breaks: 'Answering true as long as nothing has gone wrong. State 0 is not in the list.' },
    { name: 'A single state', in: { states: 1, arrows: [[0, 2, 0]], openIn: [0], code: '222' }, breaks: 'Counting the states from 1. The only one is state 0, and its arrow leads back to it.' },
    { name: 'One state too late', in: { states: 3, arrows: [[0, 1, 1], [1, 1, 2], [2, 1, 2]], openIn: [1], code: '11' }, breaks: 'Stopping at the first open state. After the second 1 the gate is shut again.', catches: ['Is content once the gate was open', 'Leaves out the last digit'] },
    { name: 'The lock jams at the end', in: { states: 2, arrows: [[0, 3, 1], [1, 3, 0]], openIn: [1], code: '38' }, breaks: 'Staying in the open state when there is no arrow for the 8.', catches: ['Stays where it is without an arrow', 'Leaves out the last digit'] },
    { name: 'Right after a jam', in: { states: 2, arrows: [[0, 9, 1], [1, 9, 1]], openIn: [1], code: '099' }, breaks: 'Leaving out a digit that has no arrow. The two 9 behind it come too late.', catches: ['Stays where it is without an arrow'] },
    { name: 'Round in one direction', in: { states: 3, arrows: [[2, 6, 0], [0, 6, 1], [1, 6, 2]], openIn: [1], code: '6666' }, breaks: 'Mixing up where an arrow begins and where it ends. The other way round the machine would be in state 2.', catches: ['Goes along the arrows backwards'] },
    { name: 'Open in several states', in: { states: 4, arrows: [[0, 0, 3], [3, 0, 2], [2, 0, 0], [3, 1, 3]], openIn: [3, 0], code: '01100' }, breaks: 'Looking at one of the open states only. Here it is state 0 at the end, the second one in the list.', catches: ['Goes along the arrows backwards'] },
    { name: 'Six states, 200 digits', size: 200, make: (r, n) => ({ states: 6, arrows: r.shuffle(range(0, 60).map((i) => [Math.floor(i / 10), i % 10, r.int(0, 5)])), openIn: [1, 4, 5], code: r.word(n, '0123456789') }), breaks: 'Any slip in a single step. After a wrong one all further states are wrong as well.' },
    { name: 'Largest size, arrows at the end', size: 500000, make: (r, n) => { const states = Math.min(2000, n); return { states, arrows: lock(r, states), openIn: [1], code: r.word(n, '0123456789') } }, want: ({ code }) => evens(code) % 2 === 1, breaks: 'Searching all 20,000 arrows for each digit. The ones that are needed stand at the end of the list.', catches: ['follow-the-list-of-arrows'] },
    { name: 'Largest size, a jam at last', size: 500000, make(r, n) { const states = Math.min(2000, n), front = r.word(Math.max(1, n - 2), '012345678'); return { states, arrows: lock(r, states, 9), openIn: range(0, states), code: `${front}${evens(front) % 2 ? 1 : 2}9` } }, want: () => false, breaks: 'Not noticing that there is no arrow for the very last digit. The gate is open in every state, and only the jam keeps it shut.', catches: ['follow-the-list-of-arrows', 'Stays where it is without an arrow', 'Is content once the gate was open'] },
    { name: '200,000 digits, few states', size: 200000, make: (r, n) => ({ states: 8, arrows: range(0, 80).map((i) => [Math.floor(i / 10), i % 10, r.int(0, 7)]), openIn: [0, 2, 5, 7], code: r.word(n, '0123456789') }), breaks: 'Cutting the front off the code for each digit. The machine is small here, but the code is long.' },
  ],
  random(r, n = r.int(0, 7)) {
    const states = r.int(1, 4), digits = r.pick(['01', '01', '012']), all = range(0, states).flatMap((s) => [...digits].filter(() => r.chance(0.85)).map((d) => [s, Number(d), r.int(0, states - 1)]))
    return { states, arrows: all.length ? r.shuffle(all).slice(0, n > 7 ? 12 : 7) : [[0, 0, 0]], openIn: r.shuffle(range(0, states)).slice(0, r.int(1, Math.max(1, states - 1))), code: r.word(n, digits) }
  },
  approaches: [{ code: { js: TABLE } }],
}
