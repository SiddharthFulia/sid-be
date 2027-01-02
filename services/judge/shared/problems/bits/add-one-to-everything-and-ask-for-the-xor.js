// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const HEAVY = 2147483647
const upTo = (n) => [n, 1, n + 1, 0][n % 4]
export default {
  level: 'hard',
  sections: ['search-trees', 'design'],
  call: {
    name: 'checkNumbers',
    takes: { steps: { type: 'int[][]', label: 'Steps', min: 0, max: HEAVY, least: 1, upTo: 100000, most: 10 } },
    gives: 'long[]',
    valid: ({ steps }) => {
      const meters = new Map()
      let ticks = 0
      for (const step of steps) {
        const [kind, x] = step
        if (!(kind >= 1 && kind <= 4)) return 'The first number of a step is 1, 2, 3 or 4.'
        if (step.length !== (kind < 3 ? 2 : 1)) return 'Steps 1 and 2 have a reading behind them, steps 3 and 4 stand alone.'
        if (kind === 1) meters.set(x - ticks, (meters.get(x - ticks) ?? 0) + 1)
        if (kind === 2 && !meters.get(x - ticks)) return `No meter shows ${x} when one is to be taken away.`
        if (kind === 2) meters.set(x - ticks, meters.get(x - ticks) - 1)
        if (kind === 3) ticks++
      }
    },
  },
  examples: [
    { in: { steps: [[1, 5], [1, 2], [1, 7], [4], [3], [4], [2, 3], [1, 4], [3], [4]] }, out: [0, 13, 11], why: '5, 2 and 7 give 0. After the tick 6, 3 and 8 give 13. Then the 3 goes, a 4 comes, and after one more tick 7, 9 and 5 give 11.' },
    { in: { steps: [[4], [1, 3], [1, 3], [3], [4], [2, 4], [4]] }, out: [0, 0, 4], why: 'An empty rack gives 0. Two meters with the same reading cancel out. When one of them is gone, the other one counts.' },
  ],
  hidden: [
    { name: 'All digits turn over', in: { steps: [[1, 7], [3], [4], [3], [4]] }, breaks: 'Following the carry for one place only. 7 is 111, and a tick makes it 1000.', catches: ['Carries one place far only'] },
    { name: 'From nothing to one', in: { steps: [[1, 0], [4], [3], [4], [3], [4]] }, breaks: 'Leaving out a meter that shows 0. It ticks like all others and then shows 1 and 2.' },
    { name: 'Nothing but a question', in: { steps: [[4]] }, breaks: 'Beginning with the first meter without looking whether there is one. The XOR of nothing is 0.' },
    { name: 'A late meter', in: { steps: [[3], [4], [3], [1, 4], [4], [3], [4]] }, breaks: 'Counting ticks from before a meter came. Two ticks pass in an empty rack, and then this one shows 4, not 6.', catches: ['Gives a new meter the earlier ticks', 'Adds the tick to the check number'] },
    { name: 'Two carry together', in: { steps: [[1, 1], [1, 3], [3], [4]] }, breaks: 'Stopping where an even number of meters is left. Their turns cancel out at this place, but 2 and 4 still differ further up.', catches: ['Stops where the count is even'] },
    { name: 'Equal from now on', in: { steps: [[1, 4], [3], [1, 5], [4], [2, 5], [3], [4]] }, breaks: 'Treating a meter as new that came later and shows the same as an older one. They cancel out, until one of them leaves.', catches: ['Gives a new meter the earlier ticks', 'Hangs equal meters up only once', 'Takes away all meters with this reading'] },
    { name: 'All of them, then only one', in: { steps: [[1, 5], [1, 5], [1, 5], [2, 5], [4], [2, 5], [4]] }, breaks: 'Taking away every meter with this reading. After the first one leaves, two are still there, after the second one.', catches: ['Takes away all meters with this reading', 'Hangs equal meters up only once'] },
    { name: 'Gone and back again', in: { steps: [[1, 3], [1, 6], [3], [2, 4], [1, 4], [2, 7], [3], [4]] }, breaks: 'Leaving traces of a meter that is gone. 7 went away, and only the meter that went from 4 to 5 is left.' },
    { name: 'Into the 32nd place', in: { steps: [[1, 2147483647], [3], [4], [1, 2147483647], [4], [3], [4]] }, breaks: 'Numbers of 32 bits with a sign. 2,147,483,647 + 1 turns into −2,147,483,648 there.', catches: ['Keeps the sign of a 32-bit number'] },
    { name: 'Two thousand by chance', size: 2000, make: 'random', breaks: 'Any slip in the tree that only shows after many ticks and changes.', catches: ['Carries one place far only', 'Goes on in the wrong branch'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Reading all meters for each question, and slips that grow with each tick.', catches: ['each-meter'] },
    { name: 'Largest size, ticks and questions', size: 100000, make: (r, n) => ({ steps: [...r.ints(Math.floor(n / 2), 0, HEAVY).map((x) => [1, x]), ...Array.from({ length: n - Math.floor(n / 2) }, (_, i) => [3 + (i % 2)])] }), breaks: 'Reading the whole rack at each question: 25,000 questions with 50,000 meters.', catches: ['each-meter'] },
    { name: 'Largest size, always a long carry', size: 100000, make: (r, n) => { const m = Math.floor(n / 2); return { steps: [...Array.from({ length: m }, (_, i) => [1, HEAVY - i]), ...Array.from({ length: n - m }, (_, i) => [3 + (i % 2)])] } }, want: ({ steps }) => Array.from({ length: 25000 }, (_, t) => (upTo(HEAVY + t + 1) ^ upTo(HEAVY - 50000 + t + 1)) >>> 0), breaks: 'A short end that is taken for granted. Here one meter goes from thirty-one ones to a single one at each tick.', catches: ['each-meter', 'Keeps the sign of a 32-bit number'] },
    { name: 'Largest size, one reading for all', size: 100000, make: (r, n) => ({ steps: [...Array(Math.floor(n / 2) + 1).fill([1, HEAVY]), ...Array.from({ length: n - 1 - Math.floor(n / 2) }, (_, i) => [3 + (i % 2)])] }), want: () => Array.from({ length: 24999 }, (_, t) => HEAVY + t + 1), breaks: 'Counting in too small a type or only odd and even. There are 50,001 meters in each node on the way, and all of them carry at the first tick.' },
    { name: 'Largest size, hardly any questions', size: 100000, make: (r, n) => ({ steps: [...r.ints(n - 20, 0, HEAVY).map((x) => [1, x]), ...Array.from({ length: 20 }, (_, i) => [3 + (i % 2)])] }), breaks: 'A tree that needs too much room. Nearly 100,000 different readings with 32 places each are in it at once.' },
  ],
  random: (r, n) => {
    const size = n || r.int(3, 10), top = n ? HEAVY : r.pick([3, 7, 15]), steps = [], have = []
    let ticks = 0
    while (steps.length < size - 1) {
      const kind = n && steps.length < n / 2 ? 1 : r.pick([1, 1, 2, 3, 3, 4])
      if (kind === 2 && have.length) {
        const i = r.int(0, have.length - 1), x = have[i] + ticks
        if (x > HEAVY) continue
        have[i] = have.at(-1)
        have.pop()
        steps.push([2, x])
      } else if (kind > 2) { steps.push([kind]); ticks += kind === 3 ? 1 : 0 } else { const x = r.int(0, top); have.push(x - ticks); steps.push([1, x]) }
    }
    return { steps: [...steps, [4]] }
  },
  approaches: [{ code: { js: `
function checkNumbers(steps) {
  // node 0 stands for "nothing there", node 1 is the top
  const room = 2 + 32 * steps.filter(([kind]) => kind === 1).length;
  const zero = new Int32Array(room), one = new Int32Array(room);
  const many = new Int32Array(room);
  let check = 0, size = 2;                     //@ begin
  const answers = [];
  for (const [kind, x] of steps) {
    if (kind <= 2) {
      const change = kind === 1 ? 1 : -1;
      check = (check ^ x) >>> 0;               //@ meter
      let node = 1;
      many[1] += change;
      for (let place = 0; place < 32; place++) {
        const side = (x >>> place) & 1 ? one : zero;
        if (side[node] === 0) side[node] = size++;
        node = side[node];
        many[node] += change;                  //@ down
      }
    } else if (kind === 3) {
      let node = 1, worth = 1;
      while (many[node] > 0) {
        if (many[node] % 2 === 1) check = (check ^ worth) >>> 0;   //@ turn
        [zero[node], one[node]] = [one[node], zero[node]];   //@ swap
        node = zero[node];
        worth *= 2;
      }
    } else {
      answers.push(check);                     //@ ask
    }
  }
  return answers;                              //@ end
}
` } }],
}
