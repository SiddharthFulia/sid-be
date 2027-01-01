// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const seconds = (n) => (n === 1 ? '1 second' : `${n} seconds`)
export default {
  level: 'medium',
  call: {
    name: 'lampsAfter',
    takes: {
      lamps: { type: 'int[]', label: 'Lamps, 1 is on', min: 0, max: 1, least: 1, upTo: 12, most: 5 },
      seconds: { type: 'long', label: 'Seconds', min: 0, max: 1000000000000000, most: 60 },
    },
    gives: 'int[]',
  },
  examples: [
    { in: { lamps: [1, 0, 0, 0, 0], seconds: 20 }, out: [0, 0, 1, 0, 1], why: 'After one second only lamp 1 is on, after two seconds lamps 0 and 2. From second 1 on the row looks the same every 4 seconds, so second 20 looks like second 4.' },
    { in: { lamps: [0, 1, 1, 0], seconds: 10 }, out: [1, 1, 1, 1], why: 'All four on, then only the two at the ends, then the start again: a round of 3 seconds. After 9 of them it stands at the start, and one more second follows.' },
    { in: { lamps: [1, 1, 1], seconds: 50 }, out: [0, 0, 0], why: 'After one second the middle lamp is off, because both neighbours were on. Another second, and all are off. That never changes again.' },
  ],
  cases: [
    { name: 'No second has passed', in: { lamps: [1, 0, 1, 1], seconds: 0 } },
    { name: 'One lamp goes off', in: { lamps: [1], seconds: 1 } },
    { name: 'Two lamps in turn', in: { lamps: [1, 0], seconds: 7 } },
    { name: 'A row that never changes', in: { lamps: [1, 1, 0, 1, 1], seconds: 33 } },
    { name: 'Just before the circle begins', in: { lamps: [1, 0, 0, 0, 0, 0, 0], seconds: 6 } },
    { name: 'Four seconds, one round after the start', in: { lamps: [1, 1, 0, 0, 0], seconds: 4 } },
    { name: 'Eleven lamps, a way in of three', in: { lamps: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], seconds: 1000 } },
    { name: 'Twelve lamps, the longest round', in: { lamps: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], seconds: 5000 } },
  ],
  large: [1000, 1000000000000000],
  random(r, size) { return { lamps: r.ints(size ? r.int(9, 12) : r.int(1, 5), 0, 1), seconds: size ?? r.int(0, 60) } },
  worst: (n) => ({ lamps: range(0, 12).map((i) => (i ? 0 : 1)), seconds: n }),
  approaches: [{ code: { js: `
function lampsAfter(lamps, seconds) {
  let state = lamps, mark = lamps;               //@ begin
  let left = seconds, since = 0, wait = 1;       //@ begin
  while (left > 0) {
    state = step(state);                         //@ walk
    left--;
    since++;
    if (state.every((x, i) => x === mark[i])) {
      left %= since;                             //@ same
    } else if (since === wait) {
      mark = state;                              //@ move
      since = 0;                                 //@ move
      wait *= 2;                                 //@ move
    }
  }
  return state;                                  //@ end
}

function step(lamps) {
  return lamps.map((_, i) => (lamps[i - 1] ?? 0) ^ (lamps[i + 1] ?? 0));
}
` } }],
}
