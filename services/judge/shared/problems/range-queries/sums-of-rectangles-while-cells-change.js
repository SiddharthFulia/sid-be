// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (word, a, b) => (a === b ? `${word} ${a}` : `${word}s ${a} ${b === a + 1 ? 'and' : 'to'} ${b}`)
export default {
  level: 'hard',
  sections: ['matrices', 'design'],
  call: {
    kind: 'class',
    name: 'SolarPark',
    takes: {
      power: { type: 'int[][]', label: 'Power per panel, row by row', min: 0, max: 99, least: 1, upTo: 200, most: 5 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 199, least: 1, upTo: 10000, most: 6 },
    },
    does: { set: { takes: { row: 'int', col: 'int', value: 'int' } }, sum: { takes: { top: 'int', left: 'int', bottom: 'int', right: 'int' }, gives: 'int' } },
    valid({ power, calls }) {
      const rows = power.length, cols = power[0].length
      if (!cols || power.some((row) => row.length !== cols)) return 'Power: all rows need the same number of panels, at least one.'
      if (cols > 200) return 'Power: at most 200 panels in a row.'
      for (const [verb, a, b, c, d] of calls) {
        if (verb === 'set') {
          if (a >= rows || b >= cols) return `Calls: there is no panel in row ${a}, column ${b}.`
          if (c > 99) return 'Calls: a panel delivers 0 to 99.'
        } else if (c >= rows || d >= cols) return `Calls: sum ${a} ${b} ${c} ${d} ends outside of the park.`
        else if (a > c || b > d) return `Calls: sum ${a} ${b} ${c} ${d} ends before it begins.`
      }
      return undefined
    },
  },
  examples: [
    { in: { power: [[2, 5, 1, 3, 2], [4, 1, 6, 2, 3], [1, 3, 2, 5, 1], [6, 2, 1, 4, 2]], calls: [['sum', 1, 1, 2, 3], ['set', 1, 2, 0], ['sum', 1, 1, 2, 3], ['sum', 0, 0, 3, 4]] }, out: [19, null, 13, 50], why: 'Rows 1 and 2, columns 1 to 3: 1 + 6 + 2 + 3 + 2 + 5 = 19. Then a cloud comes and the 6 becomes 0, so 13 are left. The whole park delivers 50.' },
    { in: { power: [[8, 0], [3, 7]], calls: [['set', 0, 1, 5], ['sum', 0, 1, 1, 1], ['sum', 1, 0, 1, 1], ['set', 0, 1, 1], ['sum', 0, 0, 0, 1]] }, out: [null, 12, 10, null, 9], why: 'The new number replaces the old one, it is not added to it. After the second change row 0 has 8 and 1.' },
    { in: { power: [[4, 9, 2]], calls: [['sum', 0, 1, 0, 1], ['sum', 0, 1, 0, 2]] }, out: [9, 11], why: 'With a single row this is the sum of a range of a list.' },
  ],
  cases: [
    { name: 'One panel', in: { power: [[5]], calls: [['sum', 0, 0, 0, 0], ['set', 0, 0, 0], ['sum', 0, 0, 0, 0], ['set', 0, 0, 99], ['sum', 0, 0, 0, 0]] } },
    { name: 'One column', in: { power: [[1], [2], [4], [8], [16]], calls: [['sum', 1, 0, 3, 0], ['set', 0, 0, 9], ['sum', 0, 0, 4, 0], ['set', 4, 0, 1], ['sum', 2, 0, 4, 0]] } },
    { name: 'A change at the first corner', in: { power: [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]], calls: [['set', 0, 0, 50], ['sum', 0, 0, 3, 3], ['sum', 1, 1, 3, 3], ['sum', 0, 1, 3, 3], ['sum', 0, 0, 0, 0]] } },
    { name: 'A change at the last corner', in: { power: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], calls: [['set', 2, 2, 0], ['sum', 2, 2, 2, 2], ['sum', 0, 0, 2, 2], ['sum', 1, 1, 2, 2]] } },
    { name: 'The same panel again and again', in: { power: [[3, 3], [3, 3]], calls: [['set', 1, 0, 9], ['set', 1, 0, 9], ['set', 1, 0, 2], ['sum', 1, 0, 1, 0], ['sum', 0, 0, 1, 1]] } },
    { name: 'Each panel by itself', in: { power: [[1, 2, 4], [8, 16, 32]], calls: [['set', 0, 1, 64], ...range(0, 2).flatMap((r) => range(0, 3).map((c) => ['sum', r, c, r, c]))] } },
    { name: 'Rectangles in the middle', in: { power: [[9, 9, 9, 9, 9], [9, 1, 2, 3, 9], [9, 4, 5, 6, 9], [9, 7, 8, 1, 9], [9, 9, 9, 9, 9]], calls: [['sum', 1, 1, 3, 3], ['set', 2, 2, 0], ['sum', 1, 1, 3, 3], ['sum', 2, 1, 2, 3], ['sum', 1, 3, 3, 3]] } },
    { name: 'All clouds, then full sun', in: { power: [[99, 99], [99, 99]], calls: [['set', 0, 0, 0], ['set', 0, 1, 0], ['set', 1, 0, 0], ['set', 1, 1, 0], ['sum', 0, 0, 1, 1], ['set', 1, 0, 99], ['sum', 0, 0, 1, 1], ['sum', 1, 0, 1, 1]] } },
    { name: 'A single panel', in: { power: [[9]], calls: [['sum', 0, 0, 0, 0]] } },
  ],
  large: [100, 200],
  random(r, n) {
    const rows = n ?? r.int(1, 5), cols = n ?? r.int(1, 5)
    const two = (end) => { const a = r.int(0, end - 1); return [a, r.int(a, end - 1)] }
    return {
      power: r.list(rows, () => r.ints(cols, 0, n ? 99 : 9)),
      calls: r.list(n ? (n < 100 ? n : 50 * n) : r.int(1, 6), () => {
        if (r.chance(0.4)) return ['set', r.int(0, rows - 1), r.int(0, cols - 1), r.int(0, n ? 99 : 9)]
        const [top, bottom] = two(rows), [left, right] = two(cols)
        return ['sum', top, left, bottom, right]
      }),
    }
  },
  worst: (n) => ({ power: range(0, n).map((r) => range(0, n).map((c) => (r * 31 + c * 17) % 100)), calls: range(0, n < 100 ? n : 50 * n).map((i) => (i % 2 ? ['set', 0, 0, i % 100] : ['sum', Math.min(1, n - 1), Math.min(1, n - 1), Math.max(Math.min(1, n - 1), n - 2), Math.max(Math.min(1, n - 1), n - 2)])) }),
  approaches: [{ code: { js: `
class SolarPark {
  constructor(power) {
    this.power = power.map((row) => [...row]);
    this.rows = power.length;
    this.cols = power[0].length;
    this.cells = [Array(this.cols + 1).fill(0), ...power.map((row) => [0, ...row])];   //@ copy
    for (const tree of this.cells) {
      for (let c = 1; c <= this.cols; c++) {
        const wider = c + (c & -c);
        if (wider <= this.cols) tree[wider] += tree[c];   //@ across
      }
    }
    for (let r = 1; r <= this.rows; r++) {
      const higher = r + (r & -r);
      if (higher > this.rows) continue;                                                 //@ over
      for (let c = 1; c <= this.cols; c++) this.cells[higher][c] += this.cells[r][c];   //@ down
    }
  }
  set(row, col, value) {
    const more = value - this.power[row][col];       //@ set
    this.power[row][col] = value;
    for (let r = row + 1; r <= this.rows; r += r & -r) {
      for (let c = col + 1; c <= this.cols; c += c & -c) this.cells[r][c] += more;   //@ correct
    }
  }
  corner(rows, cols) {
    let total = 0;
    for (let r = rows; r > 0; r -= r & -r) {
      for (let c = cols; c > 0; c -= c & -c) total += this.cells[r][c];   //@ add
    }
    return total;
  }
  sum(top, left, bottom, right) {
    let total = this.corner(bottom + 1, right + 1);  //@ add
    total -= this.corner(top, right + 1);            //@ above
    total -= this.corner(bottom + 1, left);          //@ left
    total += this.corner(top, left);                 //@ back
    return total;                                    //@ answer
  }
}
` } }],
}
