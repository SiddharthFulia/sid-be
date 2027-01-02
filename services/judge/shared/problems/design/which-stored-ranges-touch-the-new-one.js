// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const LAST = 999999
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function mixed(r, n, last, long, share) {
  const open = [], at = new Map(), calls = []
  while (calls.length < n) {
    const roll = r.int(0, 999) / 1000
    if (roll < share) { const a = r.int(0, last); calls.push(['touching', a, Math.min(last, a + r.int(0, long))]) }
    else if (open.length && roll < share + 0.3 * (1 - share)) { const i = r.int(0, open.length - 1), a = open[i]; open[i] = open.at(-1); open.pop(); at.delete(a); calls.push(['close', a]) }
    else { const a = r.int(0, last); if (at.has(a)) { calls.push(['touching', a, a]); continue } at.set(a, true); open.push(a); calls.push(['open', a, Math.min(last, a + r.int(0, long))]) }
  }
  return { calls }
}
export default {
  level: 'hard',
  sections: ['range-queries', 'search-trees'],
  call: {
    kind: 'class',
    name: 'Road',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: LAST, least: 1, upTo: 200000, most: 9 } },
    does: { open: { takes: { first: 'int', last: 'int' } }, close: { takes: { first: 'int' } }, touching: { takes: { first: 'int', last: 'int' }, gives: 'int[]' } },
    valid({ calls }) {
      const open = new Set()
      for (const [verb, from, to] of calls) {
        if (verb !== 'close' && from > to) return '`first` is never larger than `last`.'
        if (verb === 'open') { if (open.has(from)) return 'Two open sites never have the same first metre.'; open.add(from) }
        if (verb === 'close' && !open.delete(from)) return 'Only a site that is open can be closed.'
      }
    },
  },
  examples: [
    { in: { calls: [['open', 1, 5], ['open', 3, 3], ['open', 6, 7], ['touching', 4, 6], ['touching', 3, 3], ['close', 1], ['touching', 4, 5], ['touching', 2, 3]] }, out: [null, null, null, [1, 6], [1, 3], null, [], [3]], why: 'The stretch 4 to 6 shares metre 4 with the site 1 to 5, and metre 6 with the site 6 to 7. The site at metre 3 ends just before it. Once the first site is closed, nothing lies on 4 and 5.' },
    { in: { calls: [['open', 250, 250], ['open', 40, 900], ['touching', 250, 260], ['touching', 901, 950], ['open', 700, 710], ['close', 40], ['touching', 0, 705]] }, out: [null, null, [40, 250], [], null, null, [250, 700]], why: 'The long site opened later, but it begins farther to the left, so it is named first. It ends at 900, and 901 is the metre after it.' },
  ],
  hidden: [
    { name: 'An empty road', in: { calls: [['touching', 0, LAST]] }, breaks: 'Returning something else than an empty list when no site is open.' },
    { name: 'From the first metre to the last', in: { calls: [['open', 0, LAST], ['touching', 0, 0], ['touching', LAST, LAST], ['touching', 500000, 500000]] }, breaks: 'Looking for sites that begin inside the stretch. This one begins at metre 0 and lies over the whole road.', catches: ['Looks only for sites that begin in the stretch'] },
    { name: 'One metre is enough', in: { calls: [['open', 10, 20], ['open', 30, 40], ['touching', 20, 30], ['touching', 21, 29], ['touching', 0, 10], ['touching', 0, 9], ['close', 30], ['open', 30, 35], ['touching', 36, 50]] }, breaks: 'Leaving out sites that only share the first or the last metre with the stretch.', catches: ['Wants more than one common metre'] },
    { name: 'A long one behind short ones', in: { calls: [['open', 5, 90], ['open', 20, 21], ['open', 40, 42], ['open', 60, 61], ['touching', 70, 75], ['touching', 41, 80]] }, breaks: 'Going back from the stretch and stopping at the first site that ends too early. Behind it a longer one can begin.', catches: ['Stops at the first site that ends too early'] },
    { name: 'Inside the stretch', in: { calls: [['open', 300, 310], ['open', 200, 900], ['open', 450, 460], ['touching', 250, 500], ['touching', 320, 440]] }, breaks: 'Asking only whether the two ends of the stretch lie on a site. The sites 300 to 310 and 450 to 460 lie between them.', catches: ['Looks only at the two ends of the stretch'] },
    { name: 'The last one comes first', in: { calls: [['open', 77, 78], ['open', 55, 80], ['open', 66, 79], ['open', 11, 77], ['touching', 77, 77], ['touching', 78, 100], ['close', 66], ['open', 66, 66], ['touching', 79, 79]] }, breaks: 'Returning the sites in the order in which they opened. Here they opened in quite another order.', catches: ['Names them in the order of opening'] },
    { name: 'Closed beside a longer one', in: { calls: [['open', 8, 100], ['open', 9, 12], ['close', 9], ['touching', 50, 60], ['open', 9, 70], ['close', 8], ['touching', 65, 90], ['touching', 71, 90]] }, breaks: 'Clearing a whole group when one of its sites closes. The neighbour that begins one metre before is still open.', catches: ['Clears all notes above a closed site'] },
    { name: 'Opened again, but shorter', in: { calls: [['open', 64, 640], ['close', 64], ['open', 64, 70], ['touching', 100, 200], ['touching', 70, 71], ['close', 64], ['touching', 64, 64]] }, breaks: 'Keeping the old end when a site begins at the same metre again. The new one ends at 70 and not at 640.', catches: ['Keeps the old end of a site'] },
    { name: 'All over each other', in: { calls: [['open', 1, 9], ['open', 2, 8], ['open', 3, 7], ['open', 4, 6], ['open', 5, 5], ['touching', 5, 5], ['touching', 8, 8], ['close', 2], ['touching', 7, 8]] }, breaks: 'Finding only one of several sites. All five lie on metre 5.' },
    { name: 'Largest size, three long ones far back', size: 200000, make: 'worst', breaks: 'Going along the road from the start. The questions are about its end, and three sites that reach this far begin at the other end.', catches: ['metre-by-metre', 'blocks: python'], near: ['blocks: cpp, java, js'] },
    { name: 'Largest size, open and close', size: 200000, make: (r, n) => { const base = mixed(r, n, LAST, 12, 0.25); return base }, breaks: 'Going along the road from the start. 50,000 questions ask for some place, half a million metres on average.', catches: ['metre-by-metre'], near: ['blocks'] },
    { name: 'Largest size, many long ones are closed', size: 200000, make: (r, n) => { const k = Math.max(1, Math.floor(0.3 * n)); return { calls: range(0, n).map((i) => (i < k ? ['open', 16 * i, LAST - (i % 7)] : i < 2 * k - 2 ? ['close', 16 * (i - k + 1)] : ['touching', LAST - 9 + (i % 5), LAST - (i % 4)])) } }, breaks: 'Leaving the old latest end in the groups above a closed site. Each question then walks down to 60,000 long sites, and all but two closed long ago.', catches: ['metre-by-metre'], near: ['blocks'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Going along the road from the start, for some 90,000 questions. Nearly all sites there end much too early.', catches: ['metre-by-metre'], near: ['blocks'] },
  ],
  random(r, n = r.int(3, 8)) {
    if (n > 9) return mixed(r, n, LAST, 20, 0.45)
    const last = r.pick([7, 7, 15, 90])
    return mixed(r, n, last, r.pick([2, last >> 1]), 0.4)
  },
  worst: (n) => ({ calls: range(0, n).map((i) => (i < 3 ? ['open', 1000 * i + 5, LAST - i] : i < 0.4 * n ? ['open', 3000 + 12 * i, 3000 + 12 * i + (i % 30)] : ['touching', LAST - 500 + (i % 400), LAST - 500 + (i % 400) + (i % 90)])) }),
  approaches: [{ code: { js: `
const SIZE = 1 << 20;

class Road {
  constructor() {
    this.latest = new Int32Array(2 * SIZE).fill(-1);   //@ begin
  }
  open(first, last) {
    this.latest[first + SIZE] = last;            //@ open
    for (let part = (first + SIZE) >> 1; part > 0 && this.latest[part] < last; part >>= 1) {
      this.latest[part] = last;                  //@ raise
    }
  }
  close(first) {
    this.latest[first + SIZE] = -1;              //@ close
    for (let part = (first + SIZE) >> 1; part > 0; part >>= 1) {
      this.latest[part] = Math.max(this.latest[2 * part], this.latest[2 * part + 1]);   //@ again
    }
  }
  touching(first, last) {
    const found = [];
    this.visit(1, 0, SIZE, first, last, found);
    return found;
  }
  visit(part, begin, width, first, last, found) {
    if (begin > last || this.latest[part] < first) return;   //@ skip
    if (width === 1) {
      found.push(begin);                         //@ found
      return;
    }
    const half = width >> 1;
    this.visit(2 * part, begin, half, first, last, found);   //@ deeper
    this.visit(2 * part + 1, begin + half, half, first, last, found);   //@ deeper
  }
}
` } }],
}
