// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const name = (q) => 'ABCDEFGH'[q]
export default {
  level: 'very hard',
  sections: ['binary-search', 'range-queries'],
  call: {
    name: 'rulingClubs',
    takes: {
      clubs: { type: 'int[]', label: 'Clubs, seat by seat', min: 1, max: 1000000, least: 1, upTo: 20000, most: 8 },
      pictures: { type: 'int[][]', label: 'Pictures: [first, last]', min: 0, max: 19999, least: 1, upTo: 20000, most: 4 },
    },
    gives: 'int[]',
    valid({ clubs, pictures }) {
      for (const p of pictures) {
        if (p.length !== 2) return 'Pictures: each one needs two seats, the first and the last.'
        if (p[0] > p[1]) return `Pictures: ${p[0]} to ${p[1]} ends before it begins.`
        if (p[1] >= clubs.length) return `Pictures: there is no seat ${p[1]}. The last one is ${clubs.length - 1}.`
      }
    },
  },
  examples: [
    { in: { clubs: [20, 20, 40, 20, 30, 20, 10, 10], pictures: [[0, 6], [2, 7], [1, 4]] }, out: [20, 0, 0], why: 'On seats 0 to 6 club 20 has 4 of 7 fans. On seats 2 to 7 no club has more than 2 of 6. On seats 1 to 4 club 20 has 2 of 4, exactly half.' },
    { in: { clubs: [3, 3, 8, 8, 8], pictures: [[0, 4], [0, 2], [0, 3], [4, 4]] }, out: [8, 3, 0, 8], why: 'A picture may show a single fan. Then the club of this fan rules it.' },
  ],
  cases: [
    { name: 'One fan', in: { clubs: [7], pictures: [[0, 0]] } },
    { name: 'Two fans of two clubs', in: { clubs: [1, 2], pictures: [[0, 1], [0, 0], [1, 1]] } },
    { name: 'Everybody cheers for one club', in: { clubs: [5, 5, 5, 5, 5], pictures: [[0, 4], [1, 3], [2, 3]] } },
    { name: 'Everybody has another club', in: { clubs: [6, 2, 9, 4, 1, 8, 3], pictures: [[0, 6], [1, 5], [2, 4], [3, 3]] } },
    { name: 'Every other seat', in: { clubs: [4, 9, 4, 9, 4, 9, 4], pictures: [[0, 6], [0, 5], [1, 5], [1, 6]] } },
    { name: 'The ruling club comes late', in: { clubs: [2, 3, 1, 1, 3, 3, 3], pictures: [[1, 5], [2, 6], [0, 6], [0, 3]] } },
    { name: 'One fan more or less', in: { clubs: [1, 6, 6, 1, 6, 1, 1, 6], pictures: [[0, 7], [1, 7], [0, 6], [1, 4]] } },
    { name: 'Three clubs of the same size', in: { clubs: [1, 2, 3, 1, 2, 3], pictures: [[0, 5], [0, 3], [2, 5]] } },
    { name: 'Somebody stays, but rules nothing', in: { clubs: [2, 9, 9, 5, 1, 4], pictures: [[0, 4], [3, 5], [1, 5], [0, 2]] } },
    { name: 'The largest club number', in: { clubs: [1000000, 1, 1000000], pictures: [[0, 2], [0, 1], [2, 2]] } },
  ],
  large: [1000, 20000],
  random(r, size) {
    const n = size ?? r.int(1, 8), top = size === undefined ? 4 : 1000000, block = size === undefined ? 8 : Math.max(3, r.int(5, 400)), rulers = r.list(Math.ceil(n / block), () => r.int(1, top)), share = r.pick([0.45, 0.55, 0.65])
    return {
      clubs: r.list(n, (i) => (r.chance(share) ? rulers[Math.floor(i / block)] : r.int(1, top))),
      pictures: r.list(size ?? r.int(1, 4), () => { const a = r.int(0, n - 1), b = size !== undefined && r.chance(0.7) ? Math.min(n - 1, a + r.int(0, block)) : r.int(0, n - 1); return [Math.min(a, b), Math.max(a, b)] }),
    }
  },
  worst: (n) => ({ clubs: range(0, n).map((i) => (i % 2 ? 1 + ((i * 37) % n) : 1)), pictures: range(0, n).map((q) => [q % Math.max(1, Math.floor(n / 9)), n - 1 - (q % Math.max(1, Math.floor(n / 11)))]) }),
  approaches: [{ code: { js: `
function join(a, b) {
  if (a[0] === b[0]) return [a[0], a[1] + b[1]];
  return a[1] >= b[1] ? [a[0], a[1] - b[1]] : [b[0], b[1] - a[1]];
}

function seatsBefore(own, seat) {
  let lo = 0, hi = own.length;
  while (lo < hi) {
    const middle = (lo + hi) >> 1;
    if (own[middle] < seat) lo = middle + 1;
    else hi = middle;
  }
  return lo;
}

function rulingClubs(clubs, pictures) {
  const seats = new Map(clubs.map((club) => [club, []]));
  clubs.forEach((club, seat) => seats.get(club).push(seat));   //@ seats
  const levels = [clubs.map((club) => [club, 1])];   //@ alone
  while (levels.at(-1).length > 1) {
    const half = levels.at(-1), whole = [];
    for (let i = 1; i < half.length; i += 2) whole.push(join(half[i - 1], half[i]));   //@ part
    levels.push(whole);
  }

  return pictures.map(([first, last]) => {       //@ end
    let note = [0, 0], a = first, b = last + 1;   //@ start
    for (let k = 0; a < b; k++) {
      if (a % 2 === 1) note = join(note, levels[k][a++]);   //@ left
      if (b % 2 === 1) note = join(note, levels[k][--b]);   //@ right
      a >>= 1;
      b >>= 1;
    }
    const own = seats.get(note[0]) ?? [];
    const count = seatsBefore(own, last + 1) - seatsBefore(own, first);   //@ count
    return 2 * count > last - first + 1 ? note[0] : 0;   //@ save
  });
}
` } }],
}
