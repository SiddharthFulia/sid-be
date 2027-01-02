// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
function bring(flow, key, litres) { flow.set(key, (flow.get(key) ?? 0) + litres) }
function works(r, n) {
  const order = [...r.shuffle(upTo(n - 2).map((i) => i + 1)), n - 1], have = Array(n).fill(0), pipes = []
  for (const [i, tank] of order.slice(0, -1).entries()) {
    const fresh = r.int(1, 10000), next = order[Math.min(order.length - 1, r.int(i + 1, i + 50))]
    have[tank] += fresh
    have[next] += have[tank]
    pipes.push([0, tank, fresh + r.int(0, 100), fresh], [tank, next, have[tank] + r.int(0, 100), have[tank]])
  }
  for (let i = 0; i < 4; i++) pipes.push([0, n - 1, 1000000000, 1000000000])
  return { tanks: n, pipes: r.shuffle(pipes) }
}
function astray({ tanks, pipes }) {
  const fresh = pipes.filter((p) => p[0] === 0 && p[1] < tanks - 1 && p[1] > tanks - 4)
  fresh[0][3]++
  fresh[0][2]++
  fresh[1][3]--
  return { tanks, pipes }
}
export default {
  level: 'easy',
  sections: ['graph-search'],
  call: {
    name: 'whatArrives',
    takes: {
      tanks: { type: 'int', label: 'Tanks', min: 2, max: 50000, most: 8 },
      pipes: { type: 'int[][]', label: 'Pipes', min: -1000000000, max: 1000000000, least: 0, upTo: 100000, most: 10 },
    },
    gives: 'long',
    valid({ tanks, pipes }) {
      if (pipes.some((p) => p.length !== 4)) return 'Each pipe needs four numbers, such as [0, 1, 7, 5].'
      for (const [a, b, most] of pipes) {
        if (Math.min(a, b) < 0 || Math.max(a, b) >= tanks) return `The tanks have the numbers 0 to ${tanks - 1}.`
        if (a === b) return 'A pipe has to lead to another tank.'
        if (b === 0) return 'No pipe leads into the kettle, tank 0.'
        if (a === tanks - 1) return `No pipe leads out of the mould, tank ${tanks - 1}.`
        if (most < 1) return 'Each pipe lets through at least 1 litre.'
      }
    },
  },
  examples: [
    { in: { tanks: 6, pipes: [[1, 2, 6, 2], [0, 1, 7, 5], [4, 3, 5, 1], [3, 5, 9, 4], [0, 2, 4, 4], [2, 4, 8, 6], [1, 3, 3, 3], [4, 5, 5, 5]] }, out: 9, why: 'No pipe carries too much. Tank 1 gets 5 and gives 2 + 3, tank 2 gets 6, tank 3 gets 4, tank 4 gets 6, and each passes on just that. 4 + 5 litres arrive.' },
    { in: { tanks: 4, pipes: [[0, 2, 8, 6], [2, 1, 5, 4], [1, 3, 9, 5], [2, 3, 2, 1]] }, out: -1, why: 'Tank 2 gets 6 litres and gives 5, tank 1 gets 4 and gives 5. Kettle and mould agree on 6, but the tanks in between do not.' },
    { in: { tanks: 3, pipes: [[1, 2, 3, 4], [0, 1, 5, 4]] }, out: -1, why: 'Tank 1 is fine, but the pipe to the mould cannot carry 4 litres. It lets through 3.' },
  ],
  hidden: [
    { name: 'No pipe at all', in: { tanks: 2, pipes: [] }, breaks: 'Returning -1 for an empty factory. Nothing flows, and that breaks no rule, so the answer is 0.' },
    { name: 'One gives more than it gets', in: { tanks: 4, pipes: [[0, 2, 9, 3], [2, 1, 6, 4], [1, 3, 5, 4]] }, breaks: 'Looking only for tanks that run over. No tank keeps anything here, but tank 2 gives a litre that never came.', catches: ['Looks only at the largest amounts'] },
    { name: 'One litre is left behind', in: { tanks: 4, pipes: [[0, 1, 9, 7], [1, 2, 7, 6], [2, 3, 6, 6]] }, breaks: 'Looking only at the largest amounts. Each pipe is fine, but tank 1 would run over.', catches: ['Looks only at the largest amounts'] },
    { name: 'A litre from nowhere', in: { tanks: 5, pipes: [[0, 1, 4, 3], [1, 4, 6, 4], [0, 3, 9, 5], [3, 4, 5, 4]] }, breaks: 'Comparing only what leaves the kettle with what arrives in the mould. Both are 8, but two tanks are wrong.', catches: ['Compares only kettle and mould', 'Looks only at the largest amounts'] },
    { name: 'A little too much', in: { tanks: 3, pipes: [[0, 1, 5, 6], [1, 2, 8, 6]] }, breaks: 'Looking only at the tanks. They are fine, but the first pipe carries one litre more than it can.', catches: ['Forgets the largest amounts'] },
    { name: 'Just full', in: { tanks: 3, pipes: [[0, 1, 2, 2], [0, 1, 3, 3], [1, 2, 5, 5]] }, breaks: 'Asking for less than the most. A pipe may be quite full. And the two pipes side by side both count.', catches: ['Knows only one pipe between two tanks', 'Does not let a pipe be full'] },
    { name: 'A meter below zero', in: { tanks: 4, pipes: [[0, 1, 9, 5], [1, 2, 9, 8], [2, 1, 4, 3], [0, 2, 6, -2], [2, 3, 7, 3]] }, breaks: 'Forgetting that nothing can flow backwards. All tanks are fine, but one pipe shows -2.', catches: ['Lets meters be below zero'] },
    { name: 'A litre below zero', in: { tanks: 3, pipes: [[0, 1, 4, 3], [0, 1, 4, -1], [1, 2, 9, 2]] }, breaks: 'Adding up the pipes between two tanks before looking at each one.', catches: ['Lets meters be below zero'] },
    { name: 'Round and round', in: { tanks: 5, pipes: [[1, 2, 3, 2], [0, 4, 6, 1], [2, 3, 2, 2], [2, 4, 5, 0], [3, 1, 4, 2]] }, breaks: 'Walking from the kettle along the pipes, or taking 0 for a broken meter. A ring of three tanks and an empty pipe break no rule.' },
    { name: 'The ring that loses something', in: { tanks: 5, pipes: [[1, 2, 3, 3], [0, 4, 6, 4], [2, 3, 2, 2], [3, 1, 4, 3]] }, breaks: 'Checking only tanks that can be reached from the kettle. The ring stands apart, and its meters contradict each other.', catches: ['Compares only kettle and mould'] },
    { name: 'Largest size, by chance', size: 50000, make: (r, n) => works(r, n), breaks: 'Reading all pipes again for each tank. That makes 5 billion looks.', catches: ['ask-every-tank', 'Checks the kettle and the mould as well', 'Counts in 32 bits'] },
    { name: 'Largest size, a litre goes astray', size: 50000, make: (r, n) => astray(works(r, n)), want: () => -1, breaks: 'Comparing only kettle and mould. A single litre is missing in one of the last tanks and turns up in another.', catches: ['ask-every-tank', 'Compares only kettle and mould', 'Looks only at the largest amounts'] },
    { name: 'Largest size, far below zero', size: 50000, make: (r, n) => { const { tanks, pipes } = works(r, n), pipe = pipes.find((p) => p[3] === 1000000000); pipe[3] = -1000000000; return { tanks, pipes } }, want: () => -1, breaks: 'Looking only at tanks. This pipe leads straight from the kettle to the mould, so no tank in between notices that its meter is broken.', catches: ['Lets meters be below zero'] },
    { name: 'Middle size, full pipes', size: 2000, make: (r, n) => ({ tanks: n, pipes: r.shuffle(upTo(n - 2).flatMap((i) => [[0, i + 1, 1000000000, 999999999 - i], [i + 1, n - 1, 1000000000, 999999999 - i]])) }), breaks: 'Adding up what arrives in the mould with 32 bits. Each tank is small enough, but all together are not.', catches: ['Counts in 32 bits'] },
    { name: 'Largest amounts', size: 100000, make: (r, n) => ({ tanks: 3, pipes: r.shuffle(upTo(n).map((i) => [i % 2, 1 + (i % 2), 1000000000, 1000000000]).slice(0, n - (n % 2))) }), want: ({ pipes }) => (pipes.length / 2) * 1000000000, breaks: 'Counting in 32 bits. 50,000 full pipes bring 50,000 billion litres, and the true sum is far too large for that.', catches: ['Counts in 32 bits', 'Knows only one pipe between two tanks'] },
  ],
  random(r, n) {
    const tanks = n ?? r.int(2, 6), flow = new Map()
    for (let walk = r.int(n ? 1 : 0, n ? 2 * n : 4); walk > 0; walk--) {
      const litres = r.int(1, 4)
      let at = 0
      for (let more = r.int(0, 2); more > 0 && tanks > 2; more--) {
        const go = r.int(1, tanks - 2)
        if (go !== at && !flow.has(go * tanks + at)) { bring(flow, at * tanks + go, litres); at = go }
      }
      bring(flow, at * tanks + tanks - 1, litres)
    }
    const pipes = r.shuffle([...flow].slice(0, 100000).map(([key, now]) => [Math.floor(key / tanks), key % tanks, now + r.int(0, 3), now]))
    // Half of them get a meter that is wrong
    if (pipes.length && r.chance(0.5)) { const pipe = r.pick(pipes), kind = r.int(0, 2); if (kind === 0) pipe[3]++; else if (kind === 1) pipe[2] = Math.max(1, pipe[3] - 1); else pipe[3] = -pipe[3] }
    return { tanks, pipes }
  },
  worst: (n) => ({ tanks: n, pipes: upTo(n - 1).flatMap((i) => [[i, i + 1, 9, 3], [i, i + 1, 9, 2]]) }),
  approaches: [{ code: { js: `
function whatArrives(tanks, pipes) {
  const balance = Array(tanks).fill(0);        //@ begin
  for (const [a, b, most, now] of pipes) {
    if (now < 0 || now > most) return -1;      //@ pipe limit
    balance[a] -= now;                         //@ move
    balance[b] += now;                         //@ move
  }
  for (let tank = 1; tank < tanks - 1; tank++) {
    if (balance[tank] !== 0) return -1;        //@ tank check
  }
  return balance[tanks - 1];                   //@ end
}
` } }],
}
