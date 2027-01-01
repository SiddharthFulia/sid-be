// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['offline-methods'],
  call: {
    name: 'whoIsInFront',
    takes: { steps: { type: 'int[][]', label: 'Steps (kind, x, y)', min: 0, max: 100000, least: 1, upTo: 100000, most: 11 } },
    gives: 'int[]',
    valid({ steps }) {
      const here = new Set([1])
      let people = 1
      for (const step of steps) {
        if (step.length !== 3) return 'Every step has three numbers: the kind, x and y.'
        const [kind, x, y] = step
        if (kind < 1 || kind > 3) return 'There are only the kinds 1, 2 and 3.'
        if (!here.has(x) || (kind === 3 && !here.has(y))) return 'Every person named in a step has to be in the line at that moment.'
        if (kind === 3 ? x === y : y !== 0) return kind === 3 ? 'A question needs two different people.' : 'In steps of kind 1 and 2 the third number is 0.'
        if (kind === 1) here.add(++people)
        if (kind === 2) here.delete(x)
      }
    },
  },
  examples: [
    { in: { steps: [[1, 1, 0], [1, 1, 0], [3, 2, 3], [1, 2, 0], [1, 3, 0], [2, 3, 0], [3, 4, 5], [1, 5, 0], [3, 2, 6]] }, out: [3, 5, 6], why: '2 joins behind 1, and then 3 joins behind 1 as well, so 3 stands before 2. After 4, 5 and the leaving of 3 the line is 1, 5, 2, 4. At the end it is 1, 5, 6, 2, 4.' },
    { in: { steps: [[1, 1, 0], [1, 2, 0], [3, 3, 1], [2, 1, 0], [3, 3, 2], [1, 3, 0]] }, out: [1, 2], why: 'The line is 1, 2, 3 at first. When 1 has left, 2 is the first. Nobody asks about person 4.' },
  ],
  hidden: [
    { name: 'Nobody asks', in: { steps: [[1, 1, 0]] }, breaks: 'An answer for every step. Only questions have one, and here the list of answers is empty.' },
    { name: 'Two behind the same one', in: { steps: [[1, 1, 0], [1, 1, 0], [1, 1, 0], [3, 2, 3], [3, 4, 3]] }, breaks: 'Putting the later friend behind the earlier one. Directly behind person 1 means before all who joined there earlier: 1, 4, 3, 2.', catches: ['Puts the later friend behind the earlier one', 'Takes who came first'] },
    { name: 'Asked about, then gone', in: { steps: [[1, 1, 0], [1, 2, 0], [3, 2, 3], [3, 3, 1], [2, 3, 0]] }, breaks: 'Numbering only those who are still there at the end. Person 3 has left by then, but was asked about before.', catches: ['Forgets the places of those who left'] },
    { name: 'The one between them leaves', in: { steps: [[1, 1, 0], [1, 2, 0], [1, 3, 0], [2, 2, 0], [2, 3, 0], [3, 4, 1]] }, breaks: 'Cutting the line where somebody leaves. Person 4 joined behind 3, and now there is nobody left between 4 and 1.', catches: ['Cuts the line where somebody leaves'] },
    { name: 'Far from the first, yet in front', in: { steps: [[1, 1, 0], [1, 1, 0], [1, 3, 0], [1, 4, 0], [3, 2, 5], [3, 4, 2]] }, breaks: 'Counting through how many friends somebody is tied to person 1. For 5 it is three, for 2 only one, but the line is 1, 3, 4, 5, 2.', catches: ['Counts the friends back to person 1'] },
    { name: 'The first one goes home', in: { steps: [[1, 1, 0], [1, 1, 0], [2, 1, 0], [3, 3, 2], [1, 2, 0], [3, 4, 3]] }, breaks: 'Starting the walk at person 1, who is no longer there. Person 3 is the first now.', catches: ['Takes who came first', 'Cuts the line where somebody leaves'] },
    { name: 'Everybody but one goes', in: { steps: [[1, 1, 0], [1, 1, 0], [3, 1, 3], [2, 3, 0], [2, 1, 0], [1, 2, 0], [3, 2, 4]] }, breaks: 'A chain in which a person who left takes the ones behind with them. Of the first three only person 2 is left, and 4 comes in behind.', catches: ['Cuts the line where somebody leaves', 'Forgets the places of those who left'] },
    { name: 'Longest line, one question', size: 100000, make: (r, n) => ({ steps: [...range(1, n).map((x) => [1, x, 0]), [3, n, 1]] }), want: () => [1], breaks: 'A recursion through the friends. Everybody joined behind the last one, so 100,000 calls would lie inside each other.' },
    { name: 'Largest size, always at the end', size: 100000, make: 'worst', breaks: 'Walking from the front for each question. 50,000 people stand there, and the two who are asked about are the last ones.', catches: ['walk-along-the-line'] },
    { name: 'Largest size, all behind the first', size: 100000, make(r, n) {
      const people = (n >> 1) + 1
      return { steps: range(0, n).map((i) => (i < n >> 1 ? [1, 1, 0] : [3, r.int(2, Math.max(2, people >> 4)), r.int(Math.max(3, (people >> 4) + 1), Math.max(3, people >> 3))])) }
    }, want: ({ steps }) => steps.filter(([kind]) => kind === 3).map(([, , y]) => y), breaks: 'Believing that who came earlier stands in front. All join behind person 1, so the line runs backwards from the last to the second.', catches: ['walk-along-the-line', 'Takes who came first', 'Puts the later friend behind the earlier one'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Walking for each question, or a place that is lost: about 2,000 people leave before anybody asks, and many leave later.', catches: ['walk-along-the-line', 'Forgets the places of those who left', 'Counts the friends back to person 1', 'Cuts the line where somebody leaves'] },
  ],
  random(r, n = r.int(4, 11)) {
    const here = [1]
    let people = 1
    const steps = r.list(n, (i) => {
      const early = n > 11 ? i < 0.4 * n : here.length < 3, dice = r.int(1, 100)
      if (here.length < 2 || dice <= (early ? 92 : n > 11 ? 10 : 30)) { const x = r.pick(here); here.push(++people); return [1, x, 0] }
      const k = r.int(0, here.length - 1), x = here[k]
      if (early || dice > (n > 11 ? 95 : 82)) { here[k] = here[here.length - 1]; here.pop(); return [2, x, 0] }
      return [3, x, here[(k + r.int(1, here.length - 1)) % here.length]]
    })
    return { steps }
  },
  worst(n) {
    const joins = n >> 1
    return { steps: range(0, n).map((i) => (i < joins ? [1, i + 1, 0] : i % 2 ? [3, joins + 1, joins] : [3, joins, joins + 1])) }
  },
  approaches: [{ code: { js: `
function whoIsInFront(steps) {
  const friends = [[], []];                       //@ begin
  for (const [kind, x] of steps) {
    if (kind === 1) {
      friends[x].push(friends.length);            //@ join
      friends.push([]);                           //@ join
    }
  }
  const place = Array(friends.length).fill(0);
  const stack = [1];
  let count = 0;
  while (stack.length) {
    const person = stack.pop();                   //@ number
    place[person] = count++;                      //@ number
    for (const friend of friends[person]) stack.push(friend);   //@ number
  }
  const answers = [];
  for (const [kind, x, y] of steps) {
    if (kind === 3) answers.push(place[x] < place[y] ? x : y);   //@ compare
  }
  return answers;                                 //@ end
}
` } }],
}
