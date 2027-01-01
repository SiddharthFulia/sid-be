// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  call: {
    name: 'longestRides',
    takes: { joinsAt: { type: 'int[]', label: 'Joins station', min: -1, max: 19998, least: 1, upTo: 20000, most: 9 } },
    gives: 'int[]',
    valid({ joinsAt }) {
      if (joinsAt[0] !== -1) return 'Station 0 is the first one and joins none, so the list begins with −1.'
      const wrong = joinsAt.findIndex((p, i) => i > 0 && (p < 0 || p >= i))
      if (wrong > 0) return `Station ${wrong} has to join a station that is open already: a number from 0 to ${wrong - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { joinsAt: [-1, 0, 1, 1, 3, 2, 0, 6, 1] }, out: [0, 1, 2, 2, 3, 4, 4, 5, 5], why: 'When station 5 opens beside station 2, you can ride 5, 2, 1, 3, 4: that is 4 tracks. Station 6 makes no ride longer, so the number stays 4. In the end the longest ride has 5 tracks, for example from station 4 to station 7.' },
    { in: { joinsAt: [-1, 0, 1, 2, 3] }, out: [0, 1, 2, 3, 4], why: 'Each new station is joined to the last one. The line grows at its end, and the longest ride grows by 1 each time.' },
    { in: { joinsAt: [-1, 0, 0, 0, 0] }, out: [0, 1, 2, 2, 2], why: 'All stations are joined to station 0. From one of them to another it is always 2 tracks, no matter how many open.' },
  ],
  cases: [
    { name: 'Only station 0', in: { joinsAt: [-1] } },
    { name: 'Two stations', in: { joinsAt: [-1, 0] } },
    { name: 'The line grows at both ends in turn', in: { joinsAt: [-1, 0, 0, 1, 2, 3, 4, 5] } },
    { name: 'Everything happens far from station 0', in: { joinsAt: [-1, 0, 1, 2, 2, 3, 4, 5, 6] } },
    { name: 'A new branch becomes the longest one', in: { joinsAt: [-1, 0, 1, 2, 1, 4, 5, 6, 7] } },
    { name: 'Two stations at each one', in: { joinsAt: range(0, 31).map((i) => (i - 1) >> 1) } },
    { name: 'A line of forty with short branches', in: { joinsAt: range(0, 40).map((i) => (i < 2 ? i - 1 : i % 2 ? i - 1 : i - 2)) } },
  ],
  large: [2000, 20000],
  random(r, n) {
    const count = n === undefined ? r.int(1, 9) : n, near = r.pick([2, 3, 1e9])
    return { joinsAt: r.list(count, (i) => (i ? r.int(Math.max(0, i - near), i - 1) : -1)) }
  },
  worst: (n) => ({ joinsAt: range(0, n).map((i) => i - 1) }),
  approaches: [{ code: { js: `
function longestRides(joinsAt) {
  const depth = [0], up = [[]];

  function meet(x, y) {
    if (depth[x] < depth[y]) [x, y] = [y, x];   //@ level
    for (let j = up[x].length - 1; j >= 0; j--) {
      if (depth[x] - 2 ** j >= depth[y]) x = up[x][j];
    }
    if (x === y) return x;
    for (let j = up[x].length - 1; j >= 0; j--) {
      if (j < up[x].length && up[x][j] !== up[y][j]) {   //@ same
        x = up[x][j];                         //@ jump
        y = up[y][j];
      }
    }
    return up[x][0];                          //@ met
  }
  const tracks = (x, y) => depth[x] + depth[y] - 2 * depth[meet(x, y)];

  let a = 0, b = 0, longest = 0;
  const answer = [0];                         //@ begin
  for (let i = 1; i < joinsAt.length; i++) {
    depth.push(depth[joinsAt[i]] + 1);        //@ open
    const jumps = [joinsAt[i]];
    for (let j = 0; j < up[jumps[j]].length; j++) {
      jumps.push(up[jumps[j]][j]);
    }
    up.push(jumps);                           //@ jumps

    const toA = tracks(i, a), toB = tracks(i, b);   //@ measure
    if (Math.max(toA, toB) > longest) {
      longest = Math.max(toA, toB);
      if (toB > toA) a = b;
      b = i;                                  //@ grow
    }
    answer.push(longest);                     //@ keep
  }
  return answer;                              //@ end
}
` } }],
}
