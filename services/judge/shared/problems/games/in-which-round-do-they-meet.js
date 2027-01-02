// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const powerUpTo = (n) => 2 ** Math.max(1, Math.floor(Math.log2(n) + 1e-9))
export default {
  level: 'easy',
  sections: ['bits', 'binary-trees'],
  call: {
    name: 'meetingRound',
    takes: {
      players: { type: 'long', label: 'Players in the cup', min: 2, max: 1125899906842624, most: 16 },
      first: { type: 'long', label: 'Number of one sister', min: 1, max: 1125899906842624, most: 16 },
      second: { type: 'long', label: 'Number of the other one', min: 1, max: 1125899906842624, most: 16 },
    },
    gives: 'int',
    valid: ({ players, first, second }) => (2 ** Math.round(Math.log2(players)) !== players ? 'The number of players has to be a power of two.' : first > players || second > players ? 'There is no player with such a large number.' : first === second ? 'The sisters have two different numbers.' : undefined),
  },
  examples: [
    { in: { players: 8, first: 5, second: 4 }, out: 3, why: 'They stand next to each other in the list, but 4 plays against 3 and 5 against 6. The sisters are in different halves of the cup, so they only meet in the final, and that is round 3.' },
    { in: { players: 8, first: 5, second: 8 }, out: 2, why: 'In round 1 they beat 6 and 7. After that they are the third and the fourth of those who are left, and these two play against each other.' },
    { in: { players: 2, first: 2, second: 1 }, out: 1, why: 'There is only one match in this cup.' },
  ],
  hidden: [
    { name: 'The smallest cup', in: { players: 2, first: 1, second: 2 }, breaks: 'Counting the rounds from 0. The first round is 1, and there is no other one here.' },
    { name: 'Neighbours, but not a pair', in: { players: 4, first: 2, second: 3 }, breaks: 'Believing that neighbours in the list meet at once. 2 plays against 1, and 3 plays against 4.', catches: ['Goes by the distance in the list', 'Forgets that the list begins with 1', 'Stops when they are neighbours'] },
    { name: 'The end of the list', in: { players: 8, first: 8, second: 7 }, breaks: 'Halving 8 and 7 and rounding down. That gives 4 and 3, although the two share the last match of round 1.', catches: ['Forgets that the list begins with 1'] },
    { name: 'Both in the left half', in: { players: 16, first: 1, second: 4 }, breaks: 'Assuming that the strongest two always meet in the final. Both begin in the same quarter here.', catches: ['Always says the final'] },
    { name: 'Three places apart', in: { players: 8, first: 2, second: 5 }, breaks: 'Going by the distance. Players 1 and 4 are three places apart as well and meet in round 2, but 2 and 5 only in round 3.', catches: ['Goes by the distance in the list'] },
    { name: 'Across a border', in: { players: 16, first: 11, second: 6 }, breaks: 'Going by the distance of 5, which would mean round 3. The border between the halves lies between them.', catches: ['Goes by the distance in the list', 'Stops when they are neighbours'] },
    { name: 'A cup with 1,024 players', size: 1024, make: 'random', breaks: 'A rule that was only tried out with four or eight players.' },
    { name: 'The largest cup, both ends', size: 1125899906842624, make: (r, n) => ({ players: powerUpTo(n), first: 1, second: powerUpTo(n) }), want: () => 50, breaks: 'Writing down all players. There are more than a million times a billion of them.', catches: ['play-the-whole-cup', 'Uses operators that only know 32 bits'] },
    { name: 'The largest cup, around the middle', size: 1125899906842624, make: (r, n) => ({ players: powerUpTo(n), first: powerUpTo(n) / 2 + 1, second: powerUpTo(n) / 2 }), want: () => 50, breaks: 'Numbers cut down to 32 bits. The two differ in every one of 50 bits if you count from 0.', catches: ['play-the-whole-cup', 'Uses operators that only know 32 bits', 'Goes by the distance in the list'] },
    { name: 'The largest cup, a small corner', size: 1125899906842624, make: (r, n) => ({ players: powerUpTo(n), first: powerUpTo(n) - 3, second: powerUpTo(n) }), want: () => 2, breaks: 'Assuming that such a large cup must bring them together late. They stand at the very end and meet in round 2.', catches: ['play-the-whole-cup', 'Always says the final'] },
    { name: 'A large cup, somewhere', size: 1125899906842624, make: 'random', want: ({ first, second }) => { let [a, b, round] = [BigInt(first) - 1n, BigInt(second) - 1n, 0]; for (let x = a ^ b; x; x >>= 1n) round++; return round }, breaks: 'A mistake that only shows with numbers of 15 digits.', catches: ['play-the-whole-cup', 'Uses operators that only know 32 bits'] },
  ],
  random: (r, n = r.pick([2, 4, 8, 16, 16])) => { const players = powerUpTo(n), first = r.int(1, players), step = r.int(1, players - 1); return { players, first, second: ((first - 1 + step) % players) + 1 } },
  worst: (n) => ({ players: powerUpTo(n), first: 1, second: powerUpTo(n) }),
  approaches: [{ code: { js: `
function meetingRound(players, first, second) {
  let round = 0;                                     //@ begin
  while (first !== second) {
    first = Math.ceil(first / 2);                    //@ halve
    second = Math.ceil(second / 2);                  //@ halve
    round++;                                         //@ halve
  }
  return round;                                      //@ end
}
` } }],
}
