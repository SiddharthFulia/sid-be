// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysToTeamUp',
    takes: {
      guests: { type: 'int', label: 'Guests', min: 1, max: 1000, most: 6 },
      teams: { type: 'int', label: 'Teams', min: 1, max: 500, most: 6 },
    },
    gives: 'int',
  },
  examples: [
    { in: { guests: 4, teams: 2 }, out: 7, why: 'One guest sits alone and the others together: 4 ways. Or two and two: A with B, with C or with D, 3 ways.' },
    { in: { guests: 5, teams: 3 }, out: 25, why: 'Sizes 3, 1 and 1 give 10 ways, one for each three who sit together. Sizes 2, 2 and 1 give 15.' },
    { in: { guests: 5, teams: 4 }, out: 10, why: 'Exactly two guests share a team, and there are 10 such pairs.' },
    { in: { guests: 3, teams: 5 }, out: 0, why: 'Five teams need at least five guests.' },
  ],
  cases: [
    { name: 'One guest, one team', in: { guests: 1, teams: 1 } },
    { name: 'Everybody in one team', in: { guests: 6, teams: 1 } },
    { name: 'Everybody alone', in: { guests: 6, teams: 6 } },
    { name: 'One team too many', in: { guests: 4, teams: 5 } },
    { name: 'Two teams', in: { guests: 6, teams: 2 } },
    { name: 'One pair, the others alone', in: { guests: 7, teams: 6 } },
    { name: 'Ten guests, five teams', in: { guests: 10, teams: 5 } },
    { name: 'The first count with six digits', in: { guests: 11, teams: 4 } },
    { name: 'Eleven guests, five teams', in: { guests: 11, teams: 5 } },
    { name: 'The first count with seven digits', in: { guests: 12, teams: 5 } },
  ],
  large: [12, 1000],
  random: (r, n) => (n ? { guests: n, teams: r.int(Math.ceil(n / 8), Math.ceil(n / 4)) } : { guests: r.int(1, 6), teams: r.int(1, 6) }),
  worst: (n) => ({ guests: n, teams: Math.ceil(n / 2) }),
  approaches: [{ code: { js: `
function waysToTeamUp(guests, teams) {
  let before = Array(teams + 1).fill(0);
  before[0] = 1;                                     //@ start
  for (let g = 1; g <= guests; g++) {
    const now = Array(teams + 1).fill(0);
    for (let t = 1; t <= teams; t++) {
      const joins = t * before[t];                   //@ join
      const alone = before[t - 1];                   //@ alone
      now[t] = (joins + alone) % 100000;             //@ keep
    }
    before = now;
  }
  return before[teams];                              //@ end
}
` } }],
}
