// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'hard',
  sections: ['geometry'],
  call: {
    name: 'smallestPhoto',
    takes: { boats: { type: 'int[][]', label: 'Boats: x, y, east, north', min: -10000, max: 10000, least: 1, upTo: 20000, most: 6 } },
    gives: 'double',
    valid: ({ boats }) => (boats.some((b) => b.length !== 4) ? 'Boats: each one needs four numbers, x, y, and how far it moves to the east and to the north.' : undefined),
  },
  examples: [
    { in: { boats: [[6, 6, 1, -1], [1, 0, 1, 0], [11, 4, -2, -1], [8, 4, 0, 1]] }, out: 5.5, why: 'After one and a half hours the boats are at (7.5, 4.5), (2.5, 0), (8, 2.5) and (8, 5.5). From west to east and from south to north that is 5.5 each. Earlier they lie further apart from west to east, later from south to north.' },
    { in: { boats: [[0, 0, -1, 0], [3, 7, 2, 0]] }, out: 7, why: 'These two move away from each other, but at first the 7 metres from south to north are longer. So the photo is smallest at any time up to 1 hour and 20 minutes.' },
    { in: { boats: [[-4, 2, 1, -3], [6, -28, -1, 3]] }, out: 0, why: 'After 5 hours both are at the same place, 1 metre east and 13 metres south of the buoy.' },
  ],
  hidden: [
    { name: 'A single boat', in: { boats: [[5, -9, 3, 8]] }, breaks: 'Expecting two boats. One alone needs no room at any time.' },
    { name: 'All boats stand still', in: { boats: [[-6, 2, 0, 0], [7, 5, 0, 0], [1, -3, 0, 0]] }, breaks: 'Dividing by the difference of two speeds. It is 0 here, and the photo is the same for ever.' },
    { name: 'They sail apart from the start', in: { boats: [[0, 0, -2, -1], [4, 3, 1, 2], [2, 1, 0, -3]] }, breaks: 'Going back in time. An hour ago they were closer, but the photo can only be taken now or later.', catches: ['Goes back in time'] },
    { name: 'Never closer than now', in: { boats: [[8, 1, 5, 0], [2, 1, -5, 0], [5, 3, 0, 0]] }, breaks: 'Beginning to search after the first hour, or before the beginning.', catches: ['Goes back in time'] },
    { name: 'Others take over', in: { boats: [[0, 0, 3, 0], [20, 0, -3, 0], [5, 0, -1, 0], [12, 0, 2, 0]] }, breaks: 'Watching only the two that are outermost at the beginning. They meet, and by then others are far outside.', catches: ['Watches only the outermost boats of the start', 'Compares with the end of the search'] },
    { name: 'Narrow at one time, low at another', in: { boats: [[0, 8, 1, -2], [7, 6, -1, 0], [7, 9, -1, 2]] }, breaks: 'Taking the smallest width and the smallest height. They do not come at the same moment.', catches: ['Takes the best width and the best height'] },
    { name: 'Two that pass far apart', in: { boats: [[2, 9, 1, -1], [1, 0, -1, 1]] }, breaks: 'Taking the smallest width and the smallest height. At first they are close from west to east, later from south to north.', catches: ['Takes the best width and the best height'] },
    { name: 'A flat bottom', in: { boats: [[0, 0, 1, 0], [9, 4, -1, 0], [0, 4, 1, 0]] }, breaks: 'A search that stops as soon as two moments are equally good. From hour 2.5 on the photo stays at 4 for some time.' },
    { name: 'Slowest and farthest', in: { boats: [[-10000, 0, 0, 0], [10000, 0, -1, 0]] }, breaks: 'Ending the search too early. The two meet after 20,000 hours, and it can’t take any longer than that.', catches: ['Searches the first 1,000 hours only'] },
    { name: 'Three that take their time', in: { boats: [[0, -4000, 0, 1], [3, 5000, 0, -1], [1, 300, 0, 0]] }, breaks: 'Ending the search too early. It is 4,500 hours until two of them have come together, and then the third is 200 metres away.', catches: ['Searches the first 1,000 hours only'] },
    { name: 'A matter of seconds', in: { boats: [[-3, 0, 10000, 0], [4, 1, -9999, 0], [0, 2, 1, 10000]] }, breaks: 'Stopping when the moment is known to a thousandth of an hour. At this speed that is 20 metres.', catches: ['Stops at a thousandth of an hour', 'Looks only at full hours'] },
    { name: 'Largest size, by chance', size: 20000, make: 'random', breaks: 'Looking at every moment at which two boats are level. There are about 200 million.', catches: ['every-change'] },
    { name: 'Largest size, slow boats from afar', size: 20000, make: (r, n) => ({ boats: r.list(n, (i) => (i % 2 ? [r.int(-10000, -9000), r.int(-50, 50), 1, 0] : [r.int(9000, 10000), r.int(-50, 50), -1, 0])) }), breaks: 'Ending the search too early. Two fleets meet after about 9,500 hours.', catches: ['every-change', 'Searches the first 1,000 hours only'] },
    { name: 'Largest size, others take over', size: 20000, make: 'worst', breaks: 'Following only the boats that are outermost now. Here many of them take turns, one after the other.', catches: ['every-change', 'Watches only the outermost boats of the start'] },
    { name: 'A large fleet with one speed', size: 1500, make: (r, n) => ({ boats: r.list(n, () => [r.int(-10000, 10000), r.int(-8000, 8000), 7000, -10000]) }), want: ({ boats }) => Math.max(...boats.map((b) => b[0])) - Math.min(...boats.map((b) => b[0])), breaks: 'Losing decimals on large numbers. After thousands of hours all are far away, but the distances between them stay.' },
  ],
  random(r, n) {
    if (n > 8) return { boats: r.list(n, () => [r.int(-10000, 10000), r.int(-10000, 10000), r.int(-10000, 10000), r.int(-10000, 10000)]) }
    const wide = r.pick([5, 12, 30]), fast = r.pick([1, 3, 8])
    return { boats: r.list(n ?? r.int(1, 6), () => [r.int(-wide, wide), r.int(-wide, wide), r.int(-fast, fast), r.int(-fast, fast)]) }
  },
  worst(n) { return { boats: range(0, n).map((i) => { const v = 10000 - Math.floor((i * 10000) / Math.max(1, n - 1)), x = Math.round(2 * v - (v * v) / 10000); return i % 2 ? [x, (i * 37) % 200, -v, 0] : [-x, (i * 41) % 200, v, 0] }) } },
  approaches: [{ code: { js: `
function smallestPhoto(boats) {
  let lo = 0, hi = look(boats, 0)[0];                 //@ begin
  for (let round = 0; round < 60; round++) {
    const guess = (lo + hi) / 2;                      //@ guess
    if (look(boats, guess)[1] < 0) lo = guess;        //@ later
    else hi = guess;                                  //@ sooner
  }
  return look(boats, hi)[0];                          //@ done
}

function look(boats, t) {
  let side = -1, change = 0;
  for (let k = 0; k < 2; k++) {
    let first = Infinity, last = -Infinity, slow = 0, fast = 0;
    for (const boat of boats) {
      const at = boat[k] + boat[k + 2] * t;
      if (at < first) { first = at; slow = boat[k + 2]; }
      if (at > last) { last = at; fast = boat[k + 2]; }
    }
    if (last - first > side) { side = last - first; change = fast - slow; }
  }
  return [side, change];
}
` } }],
}
