// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['design', 'stacks-and-queues'],
  call: {
    name: 'callAnimals',
    takes: { steps: { type: 'int[]', label: 'Steps of the day', min: 0, max: 5, least: 1, upTo: 400000, most: 14 } },
    gives: 'int[]',
  },
  examples: [
    { in: { steps: [3, 1, 3, 0, 2, 0, 0, 0] }, out: [2, 4, 1, 3], why: 'Animal 2 is the most urgent of the first three. Then animal 4 arrives and is called before the two that are still waiting. Those are equally urgent, so 1 goes before 3.' },
    { in: { steps: [0, 5, 0, 4] }, out: [0, 1], why: 'At the first call nobody is there. Animal 2 arrives after the last call, so it does not appear in the answer.' },
    { in: { steps: [2, 5, 2, 5, 0, 0, 0] }, out: [1, 3, 2], why: 'Both animals with urgency 2 go in first, in the order in which they came.' },
  ],
  hidden: [
    { name: 'A call in an empty room', in: { steps: [0] }, breaks: 'Taking an animal out of an empty room. The answer is a 0, and not an empty list.', catches: ['Leaves out a call when nobody waits'] },
    { name: 'Nobody is called', in: { steps: [4, 1, 5] }, breaks: 'Returning the animals that are still waiting at the end. Without a call the answer is empty.' },
    { name: 'Most urgent is 1', in: { steps: [5, 1, 0] }, breaks: 'Taking the largest number for the most urgent case.', catches: ['Takes 5 for the most urgent', 'Calls them in the order of arrival'] },
    { name: 'Four equal cases', in: { steps: [4, 4, 4, 4, 0, 0, 0, 0] }, breaks: 'Comparing the urgency only. Then a heap gives equal cases back in some order of its own.', catches: ['Leaves equal cases to the heap'] },
    { name: 'One more comes in between', in: { steps: [3, 3, 0, 3, 0, 0] }, breaks: 'Putting a new animal in front of an equal one that was there before.', catches: ['Calls the one that came last'] },
    { name: 'The urgent one comes too late', in: { steps: [5, 0, 1, 0] }, breaks: 'Sorting all animals of the day at the start. The vet cannot call one that has not arrived.', catches: ['Sorts the whole day at once'] },
    { name: 'Two empty calls, then two animals', in: { steps: [0, 0, 2, 2, 0, 0] }, breaks: 'Taking the place in the list for the number of the animal. Calls do not get a number.', catches: ['Counts the steps and not the animals', 'Leaves out a call when nobody waits'] },
    { name: 'All five kinds, twice', in: { steps: [5, 4, 3, 2, 1, 5, 4, 3, 2, 1, 0, 0, 0, 0] }, breaks: 'Forgetting one of the five kinds, or calling a later animal of the same kind first.', catches: ['Calls the one that came last'] },
    { name: 'Largest size, a full room', size: 400000, make: (r, n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? r.int(1, 5) : 0)) }), breaks: 'Looking at everybody in the room for each call. That makes 20 billion looks.', catches: ['look-at-everybody', 'Calls them in the order of arrival'] },
    { name: 'Largest size, all equally urgent', size: 400000, make: (r, n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? 5 : 0)) }), want: ({ steps }) => range(1, steps.length - (steps.length >> 1) + 1).map((k) => (k <= steps.length >> 1 ? k : 0)), breaks: 'Mixing up equal cases, or moving up a line of 200,000 animals with every call.', catches: ['look-at-everybody', 'Calls the one that came last'] },
    { name: 'Largest size, a busy day', size: 400000, make: 'random', breaks: 'A heap or a line that gets damaged when arrivals and calls take turns.', catches: ['look-at-everybody', 'Takes 5 for the most urgent', 'Sorts the whole day at once', 'Counts the steps and not the animals'] },
  ],
  random(r, n = r.int(2, 14)) { const arrive = r.pick([5, 6, 7]); return { steps: range(0, n).map(() => (r.int(1, 10) <= arrive ? r.int(1, 5) : 0)) } },
  worst: (n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? 1 + ((i * 7) % 5) : 0)) }),
  approaches: [{ code: { js: `
function callAnimals(steps) {
  const lines = [[], [], [], [], [], []], front = [0, 0, 0, 0, 0, 0], calls = [];
  let came = 0;
  for (const urgency of steps) {                         //@ step
    if (urgency > 0) {                                   //@ step
      came++;                                            //@ arrive
      lines[urgency].push(came);                         //@ arrive
      continue;                                          //@ arrive
    }
    let u = 1;                                           //@ search
    while (u <= 5 && front[u] === lines[u].length) u++;  //@ search
    if (u > 5) calls.push(0);                            //@ empty call
    else calls.push(lines[u][front[u]++]);               //@ call
  }
  return calls;                                          //@ end
}
` } }],
}
