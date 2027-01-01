// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const M = 1000003
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const rest = (x) => ((x % M) + M) % M
function wired(many, share, box, dial) {
  const cells = [], open = [many]
  for (let i = 0; i < open.length; i++) {
    const n = open[i]
    cells.push(n === 0 ? null : n === 1 ? dial() : box())
    if (n === 1) open.push(0, 0)
    else if (n > 1) { const left = share(n); open.push(left, n - left) }
  }
  while (cells.at(-1) === null) cells.pop()
  return cells
}
const half = (n) => (n + 1) >> 1
function known({ root, dials, numbers }) {
  const parts = root.filter((v) => v !== null), last = parts.length >> 1, side = range(0, last + 1).map((d) => rest(parts[Math.min(2 * d + 1, parts.length - 1)])), blocks = []
  const block = (k) => { let a = 1, b = 0; for (let d = Math.min(last, k * 160 + 160) - 1; d >= k * 160; d--) { if (parts[2 * d] === 1) b = (b + side[d]) % M; else { a = (a * side[d]) % M; b = (b * side[d]) % M } } blocks[k] = [a, b] }
  for (let k = 0; k * 160 < last; k++) block(k)
  return dials.map((d, i) => {
    side[d] = rest(numbers[i])
    if (d < last) block(Math.floor(d / 160))
    return blocks.reduceRight((x, [a, b]) => (a * x + b) % M, side[last])
  })
}
export default {
  level: 'very hard',
  sections: ['range-queries', 'tree-techniques'],
  call: {
    name: 'displayAfterTurns',
    takes: {
      root: { type: 'tree', label: 'Machine, level by level', min: -1000, max: 1000, least: 1, upTo: 49999, most: 11 },
      dials: { type: 'int[]', label: 'Dial that is turned', min: 0, max: 24999, least: 1, upTo: 50000, most: 5 },
      numbers: { type: 'int[]', label: 'Its new number', min: -1000, max: 1000, least: 1, upTo: 50000, most: 5 },
    },
    gives: 'int[]',
    valid({ root, dials, numbers }) {
      let at = 1, ends = 0
      for (const v of root) {
        if (v === null) continue
        const a = root[at] ?? null, b = root[at + 1] ?? null
        at += 2
        if ((a === null) !== (b === null)) return 'A box needs two parts below it, a dial has none.'
        if (a === null) ends++
        else if (v !== 1 && v !== 2) return 'A box, with parts below it, is 1 for plus or 2 for times.'
      }
      if (dials.length !== numbers.length) return 'Each turn needs a dial and a new number, so both lists are equally long.'
      if (dials.some((d) => d >= ends)) return `The last dial of this machine is number ${ends - 1}.`
      return undefined
    },
  },
  examples: [
    { in: { root: [1, 2, 7, 1, 1, null, null, 2, 5, 1, 3], dials: [3, 0], numbers: [1, 10] }, out: [21, 37], why: 'The dials are 2, 5, 1, 3 and 7, and the display begins with (2 + 5) · (1 + 3) + 7 = 35. With 1 instead of 3 it is 7 · 2 + 7 = 21, and then with 10 instead of 2 it is 15 · 2 + 7 = 37.' },
    { in: { root: [2, 3, 4], dials: [0], numbers: [-1] }, out: [999999], why: 'The result is −4. The remainder has to be from 0 upwards, so it is 1,000,003 − 4.' },
    { in: { root: [5], dials: [0, 0], numbers: [8, 2] }, out: [8, 2], why: 'Without a box the display shows the only dial.' },
  ],
  hidden: [
    { name: 'A dial alone', in: { root: [-1000], dials: [0], numbers: [1000] }, breaks: 'Looking for a box above the dial. Here the dial is the display.' },
    { name: 'Below zero', in: { root: [2, 3, 4], dials: [1, 0], numbers: [-5, -7] }, breaks: 'A negative remainder. After the first turn the result is −15, and the display shows 999,988.', catches: ['Lets remainders be negative'] },
    { name: 'A zero comes and goes', in: { root: [2, 1, 6, 4, 5], dials: [2, 2, 0], numbers: [0, 3, 1] }, breaks: 'Dividing the old number out of a product. After a 0 nothing can be divided back.', catches: ['Divides the old number out'] },
    { name: 'The same dial three times', in: { root: [1, 2, 2, 3, 4, 5, 6], dials: [1, 1, 1], numbers: [7, -40, 0] }, breaks: 'Mixing up old and new numbers. Each turn replaces what the dial showed before.', catches: ['Lets remainders be negative'] },
    { name: 'Dials on both sides', in: { root: [2, 1, 1, 2, 3, 4, 5], dials: [0, 3, 1, 2], numbers: [6, 7, 8, 9] }, breaks: 'Forgetting the earlier turns, or joining the steps of two boxes the wrong way round. In the end all four dials have new numbers.', catches: ['Forgets the turns before', 'Reads the formula without brackets'] },
    { name: 'Beyond all number types', in: { root: [2, 2, 2, 999, 997, 995, 2, null, null, null, null, null, null, 993, 2, null, null, 991, 989], dials: [0, 5], numbers: [987, 985] }, breaks: 'Taking the remainder only in the end. Six factors of almost 1,000 make a number with 18 digits.', catches: ['Takes the remainder only in the end'] },
    { name: 'Largest size, broad', size: 49999, make: (r, n) => ({ root: wired(half(n), (k) => k >> 1, () => r.int(1, 2), () => r.int(-1000, 1000)), dials: r.list(n + 1, () => r.int(0, half(n) - 1)), numbers: r.list(n + 1, () => r.int(-1000, 1000)) }), breaks: 'Working out the whole machine after each turn. Only about 15 boxes lie above each dial here.', catches: ['Forgets the turns before', 'Divides the old number out'] },
    { name: 'Largest size, by chance', size: 49999, make: 'random', breaks: 'Small mistakes with steps and ways. Long and short ways are mixed.', catches: ['Takes the remainder only in the end', 'Lets remainders be negative'] },
    { name: 'Largest size, one line', size: 49999, make: (r, n) => ({ root: wired(half(n), () => 1, () => r.int(1, 2), () => r.int(-1000, 1000)), dials: [0, ...r.list(n, () => r.int(Math.floor(half(n) * 0.9), half(n) - 1))], numbers: r.list(n + 1, () => r.int(-1000, 1000)) }), want: known, breaks: 'Going up box by box. The machine is one line of 24,999 boxes, and almost all turns happen near its lower end.', catches: ['recompute-the-way-up'] },
  ],
  random(r, n = r.int(1, 11)) {
    const many = half(n), turns = n > 11 ? n + 1 : r.int(1, 5), most = r.pick([9, 30, 1000])
    return { root: wired(many, (k) => (n > 11 && r.chance(0.3) ? r.pick([1, k - 1]) : r.int(1, k - 1)), () => r.int(1, 2), () => r.int(-most, most)), dials: r.list(turns, () => r.int(0, many - 1)), numbers: r.list(turns, () => r.int(-most, most)) }
  },
  worst: (n) => ({ root: wired(half(n), () => 1, () => 1, () => 1), dials: range(0, n).map((i) => half(n) - 1 - (i % Math.min(10, half(n)))), numbers: range(0, n).map((i) => i % 1000) }),
  approaches: [{ code: { js: `
function displayAfterTurns(root, dials, numbers) {
  const m = 1000003, parts = [root], above = [0], low = [];
  for (let i = 0; i < parts.length; i++) {
    low[i] = parts[i].left ? parts.length : 0;
    if (!low[i]) continue;
    parts.push(parts[i].left, parts[i].right);
    above.push(i, i);
  }
  const n = parts.length, size = new Array(n).fill(1), top = parts.map((_, i) => i);
  const place = new Array(n).fill(0), longest = new Array(n).fill(1);
  for (let i = n - 1; i > 0; i--) size[above[i]] += size[i];
  for (let i = 0; i < n; i++) {
    if (!low[i]) continue;
    const big = size[low[i]] < size[low[i] + 1] ? low[i] + 1 : low[i];
    top[big] = top[i];                                           //@ ways
    place[big] = place[i] + 1;                                   //@ ways
    longest[top[i]] = place[big] + 1;
  }
  const ends = [], waiting = [0], start = [], width = [], a = [], b = [];
  while (waiting.length) {
    const i = waiting.pop();
    if (low[i]) waiting.push(low[i] + 1, low[i]);
    else ends.push(i);
  }
  const join = (t, k) => {
    const here = start[t] + k, upper = start[t] + 2 * k, lower = upper + 1;
    a[here] = (a[upper] * a[lower]) % m;                         //@ join
    b[here] = (a[upper] * b[lower] + b[upper]) % m;              //@ join
  };
  for (let i = n - 1; i >= 0; i--) {
    const t = top[i];
    if (start[t] === undefined) {
      width[t] = 1;
      while (width[t] < longest[t]) width[t] *= 2;
      start[t] = a.length;
      for (let k = 0; k < 2 * width[t]; k++) { a.push(1); b.push(0); }
    }
    const k = start[t] + width[t] + place[i];
    if (!low[i]) {
      a[k] = 0;
      b[k] = ((parts[i].value % m) + m) % m;
    } else {
      const side = top[low[i]] === t ? low[i] + 1 : low[i], s = b[start[side] + 1];
      [a[k], b[k]] = parts[i].value === 1 ? [1, s] : [s, 0];     //@ steps
    }
    if (t === i) for (let j = width[t] - 1; j > 0; j--) join(t, j);
  }
  return dials.map((dial, turn) => {
    let i = ends[dial], step = [0, ((numbers[turn] % m) + m) % m];
    while (true) {
      const t = top[i];
      let k = width[t] + place[i];
      a[start[t] + k] = step[0];                                 //@ put
      b[start[t] + k] = step[1];                                 //@ put
      for (k >>= 1; k > 0; k >>= 1) join(t, k);
      const s = b[start[t] + 1];
      if (t === 0) return s;                                     //@ note
      i = above[t];
      step = parts[i].value === 1 ? [1, s] : [s, 0];             //@ side
    }
  });
}
` } }],
}
