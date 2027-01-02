// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const name = ([a, b]) => `${a} to ${b}`
export default {
  level: 'hard',
  sections: ['search-trees'],
  call: {
    kind: 'class',
    name: 'ClearRoad',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 10000, most: 12 } },
    does: { plough: { takes: { start: 'int', end: 'int' } }, snow: { takes: { start: 'int', end: 'int' } }, isClear: { takes: { start: 'int', end: 'int' }, gives: 'bool' } },
    valid({ calls }) {
      const odd = calls.find(([, start, end]) => start >= end)
      if (odd) return `${odd[0]} from ${odd[1]} to ${odd[2]}: the start has to be smaller than the end.`
    },
  },
  examples: [
    { in: { calls: [['plough', 2, 5], ['plough', 8, 10], ['plough', 13, 15], ['plough', 4, 9], ['isClear', 3, 9], ['isClear', 9, 14], ['snow', 6, 7], ['isClear', 5, 8], ['plough', 6, 13], ['isClear', 2, 15]] }, out: [null, null, null, null, true, false, null, false, null, true], why: 'The fourth call joins the first two stretches to one from 2 to 10. Between 10 and 13 there is still snow, so 9 to 14 is not clear. At the end everything from 2 to 15 is.' },
    { in: { calls: [['plough', 1, 4], ['plough', 4, 6], ['isClear', 1, 6], ['snow', 2, 3], ['isClear', 1, 2], ['isClear', 3, 6], ['isClear', 2, 3]] }, out: [null, null, true, null, true, true, false], why: 'The two stretches meet at mark 4, so 1 to 6 is clear. The snow leaves one piece before it and one behind it.' },
    { in: { calls: [['isClear', 0, 1], ['snow', 0, 9], ['plough', 5, 7], ['snow', 7, 9], ['isClear', 5, 7]] }, out: [false, null, null, null, true], why: 'At first nothing is clear. The last snow only begins where the cleared stretch ends.' },
  ],
  hidden: [
    { name: 'Inside a clear stretch', in: { calls: [['plough', 1, 9], ['plough', 3, 5], ['isClear', 1, 9], ['isClear', 1, 10], ['isClear', 0, 2]] }, breaks: 'The smaller of two values where the larger one is meant, or the other way round.' },
    { name: 'All around the others', in: { calls: [['plough', 4, 5], ['plough', 6, 7], ['plough', 8, 9], ['plough', 1, 12], ['snow', 3, 10], ['isClear', 4, 5], ['isClear', 6, 7], ['isClear', 1, 3], ['isClear', 10, 12]] }, breaks: 'Code that loses the piece behind the snow.', catches: ['Loses the piece behind the snow'] },
    { name: 'Snow over many stretches', in: { calls: [['plough', 1, 3], ['plough', 4, 6], ['plough', 7, 9], ['snow', 2, 8], ['isClear', 1, 2], ['isClear', 4, 6], ['isClear', 8, 9], ['isClear', 2, 3]] }, breaks: 'Code that cuts only one stretch for each snowfall.', catches: ['Cuts only one stretch for each snowfall'] },
    { name: 'The same with two stretches', in: { calls: [['plough', 1, 2], ['plough', 4, 5], ['snow', 0, 9], ['isClear', 1, 2], ['isClear', 4, 5]] }, breaks: 'Code that cuts only one stretch for each snowfall. The second one lies under the same snow.', catches: ['Cuts only one stretch for each snowfall'] },
    { name: 'Exactly one stretch', in: { calls: [['plough', 3, 6], ['snow', 3, 6], ['isClear', 3, 4], ['plough', 3, 6], ['isClear', 3, 6]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Touching on both sides', in: { calls: [['plough', 0, 2], ['plough', 4, 6], ['plough', 2, 4], ['isClear', 0, 6], ['isClear', 1, 5]] }, breaks: 'Code that does not join stretches that only touch.', catches: ['Does not join stretches that only touch'] },
    { name: 'Snow that only touches', in: { calls: [['plough', 3, 5], ['snow', 1, 3], ['snow', 5, 8], ['isClear', 3, 5], ['isClear', 2, 5], ['isClear', 3, 6]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'A gap of one metre', in: { calls: [['plough', 0, 4], ['plough', 5, 9], ['isClear', 0, 9], ['isClear', 3, 6], ['plough', 4, 5], ['isClear', 0, 9]] }, breaks: 'Code that asks only whether both ends are clear.', catches: ['Does not join stretches that only touch', 'Asks only whether both ends are clear'] },
    { name: 'The whole road', in: { calls: [['plough', 0, 1000000000], ['snow', 500, 501], ['isClear', 0, 500], ['isClear', 501, 1000000000], ['isClear', 0, 1000000000]] }, breaks: 'Code that asks only whether both ends are clear, or that loses the piece behind the snow.', catches: ['Asks only whether both ends are clear', 'Loses the piece behind the snow'] },
    { name: 'Nothing is ploughed yet', in: { calls: [['isClear', 0, 1000000000]] }, breaks: 'Code that looks into the first stretch before there is one.' },
    { name: 'Random, size 10,000', size: 10000, make: 'random', breaks: 'Code that does not join stretches that only touch, or that cuts only one stretch for each snowfall.', catches: ['Does not join stretches that only touch', 'Asks only whether both ends are clear', 'Loses the piece behind the snow', 'Cuts only one stretch for each snowfall'] },
    { name: 'Hardest, size 10,000', size: 10000, make: 'worst', breaks: 'Work that grows faster than it has to, on the input that makes the most of it.', near: ['compare-with-every-stretch: python'] },
  ],
  random(r, n = r.int(5, 10)) {
    const big = n > 10, wide = big ? n * 4 : 13
    return { calls: r.list(n, () => {
      const start = r.int(0, wide - 1), far = big ? (r.chance(0.02) ? n >> 2 : 14) : 7
      return [r.pick(['plough', 'plough', 'plough', 'snow', 'isClear', 'isClear']), start, Math.min(wide, start + r.int(1, far))]
    }) }
  },
  worst(n) {
    const half = n >> 1, at = (i) => ((i * 7) % half) * 4
    return { calls: Array.from({ length: n }, (_, i) => (i === n - 9 ? ['plough', 0, half * 2] : i < half ? ['plough', at(i), at(i) + 2] : i % 3 === 0 ? ['isClear', at(i), at(i) + 2] : i % 3 === 1 ? ['snow', at(i) + 1, at(i) + 6] : ['plough', at(i - 1) + 1, at(i - 1) + 2])) }
  },
  approaches: [{ code: { js: `
class ClearRoad {
  constructor() {
    this.root = null;                               //@ begin
  }
  last(mark) {
    let found = null, node = this.root;
    while (node) {
      if (node.start <= mark) {
        found = node;
        node = node.right;
      } else node = node.left;
    }
    return found;
  }
  put(start, end) {
    const [less, more] = split(this.root, start);
    const part = { start, end, lot: Math.random(), left: null, right: null };
    this.root = join(join(less, part), more);
  }
  takeOut({ start }) {
    const [less, rest] = split(this.root, start);
    this.root = join(less, split(rest, start + 1)[1]);
  }
  plough(start, end) {
    let part;
    while ((part = this.last(end)) && part.end >= start) {   //@ plough
      this.takeOut(part);                           //@ swallow
      if (part.start < start) start = part.start;   //@ swallow
      if (part.end > end) end = part.end;           //@ swallow
    }
    this.put(start, end);                           //@ put
  }
  snow(start, end) {
    let part;
    while ((part = this.last(end - 1)) && part.end > start) {   //@ snow
      this.takeOut(part);                           //@ take
      if (part.end > end) this.put(end, part.end);           //@ cut stay
      if (part.start < start) this.put(part.start, start);   //@ cut stay
    }
  }
  isClear(start, end) {
    const part = this.last(start);                  //@ ask
    return part !== null && part.end >= end;        //@ ask
  }
}

// Smaller starts, then the others
function split(node, start) {
  if (!node) return [null, null];
  if (node.start < start) {
    const [less, more] = split(node.right, start);
    node.right = less;
    return [node, more];
  }
  const [less, more] = split(node.left, start);
  node.left = more;
  return [less, node];
}

// The higher lot comes on top, that keeps the tree low
function join(a, b) {
  if (!a || !b) return a || b;
  if (a.lot > b.lot) {
    a.right = join(a.right, b);
    return a;
  }
  b.left = join(a, b.left);
  return b;
}
` } }],
}
