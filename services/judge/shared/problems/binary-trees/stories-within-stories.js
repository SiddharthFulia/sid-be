// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function readRow(row) {
  const end = [], outer = [], begun = []
  for (let i = 0; i < row.length; i++) {
    if (row[i] === '(') { outer[i] = begun.length ? begun.at(-1) : -1; begun.push(i) } else { if (!begun.length) return null; end[begun.pop()] = i }
  }
  return begun.length ? null : { end, outer, stories: range(0, row.length).filter((i) => row[i] === '(') }
}
function played(r, row, many, pick, strikes = 0.35, asks = ['around', 'depth', 'holds']) {
  const { stories } = readRow(row), gone = new Set()
  return range(0, many).map((i) => {
    const s = stories[pick(stories.length, i)]
    if (gone.delete(s)) return ['restore', s]
    if (r.chance(typeof strikes === 'function' ? strikes(i) : strikes)) { gone.add(s); return ['strike', s] }
    return [asks[i % asks.length], s]
  })
}
function told(r, n, keep = 0.5) {
  let row = '', open = 0, left = n
  const parts = []
  while (left || open) { if (left && (!open || r.chance(keep))) { parts.push('('); left--; open++ } else { parts.push(')'); open-- } }
  row = parts.join('')
  return row
}
const chain = (h) => '('.repeat(h) + ')'.repeat(h)
const asked = (n) => Math.max(1, (3 * n) >> 3)
export default {
  level: 'very hard',
  sections: ['design', 'range-queries'],
  call: {
    kind: 'class',
    name: 'Book',
    takes: {
      row: { type: 'string', label: 'Plan of the book', letters: '()', lettersSay: 'only round brackets', least: 2, upTo: 400000, most: 14 },
      calls: { type: 'calls', label: 'Changes and questions', min: 0, max: 399998, least: 1, upTo: 150000, most: 12 },
    },
    does: { strike: { takes: { story: 'int' } }, restore: { takes: { story: 'int' } }, around: { takes: { story: 'int' }, gives: 'int' }, depth: { takes: { story: 'int' }, gives: 'int' }, holds: { takes: { story: 'int' }, gives: 'int' } },
    valid({ row, calls }) {
      if (!readRow(row)) return 'Every story needs its `(` and behind it its `)`.'
      const gone = new Set()
      for (const [verb, s] of calls) {
        if (row[s] !== '(') return `No story begins at place ${s}.`
        if (verb === 'restore' ? !gone.delete(s) : gone.has(s)) return verb === 'restore' ? `Story ${s} is in the book already.` : `Story ${s} is struck out at that moment.`
        if (verb === 'strike') gone.add(s)
      }
    },
  },
  examples: [
    { in: { row: '((()())(()))', calls: [['around', 8], ['strike', 7], ['around', 8], ['holds', 0], ['strike', 0], ['around', 8], ['depth', 4], ['restore', 7], ['around', 8], ['around', 7]] }, out: [7, null, 0, 4, null, -1, 1, null, 7, -1], why: 'At first 8 is told in 7, and 7 in 0. Without 7 it is told in 0, which then holds 1, 2, 4 and 8. Story 1 ended before 8 began, so it is never around it. Without 0 as well nothing is around 8. When 7 comes back, 8 is told in it again.' },
    { in: { row: '(())(())', calls: [['strike', 4], ['around', 5], ['depth', 5], ['holds', 0], ['around', 0]] }, out: [null, -1, 0, 1, -1], why: 'Story 5 was told in 4. Now nothing is around it, like around story 0. Story 0 still holds story 1.' },
  ],
  hidden: [
    { name: 'A single story', in: { row: '()', calls: [['holds', 0]] }, breaks: 'Counting the story itself. It is the only one in the book, so it holds none.', catches: ['Counts the story itself'] },
    { name: 'Three in a row are gone', in: { row: '((((()))))', calls: [['strike', 3], ['strike', 1], ['strike', 2], ['around', 4], ['depth', 4], ['holds', 0]] }, breaks: 'Skipping just one story that is struck out. Here 3, 2 and 1 are all gone, and 0 is the one around 4.', catches: ['Skips only one story that is gone', 'Looks it up in the first edition', 'Counts those that are gone as well'] },
    { name: 'A finished story before it', in: { row: '(()(()()))', calls: [['around', 3], ['strike', 3], ['around', 6], ['around', 4], ['depth', 6]] }, breaks: 'Taking the nearest `(` on the left. Story 1 stands right before 3, and 4 right before 6, but both had ended.', catches: ['Takes the nearest bracket that opens'] },
    { name: 'The outer one leaves first', in: { row: '((()))()', calls: [['strike', 0], ['strike', 1], ['restore', 0], ['around', 2], ['restore', 1], ['around', 2], ['around', 1]] }, breaks: 'Handing stories over by arrows. When 0 comes back, 1 is away, so the arrow from 2 to 0 was never kept.', catches: ['Gives back only what it held when it left'] },
    { name: 'Everything around it is gone', in: { row: '(((()())()))', calls: [['strike', 1], ['strike', 2], ['strike', 0], ['around', 5], ['depth', 8], ['restore', 2], ['around', 3], ['around', 2], ['around', 8]] }, breaks: 'Answering with a story that is struck out. With 2, 1 and 0 gone, nothing is around 5 any more.', catches: ['Skips only one story that is gone', 'Looks it up in the first edition', 'Gives back only what it held when it left'] },
    { name: 'Told one after the other', in: { row: '()()()()', calls: [['strike', 2], ['around', 4], ['around', 6], ['holds', 4], ['depth', 6]] }, breaks: 'Looking left for any open bracket. All stories before have ended, so nothing is around the later ones.', catches: ['Takes the nearest bracket that opens', 'Counts the story itself'] },
    { name: 'Largest size, by chance', size: 400000, make: 'random', breaks: 'Small mistakes with blocks. Stories of every length are struck out and come back.', catches: ['Skips only one story that is gone', 'Counts those that are gone as well', 'Takes the nearest bracket that opens'] },
    { name: 'Largest size, all in one story', size: 400000, make: (r, n) => { const k = n >> 1, row = `(${'()'.repeat(Math.max(0, k - 2))})()`, last = k - 1; return { row, calls: played(r, row, Math.max(1, n >> 3), (_, i) => (i % 5000 === 0 ? 0 : i % 1000 === 7 ? last : r.int(1, last)), (i) => (i % 5000 ? 0.5 : 0)) } }, breaks: 'Mixing up the stories before and around. Almost 200,000 have ended, and only story 0 is around the next one.', catches: ['Takes the nearest bracket that opens', 'Counts those that are gone as well'] },
    { name: 'Largest size, each in the one before', size: 400000, make: (r, n) => { const h = n >> 1, row = chain(h); return { row, calls: played(r, row, asked(n), () => h - 1 - r.int(0, Math.min(h - 1, 300)), 0.04, ['depth', 'depth', 'around', 'depth']) } }, breaks: 'Going outwards story by story. About 200,000 of them are around the ones that are asked for.', catches: ['outwards'] },
    { name: 'Largest size, the outer ones hold most', size: 400000, make: (r, n) => { const h = n >> 1, row = chain(h); return { row, calls: played(r, row, asked(n), () => r.int(0, Math.min(h - 1, 300)), 0.04, ['holds']) } }, breaks: 'Counting for `holds` story by story. Each of the stories asked about holds almost 200,000 others.', catches: ['outwards'] },
    { name: 'Largest size, a long gap', size: 400000, make: (r, n) => { const h = n >> 1, row = chain(h), many = asked(n), gap = Math.min(h - 1, many >> 1); return { row, calls: range(0, many).map((i) => (i < gap ? ['strike', h - 2 - i] : ['around', i % 50 || gap > h - 2 ? h - 1 : h - 2 - gap])) } }, breaks: 'Skipping one struck story after the other. 75,000 in a row are gone between story 199,999 and the next one.', catches: ['outwards'] },
  ],
  random(r, n) {
    if (n !== undefined) { const row = told(r, Math.max(1, n >> 1)); return { row, calls: played(r, row, asked(n), (many) => r.int(0, many - 1)) } }
    const row = told(r, r.int(1, 7), r.pick([0.5, 0.65, 0.8]))
    return { row, calls: played(r, row, r.int(1, 8), (many) => r.int(0, many - 1), 0.45) }
  },
  approaches: [{ code: { js: `
class Book {
  constructor(row) {
    let width = 1;
    while (width < row.length) width *= 2;
    this.width = width;
    this.end = [];
    this.open = new Int32Array(2 * width);
    this.shut = new Int32Array(2 * width);
    this.signs = new Int32Array(2 * width);
    const begun = [];
    for (let place = 0; place < row.length; place++) {
      const begins = row[place] === '(';
      (begins ? this.open : this.shut)[width + place] = 1;       //@ leaves
      this.signs[width + place] = 1;
      if (begins) begun.push(place);
      else this.end[begun.pop()] = place;
    }
    for (let x = width - 1; x > 0; x--) this.join(x);
  }
  join(x) {
    const { open, shut, signs } = this, left = 2 * x, right = left + 1;
    const pairs = Math.min(open[left], shut[right]);             //@ pairs
    open[x] = open[left] - pairs + open[right];                  //@ pairs
    shut[x] = shut[left] + shut[right] - pairs;                  //@ pairs
    signs[x] = signs[left] + signs[right];
  }
  put(leaf, list, there) {
    list[leaf] = this.signs[leaf] = there;
    for (let x = leaf >> 1; x > 0; x >>= 1) this.join(x);        //@ mend
  }
  strike(story, there = 0) {
    this.put(this.width + story, this.open, there);              //@ begin
    this.put(this.width + this.end[story], this.shut, there);    //@ end
  }
  restore(story) {
    this.strike(story, 1);
  }
  before(list, place) {
    let total = 0;
    for (let x = this.width + place; x > 1; x >>= 1) if (x & 1) total += list[x - 1];
    return total;
  }
  depth(story) {
    return this.before(this.open, story) - this.before(this.shut, story);   //@ deep
  }
  holds(story) {
    const end = this.before(this.signs, this.end[story]);
    return (end - this.before(this.signs, story)) >> 1;          //@ half
  }
  around(story) {
    const { open, shut, width } = this;
    let wait = 0;
    for (let x = width + story; x > 1; x >>= 1) {
      if (!(x & 1)) continue;
      if (open[x - 1] > wait) return this.down(x - 1, wait);     //@ look
      wait += shut[x - 1] - open[x - 1];                         //@ pass
    }
    return -1;                                                   //@ none
  }
  down(x, wait) {
    while (x < this.width) {
      x = 2 * x + 1;
      if (this.open[x] > wait) continue;                         //@ right
      wait += this.shut[x] - this.open[x];                       //@ left
      x--;                                                       //@ left
    }
    return x - this.width;                                       //@ found
  }
}
` } }],
}
