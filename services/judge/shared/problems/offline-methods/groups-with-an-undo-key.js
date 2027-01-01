// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['graph-search', 'design'],
  call: {
    kind: 'class',
    name: 'BrickTable',
    takes: {
      n: { type: 'int', label: 'Bricks', min: 2, max: 25000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 24999, least: 1, upTo: 50000, most: 14 },
    },
    does: { plug: { takes: { a: 'int', b: 'int' } }, undo: {}, together: { takes: { a: 'int', b: 'int' }, gives: 'bool' } },
    valid({ n, calls }) {
      for (const [verb, a, b] of calls) {
        if (verb === 'undo') continue
        if (Math.max(a, b) >= n) return `There is no brick ${Math.max(a, b)}. With ${n} bricks the last one is ${n - 1}.`
        if (a === b) return `${verb} ${a} ${b}: take two different bricks.`
      }
    },
  },
  examples: [
    { in: { n: 5, calls: [['plug', 0, 1], ['plug', 2, 3], ['plug', 1, 2], ['together', 3, 0], ['undo'], ['together', 3, 2], ['plug', 1, 0], ['undo'], ['together', 2, 3], ['undo'], ['together', 2, 3]] }, out: [null, null, null, true, null, true, null, null, true, null, false], why: 'There are 5 bricks. The first undo takes back the joint 1 to 2, the second one the joint 1 to 0, which had changed nothing. Only the third one parts 2 and 3.' },
    { in: { n: 4, calls: [['undo'], ['plug', 0, 1], ['plug', 1, 2], ['together', 0, 2], ['undo'], ['together', 0, 2], ['together', 1, 0]] }, out: [null, null, null, true, null, false, true], why: 'There are 4 bricks. The first undo finds nothing to take back. The second one parts 2 from the other two.' },
  ],
  cases: [
    { name: 'A single question', in: { n: 2, calls: [['together', 0, 1]] } },
    { name: 'Nothing to take back', in: { n: 2, calls: [['undo'], ['undo'], ['together', 0, 1], ['plug', 0, 1], ['together', 1, 0]] } },
    { name: 'Everything taken back', in: { n: 3, calls: [['plug', 0, 1], ['plug', 1, 2], ['undo'], ['undo'], ['undo'], ['together', 0, 1], ['together', 1, 2]] } },
    { name: 'The same joint twice', in: { n: 3, calls: [['plug', 0, 1], ['plug', 0, 1], ['undo'], ['together', 0, 1], ['undo'], ['together', 0, 1]] } },
    { name: 'A ring, opened at its last joint', in: { n: 4, calls: [['plug', 0, 1], ['plug', 1, 2], ['plug', 2, 3], ['plug', 3, 0], ['undo'], ['together', 0, 3], ['undo'], ['together', 0, 3], ['together', 0, 2]] } },
    { name: 'Plugged, undone and plugged elsewhere', in: { n: 5, calls: [['plug', 0, 1], ['plug', 2, 3], ['undo'], ['plug', 3, 1], ['together', 3, 0], ['together', 2, 3], ['undo'], ['together', 3, 1]] } },
    { name: 'Questions before each undo', in: { n: 8, calls: [['plug', 0, 1], ['plug', 2, 3], ['plug', 0, 2], ['plug', 4, 5], ['plug', 6, 7], ['plug', 4, 6], ['plug', 0, 4], ['together', 7, 3], ['undo'], ['together', 7, 4], ['undo'], ['together', 7, 6], ['together', 5, 6], ['together', 3, 1]] } },
    { name: 'A large piece below a small one', in: { n: 6, calls: [['plug', 0, 1], ['plug', 0, 2], ['plug', 0, 3], ['plug', 5, 1], ['together', 5, 3], ['undo'], ['together', 5, 0], ['together', 2, 3], ['together', 1, 2]] } },
    { name: 'Brick 0 leaves a piece that grows on', in: { n: 6, calls: [['plug', 1, 2], ['plug', 0, 1], ['together', 0, 2], ['undo'], ['together', 0, 2], ['plug', 3, 4], ['plug', 3, 5], ['plug', 3, 1], ['together', 2, 5], ['together', 0, 5]] } },
    { name: 'A useless joint between two useful ones', in: { n: 4, calls: [['plug', 0, 1], ['plug', 1, 2], ['plug', 2, 0], ['plug', 2, 3], ['undo'], ['undo'], ['together', 0, 2], ['together', 0, 3], ['undo'], ['together', 0, 2]] } },
    { name: 'Questions before one undo', in: { n: 4, calls: [['plug', 3, 2], ['together', 1, 2], ['plug', 3, 2], ['plug', 0, 1], ['plug', 3, 2], ['together', 3, 2], ['plug', 1, 2], ['together', 0, 2], ['undo'], ['together', 1, 2]] } },
  ],
  large: [2000, 50000],
  random(r, size) {
    const n = size ? size >> 1 : r.int(3, 6), pair = () => { const a = r.int(0, n - 1); return [a, (a + r.int(1, n - 1)) % n] }
    return { n, calls: r.list(size ?? r.int(5, 14), () => { const x = r.int(1, 100); return x <= (size ? 60 : 48) ? ['plug', ...pair()] : x <= (size ? 75 : 66) ? ['undo'] : ['together', ...pair()] }) }
  },
  worst(size) {
    const n = size >> 1, half = n >> 1, calls = []
    for (let i = 1; i < half; i++) calls.push(['plug', i - 1, i], ['plug', half + i - 1, half + i])
    for (let i = 0; calls.length < size; i++) calls.push([['plug', i % half, half + (i % half)], ['together', 0, 2 * half - 1], ['undo']][i % 3])
    return { n, calls: calls.slice(0, size) }
  },
  approaches: [{ code: { js: `
class BrickTable {
  constructor(n) {
    this.parent = Array.from({ length: n }, (_, i) => i);   //@ begin
    this.size = Array(n).fill(1);                //@ begin
    this.changes = [];                           //@ begin
  }

  top(brick) {
    while (this.parent[brick] !== brick) {       //@ climb
      brick = this.parent[brick];                //@ climb
    }
    return brick;
  }

  plug(a, b) {
    let x = this.top(a), y = this.top(b);
    if (x === y) {
      this.changes.push(-1);                     //@ same
      return;
    }
    if (this.size[x] < this.size[y]) [x, y] = [y, x];
    this.parent[y] = x;                          //@ hang
    this.size[x] += this.size[y];                //@ hang
    this.changes.push(y);                        //@ hang
  }

  undo() {
    if (this.changes.length === 0) return;       //@ empty
    const y = this.changes.pop();                //@ pop
    if (y >= 0) {
      this.size[this.parent[y]] -= this.size[y];   //@ back
      this.parent[y] = y;                        //@ back
    }
  }

  together(a, b) {
    return this.top(a) === this.top(b);          //@ ask
  }
}
` } }],
}
