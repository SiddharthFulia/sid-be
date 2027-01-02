// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
function sheet(rounds, pins) {
  const list = []
  for (let i = 0; list.length < rounds;) {
    const strike = pins[i] === 10, spare = !strike && pins[i] + pins[i + 1] === 10, long = strike ? 1 : 2, bonus = upTo(strike ? 2 : spare ? 1 : 0).map((k) => i + long + k)
    list.push({ from: i, to: i + long - 1, strike, spare, bonus }); i += long
  }
  return list
}
function game(r, rounds, kind) {
  const pins = []
  for (let k = 0; k < rounds; k++) {
    const what = kind(r, k), first = r.int(0, 9)
    if (what === 'strike') pins.push(10)
    else pins.push(first, what === 'spare' ? 10 - first : r.int(0, 9 - first))
  }
  const last = sheet(rounds, [...pins, 0, 0]).at(-1)
  if (last.strike) { const a = r.chance(0.4) ? 10 : r.int(0, 9); pins.push(a, a === 10 ? r.int(0, 10) : r.int(0, 10 - a)) }
  if (last.spare) pins.push(r.int(0, 10))
  return { rounds, pins }
}
const mixed = (r) => r.pick(['strike', 'strike', 'spare', 'spare', 'open'])
export default {
  level: 'easy',
  call: {
    name: 'totalPoints',
    takes: {
      rounds: { type: 'int', label: 'Rounds of the game', min: 1, max: 50000, most: 5 },
      pins: { type: 'int[]', label: 'Pins for each throw', min: 0, max: 10, least: 2, upTo: 100001, most: 10 },
    },
    gives: 'int',
    valid({ rounds, pins }) {
      let i = 0
      for (let k = 0; k < rounds; k++) {
        if (i >= pins.length) return 'There are not enough throws for so many rounds.'
        if (pins[i] === 10) { i++; continue }
        if (i + 1 >= pins.length) return 'The last round is not complete.'
        if (pins[i] + pins[i + 1] > 10) return 'Two throws of a round cannot bring down more than ten pins.'
        i += 2
      }
      const last = sheet(rounds, pins).at(-1)
      if (pins.length !== i + last.bonus.length) return 'After the last round there are two extra throws for a strike, one for a spare, and otherwise none.'
      if (last.strike && pins[i] < 10 && pins[i] + pins[i + 1] > 10) return 'The two extra throws cannot bring down more than ten pins, unless the first one takes all.'
      return undefined
    },
  },
  examples: [
    { in: { rounds: 4, pins: [10, 3, 7, 4, 2, 10, 5, 3] }, out: 58, why: 'Round 1 is a strike: 10 and a bonus of 3 + 7. Round 2 is a spare: 10 and a bonus of 4. Round 3 gives 4 + 2. Round 4 is a strike with two extra throws: 10 + 5 + 3. Together 20 + 14 + 6 + 18.' },
    { in: { rounds: 3, pins: [6, 2, 7, 3, 0, 10, 8] }, out: 36, why: 'The rounds give 8, 10 + 0 and 10 + 8. In round 3 all pins fell with the second throw. So that is a spare and not a strike, and there is one extra throw.' },
    { in: { rounds: 2, pins: [10, 10, 4, 6] }, out: 44, why: 'The first strike gets 10 + 4 as a bonus, the second one 4 + 6. The extra throws 4 and 6 bring down all pins together, but they are no round, so nothing more is added.' },
  ],
  hidden: [
    { name: 'One round without a bonus', in: { rounds: 1, pins: [4, 3] }, breaks: 'Looking for a bonus that is not there. After these two throws the list ends.' },
    { name: 'One round, three strikes', in: { rounds: 1, pins: [10, 10, 10] }, breaks: 'Counting the extra throws as rounds. Each of these tens counts once, and the game has 30 points.', catches: ['Counts the extra throws once more', 'Always goes on for ten rounds'] },
    { name: 'One round, a spare', in: { rounds: 1, pins: [2, 8, 10] }, breaks: 'Giving the extra throw a bonus because it takes all ten pins. It is a bonus itself and nothing else.', catches: ['Counts the extra throws once more'] },
    { name: 'Nothing, then all ten', in: { rounds: 3, pins: [0, 10, 3, 4, 5, 0] }, breaks: 'Taking each 10 in the list for a strike. Here it is the second throw, so only the 3 is added and not the 4.', catches: ['Takes 0 and then 10 for a strike', 'Gives a spare two throws as a bonus'] },
    { name: 'Ten across two rounds', in: { rounds: 3, pins: [3, 5, 5, 2, 8, 1] }, breaks: 'Looking for a spare in any two throws in a row. The two 5s, and the 2 and the 8, belong to different rounds.' },
    { name: 'Three strikes in a row', in: { rounds: 4, pins: [10, 10, 10, 2, 5] }, breaks: 'Taking the next round as the bonus of a strike. After a strike that round has only one throw, so the second one comes from the round after it.', catches: ['Takes only the next round as the bonus'] },
    { name: 'Nothing falls at all', in: { rounds: 5, pins: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, breaks: 'Stopping when a throw brings nothing. The answer is 0, but all five rounds were played.' },
    { name: 'Strikes and open rounds in turn', in: { rounds: 5, pins: [10, 4, 1, 10, 0, 9, 7, 1] }, breaks: 'Cutting the list into pairs. After the first strike all pairs would be shifted by one throw.', catches: ['Takes two throws for every round'] },
    { name: 'A usual game', in: { rounds: 10, pins: [8, 1, 10, 6, 4, 7, 0, 10, 10, 9, 0, 3, 7, 5, 4, 2, 8, 10] }, breaks: 'A slip that only shows when strikes and spares follow each other, or in the last round with its extra throw.', catches: ['Gives a spare two throws as a bonus', 'Counts the extra throws once more'] },
    { name: 'Twelve rounds', in: { rounds: 12, pins: [5, 3, 10, 1, 9, 0, 10, 10, 10, 0, 6, 8, 2, 9, 0, 10, 3, 3, 7, 1] }, breaks: 'Stopping after ten rounds, because that is how long a usual game is. Here two more follow.', catches: ['Always goes on for ten rounds', 'Takes 0 and then 10 for a strike'] },
    { name: 'Most rounds, strikes only', size: 50000, make: (r, n) => ({ rounds: n, pins: Array(n + 2).fill(10) }), want: ({ rounds }) => 30 * rounds, breaks: 'Taking the extra throws for two more strikes. Every round gives 30 points, and there are 50,000 of them.', catches: ['Takes only the next round as the bonus', 'Always goes on for ten rounds'] },
    { name: 'Most throws, spares only', size: 50000, make: (r, n) => ({ rounds: n, pins: [...upTo(2 * n).map((i) => (i % 2 ? 7 : 3)), 10] }), want: ({ rounds }) => 13 * rounds + 7, breaks: 'Forgetting that the last spare has another bonus than the others: 10 and not 3.', catches: ['Gives a spare two throws as a bonus'] },
    { name: 'Most rounds, by chance', size: 50000, make: 'random', breaks: 'Mistakes in any of the rules. So many rounds have every order of strikes, spares and open rounds.', catches: ['Takes two throws for every round', 'Takes 0 and then 10 for a strike'] },
  ],
  random: (r, n = r.int(1, 5)) => { const made = game(r, n, mixed); return n > 5 || made.pins.length <= 10 ? made : game(r, 3, mixed) },
  worst: (n) => ({ rounds: n, pins: [...upTo(2 * n).map((i) => (i % 2 ? 7 : 3)), 10] }),
  approaches: [{ code: { js: `
function totalPoints(rounds, pins) {
  let points = 0;                                //@ begin
  let now = 0, later = 0;                        //@ begin
  let played = 0, first = -1;                    //@ begin
  for (const fallen of pins) {
    const times = now + (played < rounds ? 1 : 0);   //@ count
    points += times * fallen;                    //@ count
    now = later;                                 //@ count
    later = 0;                                   //@ count
    if (played === rounds) continue;             //@ count
    if (first < 0 && fallen === 10) {
      now++;                                     //@ strike
      later++;                                   //@ strike
      played++;                                  //@ strike
    } else if (first < 0) {
      first = fallen;                            //@ first
    } else {
      if (first + fallen === 10) {               //@ second
        now++;                                   //@ spare
      }
      first = -1;                                //@ second
      played++;                                  //@ second
    }
  }
  return points;                                 //@ end
}
` } }],
}
