// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const total = (list) => list.reduce((a, b) => a + b, 0)
const people = (x) => (x === 1 ? '1 person' : `${x} people`)
export default {
  level: 'hard',
  sections: ['range-queries'],
  call: {
    kind: 'class',
    name: 'DutyRoster',
    takes: {
      above: { type: 'int[]', label: 'Each station is led by', min: -1, max: 49999, least: 1, upTo: 50000, most: 8 },
      staff: { type: 'int[]', label: 'People on duty', min: 0, max: 99, least: 1, upTo: 50000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 49999, least: 1, upTo: 50000, most: 5 },
    },
    does: { set: { takes: { station: 'int', people: 'int' } }, total: { takes: { station: 'int' }, gives: 'int' } },
    valid({ above, staff, calls }) {
      const n = above.length
      if (above[0] !== -1) return 'Station 0 is led by nobody, so its entry is -1.'
      const odd = above.findIndex((p, i) => i && (p < 0 || p >= i))
      if (odd > 0) return `Station ${odd} has to be led by one with a smaller number, from 0 to ${odd - 1}.`
      if (staff.length !== n) return `There are ${n} stations, so ${n} numbers of people are needed.`
      if (calls.some(([, v]) => v >= n)) return `Calls: the last station is number ${n - 1}.`
      if (calls.some(([verb, , x]) => verb === 'set' && x > 99)) return 'Calls: at most 99 people are on duty at one station.'
      return undefined
    },
  },
  examples: [
    { in: { above: [-1, 0, 0, 1, 1, 2, 3, 3], staff: [2, 3, 1, 4, 5, 6, 2, 1], calls: [['total', 1], ['set', 3, 0], ['total', 1], ['total', 2]] }, out: [15, null, 11, 7], why: 'The group of 1 is 1, 3, 4, 6 and 7 with 3 + 4 + 5 + 2 + 1 = 15 people. Then the 4 of station 3 go home and 11 are left. The group of 2 has 1 + 6.' },
    { in: { above: [-1, 0, 1, 2], staff: [5, 10, 20, 40], calls: [['total', 0], ['set', 3, 50], ['total', 0], ['total', 2]] }, out: [75, null, 85, 70], why: 'Each station leads the next one. The change at the lowest station is felt in every group above it. 50 replaces the 40, it does not come on top.' },
    { in: { above: [-1, 0, 0], staff: [7, 0, 8], calls: [['total', 1], ['set', 1, 9], ['total', 1], ['total', 2]] }, out: [0, null, 9, 8], why: 'A station that leads nobody has a group of one. Station 2 stands beside 1 and notices nothing of the change.' },
  ],
  cases: [
    { name: 'A single station', in: { above: [-1], staff: [4], calls: [['total', 0], ['set', 0, 6], ['total', 0]] } },
    { name: 'A change far below in one long line', in: { above: [-1, 0, 1, 2, 3], staff: [1, 1, 1, 1, 1], calls: [['set', 4, 9], ['total', 0], ['total', 1], ['total', 3], ['total', 4]] } },
    { name: 'All stations led by station 0', in: { above: [-1, 0, 0, 0, 0], staff: [1, 2, 3, 4, 5], calls: [['total', 0], ['total', 3], ['set', 3, 0], ['total', 0], ['total', 4]] } },
    { name: 'The same station set twice', in: { above: [-1, 0, 1], staff: [3, 3, 3], calls: [['set', 1, 8], ['set', 1, 5], ['total', 1], ['total', 0]] } },
    { name: 'Set to the number it had', in: { above: [-1, 0, 1, 1], staff: [6, 7, 8, 9], calls: [['set', 2, 8], ['total', 1], ['total', 0]] } },
    { name: 'Groups with scattered numbers', in: { above: [-1, 0, 0, 0, 1, 2, 3, 1, 2, 3], staff: [1, 2, 4, 8, 16, 32, 64, 3, 5, 7], calls: [['total', 1], ['total', 2], ['total', 3], ['set', 5, 0], ['total', 2], ['total', 0]] } },
    { name: 'Everybody at work, then nobody', in: { above: [-1, 0, 1, 0, 3], staff: [99, 99, 99, 99, 99], calls: [['total', 0], ...range(0, 5).map((i) => ['set', i, 0]), ['total', 0], ['total', 3]] } },
    { name: 'All groups of nine stations', in: { above: [-1, 0, 1, 1, 0, 4, 2, 5, 5], staff: [3, 1, 4, 1, 5, 9, 2, 6, 5], calls: range(0, 9).map((i) => ['total', i]) } },
    { name: 'One question and no change', in: { above: [-1], staff: [5], calls: [['total', 0]] } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const small = n === undefined, count = small ? r.int(1, 8) : n, near = r.chance(0.5), high = small ? 9 : 99
    return {
      above: r.list(count, (i) => (i ? r.int(near ? Math.max(0, i - 3) : 0, i - 1) : -1)),
      staff: r.list(count, () => r.int(0, high)),
      calls: r.list(small ? r.int(2, 5) : n, () => (r.chance(0.5) ? ['set', r.int(0, count - 1), r.int(0, high)] : ['total', r.int(0, count - 1)])),
    }
  },
  worst: (n) => ({ above: range(0, n).map((i) => (i <= n / 2 ? i - 1 : 0)), staff: range(0, n).map((i) => (i * 7) % 100), calls: range(0, n).map((i) => (i % 2 ? ['total', i % 3 && 0] : ['set', Math.floor(n / 2) - (i % 5 ? 1 : 0), i % 100])) }),
  approaches: [{ code: { js: `
class DutyRoster {
  constructor(above, staff) {
    const n = above.length, free = Array(n).fill(1);
    this.staff = Array(n).fill(0);
    this.size = Array(n).fill(1);
    for (let i = n - 1; i > 0; i--) {
      this.size[above[i]] += this.size[i];         //@ size
    }
    this.place = Array(n).fill(0);                 //@ first
    for (let i = 1; i < n; i++) {
      this.place[i] = free[above[i]];              //@ place
      free[above[i]] += this.size[i];              //@ place
      free[i] = this.place[i] + 1;
    }
    this.cells = Array(n + 1).fill(0);
    for (let i = 0; i < n; i++) this.set(i, staff[i]);   //@ cells
  }
  set(station, people) {
    const more = people - this.staff[station];     //@ set
    this.staff[station] = people;
    for (let i = this.place[station] + 1; i < this.cells.length; i += i & -i) {
      this.cells[i] += more;                       //@ set
    }
  }
  upTo(i) {
    let total = 0;
    for (; i > 0; i -= i & -i) total += this.cells[i];   //@ read
    return total;
  }
  total(station) {
    const begin = this.place[station], end = begin + this.size[station];   //@ ask
    return this.upTo(end) - this.upTo(begin);      //@ answer
  }
}
` } }],
}
