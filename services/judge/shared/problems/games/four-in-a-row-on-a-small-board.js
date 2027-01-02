// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const WAYS = [[1, 0], [0, 1], [1, 1], [1, -1]]
const fill = (tubes, played) => { const rack = Array.from({ length: tubes }, () => []); played.forEach((c, i) => rack[c].push((played.length - i) % 2 ? 'x' : 'o')); return rack }
function lineAt(rack, c, need) {
  const r = rack[c].length - 1, who = rack[c][r]
  for (const [dc, dr] of WAYS) {
    const run = [[c, r]]
    for (const s of [1, -1]) for (let k = 1; rack[c + s * k * dc]?.[r + s * k * dr] === who; k++) run.push([c + s * k * dc, r + s * k * dr])
    if (run.length >= need) return run
  }
  return null
}
function begun(r, tubes, height, need, marbles) {
  const played = []
  while (played.length < marbles) {
    const fits = Array.from({ length: tubes }, (_, c) => c).filter((c) => played.filter((x) => x === c).length < height && !lineAt(fill(tubes, [...played, c]), c, need))
    if (!fits.length) break
    played.push(r.pick(fits))
  }
  return { tubes, height, need, played }
}
function fresh(n, tubes, height) { while (tubes * height > Math.max(6, n)) { if (tubes > 3) tubes--; else height-- } return { tubes, height, need: 4, played: [] } }
export default {
  level: 'hard',
  sections: ['bits', 'backtracking'],
  call: {
    name: 'bestDrop',
    takes: {
      tubes: { type: 'int', label: 'Tubes', min: 2, max: 5, most: 5 },
      height: { type: 'int', label: 'Marbles that fit into a tube', min: 2, max: 5, most: 5 },
      need: { type: 'int', label: 'Marbles in a line to win', min: 3, max: 4, most: 4 },
      played: { type: 'int[]', label: 'Tubes used so far, in order', least: 0, upTo: 15, min: 0, max: 4, most: 15 },
    },
    gives: 'int[]',
    valid({ tubes, height, need, played }) {
      if (tubes * height > 16) return 'The rack may have at most 16 places.'
      if (played.length >= tubes * height) return 'At least one place has to be free.'
      const rack = Array.from({ length: tubes }, () => [])
      for (const [i, c] of played.entries()) {
        if (c >= tubes) return `There is no tube ${c}.`
        if (rack[c].length === height) return `Tube ${c} is used more often than it has room.`
        rack[c].push(i % 2 ? 'x' : 'o')
        if (lineAt(rack, c, need)) return 'Somebody has won already.'
      }
    },
  },
  examples: [
    { in: { tubes: 4, height: 3, need: 3, played: [3, 2, 0, 3, 3, 0] }, out: [1, 2], why: 'In tube 2 your marble lies between your top one in tube 3 and the bottom of tube 1. Your grandmother has to close tube 1 there, and then a second marble in tube 2 makes two threats one above the other.' },
    { in: { tubes: 5, height: 2, need: 3, played: [2] }, out: [0, 1], why: 'She has begun in the middle. Right beside her marble you can hold the draw, in tube 1 or in tube 3. Further away she gets two next to each other with both ends open.' },
    { in: { tubes: 4, height: 3, need: 3, played: [1] }, out: [-1, 0], why: 'After her first marble in tube 1 you lose whatever you do. So all tubes are equally good, and 0 is the smallest number.' },
  ],
  hidden: [
    { name: 'The last place', in: { tubes: 4, height: 4, need: 4, played: [2, 0, 2, 3, 3, 2, 0, 2, 0, 0, 1, 3, 3, 1, 1] }, breaks: 'Calling a full rack lost for whoever would be next. The last marble closes no line, so it is a draw.', catches: ['Takes a full rack as lost'] },
    { name: 'Nothing but draws', in: { tubes: 2, height: 2, need: 3, played: [] }, breaks: 'Looking for a winner in a rack that has no room for a line. Each tube is a draw, and 0 comes first.', catches: ['Takes the last of several best tubes'] },
    { name: 'From the top of one tube to the next', in: { tubes: 2, height: 4, need: 3, played: [0, 1, 0] }, breaks: 'Numbering the places without a gap. Then the top of tube 0 and the bottom of tube 1 look like neighbours.', catches: ['Leaves no gap between the tubes'] },
    { name: 'Win at once, but not in the first tube', in: { tubes: 5, height: 2, need: 3, played: [2, 2, 3, 1] }, breaks: 'Stopping at the first tube that does not lose. Tube 4 wins with this very marble.', catches: ['Takes the first tube that does not lose'] },
    { name: 'A line that rises to the right', in: { tubes: 3, height: 3, need: 3, played: [1, 1, 2, 0, 2] }, breaks: 'Looking only across and upwards. In tube 2 your marble closes a slanting line.', catches: ['Forgets the slanting lines'] },
    { name: 'A line that falls to the right', in: { tubes: 3, height: 3, need: 3, played: [1, 2, 0, 1, 0] }, breaks: 'Looking for slanting lines in one direction only. Here your marble on top of tube 0 closes one that goes down.', catches: ['Forgets the slanting lines'] },
    { name: 'The same places, other colours', in: { tubes: 3, height: 5, need: 3, played: [1, 0, 1, 2, 2, 0] }, breaks: 'Keeping the result only for the places that are taken. Whose marbles lie there decides as well.', catches: ['Keeps only which places are taken'] },
    { name: 'Wait until she has to help you', in: { tubes: 5, height: 3, need: 4, played: [1, 1, 1, 3, 4, 3, 3, 2, 4] }, breaks: 'Looking only one or two marbles ahead. After tube 2 the other places run out one by one, until she has to fill the one below your line.', catches: ['Looks only two marbles ahead'] },
    { name: 'One tube holds, the next one wins', in: { tubes: 3, height: 4, need: 3, played: [1, 2, 2, 1] }, breaks: 'Being content with a draw. Tube 0 loses, tube 1 holds, and tube 2 wins, though not before your fourth marble.', catches: ['Takes the first tube that does not lose'] },
    { name: 'Nine marbles lie, seven places are free', in: { tubes: 4, height: 4, need: 4, played: [2, 0, 0, 3, 0, 0, 2, 2, 3] }, breaks: 'Taking a tube that only holds the draw. Tube 3 does, but tube 2 wins.', catches: ['Looks only two marbles ahead'] },
    { name: 'Every tube loses', in: { tubes: 4, height: 3, need: 3, played: [0] }, breaks: 'Returning no tube when nothing helps. All four lose, so the answer is the first.', catches: ['Takes the last of several best tubes'] },
    { name: 'Only the middle wins', in: { tubes: 5, height: 3, need: 3, played: [0] }, breaks: 'Blocking beside her marble as if it were a threat. Only tube 2 wins, all the others lose.', catches: ['Looks only two marbles ahead'] },
    { name: 'Empty rack, five tubes of three', size: 15, make: (r, n) => fresh(n, 5, 3), want: () => [0, 0], breaks: 'Playing every order of the marbles to the end. That makes more than 200 million turns, and only some 140,000 pictures.', catches: ['play-every-game'] },
    { name: 'Empty rack, four tubes of four', size: 16, make: (r, n) => fresh(n, 4, 4), want: () => [0, 0], breaks: 'Playing every order of the marbles to the end. Some 46 million turns are needed here.', near: ['play-every-game'] },
    { name: 'Empty rack, three tubes of five', size: 15, make: (r, n) => fresh(n, 3, 5), breaks: 'Shifting by the wrong number when the tubes are higher than the rack is wide.', near: ['play-every-game'] },
  ],
  random: (r, n) => {
    if (n) return fresh(Math.min(16, n), 4, 4)
    const tubes = r.int(2, 5), height = r.int(2, Math.min(5, Math.floor(16 / tubes))), all = tubes * height
    return begun(r, tubes, height, r.chance(0.75) ? 3 : 4, Math.max(0, all - r.int(1, 9)))
  },
  worst: (n) => fresh(Math.min(16, Math.max(6, n)), 5, 3),
  approaches: [{ code: { js: `
function bestDrop(tubes, height, need, played) {
  const up = height + 1, known = new Map();           // one unused bit above each tube
  const floor = Array.from({ length: tubes }, (_, c) => 1 << (c * up));   //@ bits
  const space = floor.map((f) => f * ((1 << height) - 1));
  const drop = (all, c) => (all + floor[c]) & space[c];   // 0 if the tube is full
  function line(mine) {
    return [1, up, up - 1, up + 1].some((d) => {
      let run = mine;
      for (let i = 1; i < need; i++) run &= mine >> (d * i);   //@ line
      return run > 0;
    });
  }
  function value(me, you) {                           // for whoever has the turn
    if (line(you)) return -1;
    const key = me * 2 ** 20 + you;
    if (known.has(key)) return known.get(key);        //@ known
    let best = -2;
    for (let c = 0; c < tubes && best < 1; c++) {
      const one = drop(me | you, c);
      if (one) best = Math.max(best, 0 - value(you, me | one));
    }
    if (best === -2) best = 0;                        // no room left, nobody has won
    known.set(key, best);
    return best;
  }
  let me = 0, you = 0;
  for (const c of played) {
    [me, you] = [you, me | drop(me | you, c)];        //@ place
  }
  let answer = [-2, -1];
  for (let c = 0; c < tubes; c++) {
    const one = drop(me | you, c);
    if (!one) continue;
    const result = 0 - value(you, me | one);          //@ try
    if (result > answer[0]) answer = [result, c];     //@ better
  }
  return answer;                                      //@ done
}
` } }],
}
