// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['games'],
  call: {
    name: 'makePlan',
    takes: { players: { type: 'int', label: 'Players', min: 2, max: 500, most: 8 } },
    gives: 'int[][]',
  },
  same(got, want, { players }) {
    const evenings = players - 1 + (players % 2)
    if (!Array.isArray(got) || got.length !== evenings) return false
    const met = new Uint8Array(players * players)
    let matches = 0
    for (const row of got) {
      if (!Array.isArray(row) || row.length !== players) return false
      for (let p = 0; p < players; p++) {
        const q = row[p]
        if (q === -1) continue
        if (!Number.isInteger(q) || q < 0 || q >= players || q === p || row[q] !== p || met[p * players + q]) return false
        met[p * players + q] = 1
        matches++
      }
    }
    return matches === players * (players - 1)
  },
  examples: [
    { in: { players: 6 }, out: [[5, 4, 3, 2, 1, 0], [1, 0, 4, 5, 2, 3], [2, 5, 0, 4, 3, 1], [3, 2, 1, 0, 5, 4], [4, 3, 5, 1, 0, 2]], why: 'Three matches each evening, and everybody has five opponents. So it cannot be done in fewer than five evenings. Each column holds all numbers but its own.' },
    { in: { players: 3 }, out: [[-1, 2, 1], [1, 0, -1], [2, -1, 0]], why: 'With three players only one match is possible in an evening, and one player has to watch. Three matches need three evenings.' },
    { in: { players: 2 }, out: [[1, 0]], why: 'One match, one evening.' },
  ],
  hidden: [
    { name: 'Four players', in: { players: 4 }, breaks: 'Moving everybody at the table, so that nobody stays. Then the same two meet again after two evenings.', catches: ['Nobody stays at the table', 'Needs as many evenings as players'] },
    { name: 'Five players', in: { players: 5 }, breaks: 'Forgetting who has the evening off. With five players only two matches are possible, and it takes five evenings.', catches: ['Stays at the table with an odd number too', 'Writes 0 for an evening off'] },
    { name: 'Seven players', in: { players: 7 }, breaks: 'Calling the one who does not exist by its number. There is no player 7, so -1 belongs there.', catches: ['Writes the number of somebody who does not exist'] },
    { name: 'Eight players', in: { players: 8 }, breaks: 'One evening more than needed. In each of the seven evenings everybody has to play.', catches: ['Needs as many evenings as players', 'The last player never plays'] },
    { name: 'Ten players', in: { players: 10 }, breaks: 'Always taking the first two who are free and have not met. In the end some are left who have met already.', catches: ['Takes the first free pair and never goes back'] },
    { name: 'Eleven players', in: { players: 11 }, breaks: 'Believing that an odd number is easier. Everybody has one evening off, and never two at once.', catches: ['Takes the first free pair and never goes back', 'Stays at the table with an odd number too'] },
    { name: 'Fourteen players', in: { players: 14 }, breaks: 'Going back only one match. Here the trial has to take back more than a thousand matches.', catches: ['Nobody stays at the table', 'Takes the first free pair and never goes back'] },
    { name: 'One hundred players', size: 100, make: (r, n) => ({ players: n }), breaks: 'Trying and going back. Already with one hundred players this does not come to an end.', catches: ['try-and-go-back', 'Needs as many evenings as players'] },
    { name: 'Largest size', size: 500, make: (r, n) => ({ players: n }), breaks: 'Trying and going back, or looking through the whole plan for each match to see who has met.', catches: ['try-and-go-back', 'Nobody stays at the table', 'The last player never plays'] },
    { name: 'Largest odd size', size: 499, make: (r, n) => ({ players: n }), breaks: 'Mixing up the numbers when one is missing. There are 499 evenings, and each player has one of them off.', catches: ['try-and-go-back', 'Stays at the table with an odd number too', 'Writes the number of somebody who does not exist'] },
  ],
  random: (r, n) => ({ players: n ?? r.int(2, 8) }),
  worst: (n) => ({ players: n }),
  approaches: [{ code: { js: `
function makePlan(players) {
  const m = players % 2 === 1 ? players : players - 1; //@ rule
  const plan = [];
  for (let e = 0; e < m; e++) {
    const row = Array(players).fill(-1);
    for (let a = 0; a < m; a++) {
      const b = (e - a + m) % m;               //@ other itself
      if (b !== a) {
        row[a] = b;                            //@ other
      } else if (players > m) {
        row[a] = m;                            //@ guest
        row[m] = a;                            //@ guest
      }
    }
    plan.push(row);
  }
  return plan;                                 //@ end
}
` } }],
}
