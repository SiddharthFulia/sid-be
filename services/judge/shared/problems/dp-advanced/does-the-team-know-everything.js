// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (r, n, k) => { const list = range(0, n); for (let i = 0; i < k; i++) { const j = r.int(i, n - 1); [list[i], list[j]] = [list[j], list[i]] } return list.slice(0, k) }
export default {
  level: 'easy',
  sections: ['bits', 'hashing'],
  call: {
    name: 'completeGroups',
    takes: {
      songs: { type: 'int', label: 'Songs', min: 1, max: 30, most: 6 },
      knows: { type: 'int[][]', label: 'Songs each singer knows', min: 0, max: 29, least: 1, upTo: 500, most: 5 },
      groups: { type: 'int[][]', label: 'Singers in each group', min: 0, max: 499, least: 1, upTo: 2000, most: 5 },
    },
    gives: 'int[]',
    valid({ songs, knows, groups }) {
      if (knows.some((list) => list.some((song) => song >= songs))) return `Songs each singer knows: the songs go from 0 to ${songs - 1}.`
      if (groups.some((group) => group.some((singer) => singer >= knows.length))) return `Singers in each group: the singers go from 0 to ${knows.length - 1}.`
      if ([...knows, ...groups].some((list) => new Set(list).size < list.length)) return 'Nothing comes twice in one list.'
      if (groups.some((group) => group.length > 100)) return 'Singers in each group: at most 100 in one group.'
      return undefined
    },
  },
  examples: [
    { in: { songs: 4, knows: [[0, 2], [1, 3], [2, 3], [0, 1, 2]], groups: [[0, 2], [1, 0], [3], [2, 3]] }, out: [1, 3], why: 'In group 0 nobody knows song 1, and singer 3 alone does not know song 3. Groups 1 and 3 have all four songs. That both singers of group 3 know song 2 does no harm.' },
    { in: { songs: 2, knows: [[], [0, 1]], groups: [[0], [], [1, 0]] }, out: [2], why: 'Singer 0 knows nothing, and group 1 is empty. Singer 1 knows everything, so group 2 can sing it all.' },
    { in: { songs: 3, knows: [[0], [1]], groups: [[0, 1]] }, out: [], why: 'Nobody knows song 2, so no group can be complete.' },
  ],
  hidden: [
    { name: 'One song and one singer', in: { songs: 1, knows: [[0]], groups: [[], [0], []] }, breaks: 'Numbers that begin at 1. Song 0 and singer 0 exist.' },
    { name: 'They all know the same', in: { songs: 3, knows: [[0, 1], [1, 0], [0, 1]], groups: [[0, 1, 2], [2, 0]] }, breaks: 'Adding up how many songs each one knows. Six are more than three, but it is always the same two songs.', catches: ['Adds up how many songs they know'] },
    { name: 'Both know it', in: { songs: 2, knows: [[0], [0, 1], [1]], groups: [[0, 1], [1, 2], [0, 2], [0, 1, 2]] }, breaks: 'Adding the numbers of the singers instead of joining their bits. 1 + 3 is 4, and there the ticks are gone.', catches: ['Adds the numbers of the singers'] },
    { name: 'Only together', in: { songs: 5, knows: [[4], [3, 0], [2, 1]], groups: [[0, 1], [2, 1, 0], [2]] }, breaks: 'Looking for one singer who knows it all. Nobody does, but the three together do.', catches: ['Looks for one who knows it all'] },
    { name: 'A full group, then a small one', in: { songs: 3, knows: [[0, 1, 2], [1]], groups: [[0], [1], [], [1, 0]] }, breaks: 'Going on with the ticks of the group before. Each group begins with an empty sheet.', catches: ['Keeps the ticks of the group before'] },
    { name: 'The last of thirty songs', size: 30, make: (r, n) => { const songs = Math.min(30, n); return { songs, knows: range(0, songs).map((i) => [i]), groups: [range(0, songs - 1), range(0, songs), range(1, songs)] } }, breaks: 'A sheet that is too short, or a programme of 30 songs for which bit 29 is forgotten.', catches: ['Looks for one who knows it all', 'Keeps the ticks of the group before'] },
    { name: 'Most groups, each singer knows one song', size: 2000, make: (r, n) => { const singers = Math.min(500, n); return { songs: 30, knows: range(0, singers).map(() => [r.int(0, 29)]), groups: range(0, n).map(() => some(r, singers, Math.min(100, singers))) } }, breaks: 'Counting the songs. About a third of the groups have all thirty, the others miss one or two.', catches: ['Adds up how many songs they know', 'Adds the numbers of the singers'] },
    { name: 'Most groups, each one knows nearly all', size: 2000, make: 'worst', breaks: 'Going through the list of each singer anew in every group. That is still in time here, but one number for each singer saves nearly all of it.', catches: ['Adds the numbers of the singers', 'Keeps the ticks of the group before'] },
  ],
  random: (r) => { const songs = r.int(1, 4), singers = r.int(1, 4); return { songs, knows: range(0, singers).map(() => some(r, songs, r.int(0, Math.min(3, songs)))), groups: range(0, r.int(1, 4)).map(() => some(r, singers, r.int(0, singers))) } },
  worst: (n) => { const singers = Math.min(500, n); return { songs: 30, knows: range(0, singers).map((i) => range(0, 30).filter((song) => (song === 17 ? i % 100 === 50 % singers : (i + song) % 11))), groups: range(0, n).map((g) => range(0, Math.min(100, singers)).map((k) => (g * 37 + k * (g % 3 + 1)) % singers)).map((g) => [...new Set(g)]) } },
  approaches: [{ code: { js: `
function completeGroups(songs, knows, groups) {
  const masks = knows.map((known) => {
    let mask = 0;
    for (const song of known) mask |= 1 << song;
    return mask;                                   //@ mask
  });
  const full = 2 ** songs - 1, answer = [];        //@ full
  for (let g = 0; g < groups.length; g++) {
    let heard = 0;
    for (const singer of groups[g]) heard |= masks[singer];   //@ join
    if (heard === full) answer.push(g);            //@ good
  }
  return answer;                                   //@ end
}
` } }],
}
