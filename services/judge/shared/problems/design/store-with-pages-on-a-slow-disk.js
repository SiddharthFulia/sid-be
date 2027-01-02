// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const calls = (verb, numbers) => numbers.map((x) => [verb, x])
const place = (keys, x) => { const i = keys.findIndex((k) => k >= x); return i < 0 ? keys.length : i }
const slotOf = (page, x) => Math.max(0, place(page.keys, x + 1) - 1)
function* putBelow(s, page, x, level) {
  if (!level) {
    const at = place(page.keys, x)
    if (page.keys[at] === x) { yield { at: ['way', 'there'], say: `\`put(${x})\`: it is on its page already. The answer is false.`, nums: { bad: [x] } }; return null }
    page.keys.splice(at, 0, x)
    s.changed = true
    yield { at: ['way', 'write'], say: `\`put(${x})\`: ${at ? `the next smaller number is ${page.keys[at - 1]}, so it goes onto that page.` : 'nothing there is smaller, so it goes onto the first page.'} Now it has ${page.keys.length} of ${s.room}.`, nums: { now: [x] }, pages: { pair: [page] } }
  } else {
    const slot = slotOf(page, x), child = page.pages[slot], right = yield* putBelow(s, child, x, level - 1)
    page.keys[slot] = child.keys[0]
    if (right) {
      page.keys.splice(slot + 1, 0, right.keys[0])
      page.pages.splice(slot + 1, 0, right)
      yield { at: ['split', 'hang'], say: `${child.keys.length + right.keys.length} entries are too many. The page splits into ${child.keys.length} and ${right.keys.length}, and the page above gets one entry more.`, pages: { now: [child, right], pair: [page] } }
    }
  }
  if (page.keys.length <= s.room) return null
  const half = page.keys.length >> 1
  s.count[level]++
  return { keys: page.keys.splice(half), pages: page.pages.splice(half) }
}
function* put(s, x) {
  s.changed = false
  const right = yield* putBelow(s, s.top, x, s.count.length - 1)
  if (right) {
    const left = s.top
    s.top = { keys: [left.keys[0], right.keys[0]], pages: [left, right] }
    s.count.push(1)
    yield { at: ['split', 'grow'], say: `${left.keys.length + right.keys.length} entries are too many. The page splits into ${left.keys.length} and ${right.keys.length}. It was the top page, so both get a new one above them.`, pages: { now: [left, right], good: [s.top] } }
  }
  return s.changed
}
function* removeBelow(s, page, x, level) {
  if (!level) {
    const at = place(page.keys, x)
    s.changed = page.keys[at] === x
    if (s.changed) page.keys.splice(at, 1)
    yield s.changed ? { at: ['way', 'take'], say: `\`remove(${x})\`: it is taken off its page, which has ${page.keys.length} left${page !== s.top && page.keys.length < s.least ? `. It needs ${s.least}` : ''}.`, pages: { [page !== s.top && page.keys.length < s.least ? 'bad' : 'pair']: [page] } } : { at: ['way', 'take'], say: `\`remove(${x})\`: the number is not there. The answer is false.`, pages: { pair: [page] } }
    return
  }
  const slot = slotOf(page, x), child = page.pages[slot], left = page.pages[slot - 1], right = page.pages[slot + 1]
  yield* removeBelow(s, child, x, level - 1)
  if (child.keys.length >= s.least) { page.keys[slot] = child.keys[0]; return }
  const give = (from, to, take, lay) => { to.keys[lay](from.keys[take]()); if (to.pages.length) to.pages[lay](from.pages[take]()) }
  let next
  if (left?.keys.length > s.least) { give(left, child, 'pop', 'unshift'); next = { at: ['left'], say: `The left neighbour can spare one. Its last entry, ${child.keys[0]}, comes over.`, pages: { now: [child], pair: [left] } } }
  else if (right?.keys.length > s.least) { const x1 = right.keys[0]; give(right, child, 'shift', 'push'); next = { at: ['right'], say: `${left ? 'The left neighbour has none to spare, but the right one does' : 'There is no left neighbour, and the right one can spare one'}. Its first entry, ${x1}, comes over.`, pages: { now: [child], pair: [right] } } }
  else {
    const a = left ?? child, b = left ? child : right
    a.keys.push(...b.keys)
    a.pages.push(...b.pages)
    page.pages.splice(left ? slot : slot + 1, 1)
    s.count[level - 1]--
    next = { at: ['join'], say: `No neighbour can spare an entry. So the page is joined with its ${left ? 'left' : 'right'} neighbour, and that makes ${a.keys.length}.`, pages: { now: [a] } }
  }
  page.keys = page.pages.map((p) => p.keys[0])
  yield next
}
function* remove(s, x) {
  yield* removeBelow(s, s.top, x, s.count.length - 1)
  if (s.top.pages.length === 1) { s.top = s.top.pages[0]; s.count.pop(); yield { at: ['shrink'], say: 'The top page has a single page below it. It is of no more use, and the one below becomes the top.', pages: { now: [s.top] } } }
  return s.changed
}
export default {
  level: 'very hard',
  sections: ['search-trees', 'sorting'],
  call: {
    kind: 'class',
    name: 'PageStore',
    takes: {
      room: { type: 'int', label: 'Most entries on a page', min: 4, max: 100, most: 100 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 120000, most: 12 },
    },
    does: { put: { takes: { number: 'int' }, gives: 'bool' }, remove: { takes: { number: 'int' }, gives: 'bool' }, atLeast: { takes: { number: 'int' }, gives: 'int' }, pages: { takes: {}, gives: 'int[]' } },
  },
  examples: [
    { in: { room: 4, calls: [...calls('put', [52, 17, 80, 33, 61]), ['pages'], ['atLeast', 40], ['remove', 33], ['pages'], ['remove', 61], ['pages']] }, out: [true, true, true, true, true, [1, 2], 52, true, [1, 2], true, [1]], why: 'The fifth number splits the page into 17, 33 and 52, 61, 80. Without 33 the first page has too few and gets 52 from its right neighbour. Without 61 the second one has only 80, and nobody can spare a number, so both become one page.' },
    { in: { room: 4, calls: [...calls('put', [3, 8, 11, 16, 20, 27, 29, 34, 38, 45, 46]), ['pages']] }, out: [...Array(11).fill(true), [1, 2, 5]], why: 'The last page splits again and again and leaves pages with two numbers behind. The fifth page is one too many for the top page, so that splits as well: 2 and 3 pages, and a new top above.' },
  ],
  hidden: [
    { name: 'Nothing was written yet', in: { room: 4, calls: [['atLeast', 0]] }, breaks: 'Reading the first number of an empty page. There is one page, but no number on it.' },
    { name: 'Full is not too full', in: { room: 4, calls: [['remove', 6], ...calls('put', [9, 2, 6, 2, 4]), ['pages'], ['put', 7], ['pages']] }, breaks: 'Splitting a page that is just full, or writing the 2 twice. Four numbers fit, only the 7 makes two pages.', catches: ['Splits a page as soon as it is full'] },
    { name: 'The answer is on the next page', in: { room: 4, calls: [...calls('put', [10, 20, 30, 40, MOST]), ['atLeast', 21], ['atLeast', 20], ['atLeast', 41], ['remove', MOST], ['atLeast', 41]] }, breaks: 'Looking on a single page. The smallest number from 21 on is the first one of the page to the right.', catches: ['Looks for the next number on one page only'] },
    { name: 'Both neighbours have one to spare', in: { room: 4, calls: [...calls('put', [12, 24, 36, 48, 60, 72, 84, 18, 78]), ['remove', 36], ['put', 90], ['pages']] }, breaks: 'Asking the right neighbour first, or the one with more numbers. The left one has three, gives one away, and the last page still has four.', catches: ['Asks the right neighbour first', 'Joins without asking a neighbour'] },
    { name: 'The neighbour hangs below another page', in: { room: 4, calls: [...calls('put', [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 17]), ['remove', 25], ['pages']] }, breaks: 'Taking from a page that hangs below another one. 15, 17, 20 could spare one, but it is no neighbour. So two pages join.', catches: ['Takes from a page below another one'] },
    { name: 'The left half is the smaller one', in: { room: 4, calls: [...calls('put', [41, 43, 47, 53, 59, 42, 44]), ['pages']] }, breaks: 'Leaving the larger half on the left. With 2 and 3 numbers, two more still fit on the left page.', catches: ['Leaves the larger half on the left'] },
    { name: 'Six on a page for five', in: { room: 5, calls: [...calls('put', [8, 6, 4, 3, 2, 1]), ['remove', 1], ['remove', 2], ['pages'], ['remove', 3], ['pages']] }, breaks: 'Rounding the half of 5 up. A page needs only two numbers here, so the pages join after the third removal.', catches: ['Keeps a top page over a single one'] },
    { name: 'A new smallest number', in: { room: 4, calls: [...calls('put', [50, 60, 70, 80, 90, 40]), ['remove', 40], ['remove', 50], ['atLeast', 0], ['put', 55], ['atLeast', 41]] }, breaks: 'Keeping an old first number in the page above. It was 50, then 40, 50 and 60 again, and then 55.' },
    { name: 'Filled and emptied, every step counted', size: 2000, make: (r, n) => { const a = r.shuffle(range(1, (n >> 3) + 1)), b = r.shuffle(a); return { room: 4, calls: [...a.flatMap((x) => [['put', 7 * x], ['pages']]), ...b.flatMap((x) => [['remove', 7 * x], ['pages']]), ['atLeast', 0]] } }, breaks: 'Any slip in a repair that goes up several levels. In the end there is one empty page again.', catches: ['Splits a page as soon as it is full', 'Joins without asking a neighbour', 'Asks the right neighbour first', 'Takes from a page below another one', 'Keeps a top page over a single one', 'Leaves the larger half on the left'] },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip that shows only now and then. Numbers come and go in all places, and the pages are counted often.', catches: ['Looks for the next number on one page only', 'Splits a page as soon as it is full', 'Asks the right neighbour first'] },
    { name: 'Largest size, questions about the end', size: 120000, make: 'worst', breaks: 'Going through the pages from the first one on. 60,000 numbers lie on 30,000 pages, and every question is about the last ones.', catches: ['page-after-page'] },
    { name: 'Large pages, filled and emptied', size: 20000, make: (r, n) => ({ room: 100, calls: [...range(1, n / 2).map((i) => ['put', i * 20000]), ...range(1, n / 2).map((i) => ['remove', (n / 2 - i) * 20000]), ['pages'], ['atLeast', 0]] }), want: ({ calls: all }) => all.map(([verb]) => (verb === 'pages' ? [1] : verb === 'atLeast' ? -1 : true)), breaks: 'Losing a page on the way. All numbers go again in the opposite order, until one empty page is left.' },
    { name: 'Largest size, changes near the end', size: 120000, make(r, n) {
      const k = Math.floor((3 * n) / 4), late = () => 8000 * r.int(k - Math.floor(k / 20), k)
      return { room: 4, calls: [...r.shuffle(range(1, k + 1)).map((i) => ['put', 8000 * i]), ...r.list(n - k - 1, () => [r.pick(['put', 'remove', 'atLeast']), late()]), ['pages']] }
    }, breaks: 'Going through the pages from the first one on. Numbers come and go among the last ones, behind about 30,000 other pages.', catches: ['page-after-page'] },
  ],
  random(r, n = r.int(8, 9)) {
    const small = n <= 12, room = small ? r.pick([4, 4, 4, 5]) : n <= 1000 ? 5 : 4, most = small ? 30 : n <= 1000 ? 2000 : MOST, there = []
    return { room, calls: r.list(n, (i) => {
      if (i === n - 1) return ['pages']
      const verb = small && i < 5 ? 'put' : r.pick(small ? ['put', 'put', 'remove', 'remove', 'atLeast', 'pages'] : ['put', 'put', 'put', 'put', 'remove', 'remove', 'atLeast', 'atLeast', 'atLeast', 'pages'])
      if (verb === 'pages') return [verb]
      if (verb === 'remove' && there.length && r.chance(0.9)) { const k = r.int(0, there.length - 1), x = there[k]; there[k] = there.at(-1); there.pop(); return [verb, x] }
      const x = r.int(0, most)
      if (verb === 'put') there.push(x)
      return [verb, x]
    }) }
  },
  worst: (n) => ({ room: 4, calls: range(0, n).map((i) => (i < n >> 1 ? ['put', 3 * i] : ['atLeast', 3 * (n >> 1) - 4 - (i % 5)])) }),
  approaches: [{ code: { js: `
// An entry is { key, page }, first number and the page below. A page is a list of entries.
const place = (page, number) => {
  let low = 0, high = page.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (page[mid].key < number) low = mid + 1;
    else high = mid;
  }
  return low;
};

class PageStore {
  constructor(room) {
    this.room = room;
    this.least = room >> 1;
    this.top = [];                               //@ begin
    this.count = [1];                            //@ begin
  }
  putBelow(page, number, level) {
    const i = place(page, number + 1);           //@ way
    if (level === 0) {
      if (i && page[i - 1].key === number) return null;   //@ there
      page.splice(i, 0, { key: number, page: null });     //@ write
      this.changed = true;                       //@ write
    } else {
      const entry = page[Math.max(0, i - 1)];
      const right = this.putBelow(entry.page, number, level - 1);
      entry.key = entry.page[0].key;
      if (right) page.splice(Math.max(1, i), 0, { key: right[0].key, page: right });   //@ hang
    }
    if (page.length <= this.room) return null;
    this.count[level]++;                         //@ split
    return page.splice(page.length >> 1);        //@ split
  }
  put(number) {
    this.changed = false;
    const right = this.putBelow(this.top, number, this.count.length - 1);
    if (right) {
      this.top = [this.top, right].map((page) => ({ key: page[0].key, page }));   //@ grow
      this.count.push(1);                        //@ grow
    }
    return this.changed;
  }
  removeBelow(page, number, level) {
    const slot = Math.max(0, place(page, number + 1) - 1);   //@ way
    if (level === 0) {
      this.changed = page[slot]?.key === number;   //@ take
      if (this.changed) page.splice(slot, 1);    //@ take
      return;
    }
    const child = page[slot].page;
    this.removeBelow(child, number, level - 1);
    if (child.length < this.least) {
      const left = page[slot - 1]?.page ?? [], right = page[slot + 1]?.page ?? [];
      if (left.length > this.least) child.unshift(left.pop());         //@ left
      else if (right.length > this.least) child.push(right.shift());   //@ right
      else {
        const a = Math.max(0, slot - 1);         //@ join
        page[a].page.push(...page[a + 1].page);  //@ join
        page.splice(a + 1, 1);                   //@ join
        this.count[level - 1]--;                 //@ join
      }
    }
    for (const entry of page) entry.key = entry.page[0].key;
  }
  remove(number) {
    this.removeBelow(this.top, number, this.count.length - 1);
    if (this.count.length > 1 && this.top.length === 1) {
      this.top = this.top[0].page;               //@ shrink
      this.count.pop();                          //@ shrink
    }
    return this.changed;
  }
  atLeast(number) {
    let page = this.top, best = -1;
    while (page && page.length) {
      const i = place(page, number);             //@ down
      if (i < page.length) best = page[i].key;   //@ down
      page = page[Math.max(0, i - 1)].page;      //@ down
    }
    return best;                                 //@ answer
  }
  pages() {
    return [...this.count].reverse();            //@ count
  }
}
` } }],
}
