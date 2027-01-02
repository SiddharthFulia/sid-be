// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const answerOf = ({ hours, start, steps }) => { const h = BigInt(hours); return Number((((BigInt(start) - 1n + BigInt(steps)) % h) + h) % h) + 1 }
export default {
  level: 'easy',
  call: {
    name: 'handAfter',
    takes: {
      hours: { type: 'int', label: 'Hours on the dial', min: 1, max: 1000000000, most: 10 },
      start: { type: 'int', label: 'The hand stands at', min: 1, max: 1000000000, most: 10 },
      steps: { type: 'long', label: 'Hours to wind', min: -1000000000000000, max: 1000000000000000, most: 60 },
    },
    gives: 'int',
    valid: ({ hours, start }) => (start <= hours ? undefined : `The dial ends with ${hours}, so the hand cannot stand at ${start}.`),
  },
  examples: [
    { in: { hours: 8, start: 3, steps: -13 }, out: 6, why: 'Two hours back stands the 1, and the third one leads to the 8. Eight more are a whole round, and two more end at 6.' },
    { in: { hours: 5, start: 2, steps: 8 }, out: 5, why: 'Five hours lead around once, back to the 2. The other three go on to 5. There is no 0 on the dial.' },
    { in: { hours: 7, start: 6, steps: -4 }, out: 2, why: 'The hand goes over 5, 4 and 3 to 2 and never passes the 1.' },
  ],
  hidden: [
    { name: 'A single hour', in: { hours: 1, start: 1, steps: -7 }, breaks: 'Adding a round to every remainder when it goes back. Here the remainder is 0 already, and the answer would be 2.', catches: ['Adds a round whenever it goes back'] },
    { name: 'Nobody winds it', in: { hours: 9, start: 9, steps: 0 }, breaks: 'Taking `start + steps` by the number of hours. 9 % 9 is 0, and this dial has no 0.', catches: ['Counts the hours from 0'] },
    { name: 'One hour before the first', in: { hours: 6, start: 1, steps: -1 }, breaks: 'Returning the remainder as the language gives it. In most of them it is negative here, and the answer becomes 0.', catches: ['Leaves a negative remainder as it is', 'Counts the hours from 0'] },
    { name: 'Back, but not over the top', in: { hours: 10, start: 7, steps: -4 }, breaks: 'Adding a round because `steps` is negative. The hand stays on the same round, and the answer would be 13.', catches: ['Adds a round whenever it goes back'] },
    { name: 'Exactly three rounds back', in: { hours: 4, start: 1, steps: -12 }, breaks: 'Correcting by a single round. The hand has passed the top three times.', catches: ['Corrects by one round only', 'Adds a round whenever it goes back'] },
    { name: 'From the last number on', in: { hours: 7, start: 7, steps: 22 }, breaks: 'Taking away `hours` once when the sum gets too large. 29 is four rounds and a 1.', catches: ['Corrects by one round only'] },
    { name: 'The largest dial', in: { hours: 1000000000, start: 1000000000, steps: 3 }, breaks: 'Forgetting that behind the last number comes the 1. No dial has a number above a billion.' },
    { name: 'Fifty billion hours ahead', size: 50000000000, make: (r, n) => ({ hours: 10, start: 4, steps: n }), want: answerOf, breaks: 'Keeping the steps in 32 bits. Fifty billion becomes a negative number there, and the hand turns back.', catches: ['hour-by-hour', 'Keeps the steps in 32 bits', 'Corrects by one round only'] },
    { name: 'As far back as it goes', size: 1000000000000000, make: (r, n) => ({ hours: 999999937, start: 5, steps: -n }), want: answerOf, breaks: 'Going back hour by hour. A quadrillion steps take days, and the remainder is negative too.', catches: ['hour-by-hour', 'Leaves a negative remainder as it is', 'Keeps the steps in 32 bits'] },
    { name: 'As far ahead as it goes', size: 1000000000000000, make: (r, n) => ({ hours: 999999999, start: 999999999, steps: n }), want: answerOf, breaks: 'Walking ahead hour by hour, and cutting the number of steps to 32 bits.', catches: ['hour-by-hour', 'Keeps the steps in 32 bits'] },
    { name: 'Far away, by chance', size: 1000000000000000, make: 'random', want: answerOf, breaks: 'Whatever is only right for a few rounds, such as adding or taking away one of them.', catches: ['hour-by-hour', 'Corrects by one round only', 'Keeps the steps in 32 bits'] },
  ],
  random: (r, n) => {
    const hours = n ? r.int(2, 1000000000) : r.int(1, 9), start = r.int(1, hours)
    return { hours, start, steps: n ? (r.chance(0.5) ? 1 : -1) * r.int(Math.ceil(n / 2), n) : r.int(-30, 30) }
  },
  worst: (n) => ({ hours: 12, start: 5, steps: -n }),
  approaches: [{ code: { js: `
function handAfter(hours, start, steps) {
  let place = start - 1;                           //@ first
  place += steps;                                  //@ wind
  const rest = (place % hours + hours) % hours;    //@ rest
  return rest + 1;                                 //@ end
}
` } }],
}
