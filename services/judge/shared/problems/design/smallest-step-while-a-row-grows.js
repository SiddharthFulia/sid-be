// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const TOP = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const halfway = (i) => { let part = 0, unit = 0.5; for (; i > 0; i >>= 1, unit /= 2) part += (i & 1) * unit; return Math.floor(part * TOP) }
export default {
  level: 'hard',
  sections: ['heaps', 'linked-lists'],
  call: {
    kind: 'class',
    name: 'StoneRow',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: -1, max: TOP, least: 1, upTo: 250000, most: 9 } },
    does: { put: { takes: { behind: 'int', height: 'int' } }, step: { takes: {}, gives: 'int' }, closest: { takes: {}, gives: 'int' } },
    valid({ calls }) {
      let stones = 0
      for (const [verb, behind, height] of calls) {
        if (verb !== 'put') continue
        if (behind >= stones) return '`behind` is -1 or the number of a stone that lies there already.'
        if (height < 0) return 'No stone has a height below 0.'
        stones++
      }
    },
  },
  examples: [
    { in: { calls: [['put', -1, 50], ['step'], ['put', 0, 72], ['put', 0, 59], ['step'], ['put', 0, 81], ['step'], ['closest']] }, out: [null, -1, null, null, 9, null, 13, 9], why: 'After three stones the path is 50, 59, 72 with the steps 9 and 13. Then 81 is laid between 50 and 59. The step of 9 is gone, and the smallest one is now 13, between 59 and 72. But 50 and 59 are still both in the path, so `closest()` is 9.' },
    { in: { calls: [['put', -1, 8], ['put', -1, 8], ['step'], ['put', 1, 20], ['step'], ['put', -1, 13], ['closest'], ['put', 0, 6], ['step']] }, out: [null, null, 0, null, 12, null, 0, null, 2], why: 'Stone 1 is laid in front of stone 0. When stone 2 comes behind stone 1, it parts the two stones of height 8. At the end the heights are 13, 8, 20, 8, 6.' },
  ],
  hidden: [
    { name: 'No stone at all', in: { calls: [['step']] }, breaks: 'Looking at the top of an empty heap. Without two stones there is no step, and the answer is -1.' },
    { name: 'A single stone', in: { calls: [['put', -1, 7], ['closest'], ['step'], ['put', 0, 7], ['closest']] }, breaks: 'Starting with 0 or a huge number as the smallest difference. One stone has no partner, and then there are two that are alike.' },
    { name: 'The smallest step is broken twice', in: { calls: [['put', -1, 40], ['put', 0, 41], ['put', 0, 90], ['step'], ['put', 0, 43], ['step'], ['put', 0, 400], ['step']] }, breaks: 'Keeping a step in the heap after a stone came between. First 40 and 41 are parted, then 40 and 43.', catches: ['Keeps a step that was broken'] },
    { name: 'The number is not the place', in: { calls: [['put', -1, 100], ['put', -1, 130], ['put', -1, 170], ['put', 0, 101], ['step'], ['put', 2, 134], ['step']] }, breaks: 'Laying the stone behind place 0 and not behind stone 0. Stone 0 lies at the end here, because the others came in front.', catches: ['Takes the number for a place'] },
    { name: 'Alike, but far apart', in: { calls: [['put', -1, 64], ['put', 0, 5], ['put', 1, 300], ['put', 2, 64], ['step'], ['closest']] }, breaks: 'Comparing a new stone only with its neighbours. The two stones of height 64 lie at both ends, and their difference is 0.', catches: ['Asks only neighbours for the closest two'] },
    { name: 'Close on both sides of a border', in: { calls: [['put', -1, 31], ['put', 0, 0], ['put', 1, 127], ['put', 2, 32], ['closest'], ['put', 3, 128], ['closest'], ['put', 0, 32], ['closest']] }, breaks: 'Looking only into the drawer of the stone itself. 31 and 32 lie in different drawers, whatever the width, and still they are 1 apart.', catches: ['Looks only into its own drawer'] },
    { name: 'Downhill', in: { calls: [['put', -1, 900], ['put', 0, 500], ['put', 1, 200], ['step'], ['closest'], ['put', 2, 190], ['step']] }, breaks: 'Taking the next height minus the last one without looking at the sign. Downhill that is negative, and no step is.', catches: ['Forgets that a step can go down'] },
    { name: 'Only the step behind it is small', in: { calls: [['put', -1, 60], ['put', -1, 64], ['step'], ['put', -1, 66], ['step'], ['put', 2, 65], ['step']] }, breaks: 'Noting only the step in front of a new stone. Here every stone comes to the front and has a neighbour behind it only.', catches: ['Notes only the step in front'] },
    { name: 'The lowest and the highest', in: { calls: [['put', -1, 0], ['put', 0, TOP], ['step'], ['closest'], ['put', 0, TOP / 2], ['step'], ['put', 2, 1], ['step'], ['closest']] }, breaks: 'A start value that is too small. The first two stones are 1,000,000,000 apart, and this is the answer.' },
    { name: 'Two paths in one', in: { calls: [['put', -1, 10], ['put', 0, 12], ['step'], ['put', 0, 1000], ['step'], ['closest'], ['put', 2, 1009], ['step'], ['closest']] }, breaks: 'Mixing up the two questions. A step that is broken no longer counts for `step()`, but for `closest()` its stones are as close as before.', catches: ['Keeps a step that was broken'] },
    { name: 'Largest size, always halfway between', size: 250000, make: 'worst', breaks: 'Walking along the whole path for each question. There are 225,000 stones, and the smallest difference gets smaller again and again.', catches: ['along-the-path'], near: ['sorted-heights'] },
    { name: 'Largest size, from the top down', size: 250000, make: (r, n) => ({ calls: range(0, n).map((i) => (i % 50 === 49 ? [i % 100 === 99 ? 'step' : 'closest'] : ['put', r.int(-1, i - Math.floor(i / 50) - 1), TOP - 3999 * i - r.int(0, 2000)])) }), breaks: 'Keeping all heights in one sorted list. Every new one is the lowest, so all others move by one place, 245,000 of them at the end.', catches: ['along-the-path', 'sorted-heights: python, cpp'], near: ['sorted-heights: java, js'] },
    { name: 'Largest size, by chance', size: 250000, make: 'random', breaks: 'Walking along the whole path for each question. With so many stones two of them soon have the same height.', catches: ['along-the-path'], near: ['sorted-heights'] },
  ],
  random(r, n = r.int(2, 9)) {
    const small = n <= 9, top = small ? r.pick([6, 40, 300]) : TOP, calls = []
    for (let i = 0, stones = 0; i < n; i++) {
      if ((small && i < 2) || r.chance(0.5)) calls.push(['put', r.int(-1, stones++ - 1), r.int(0, top)])
      else calls.push([r.chance(0.6) ? 'step' : 'closest'])
    }
    return { calls }
  },
  worst(n) {
    const calls = []
    for (let i = 0, k = 0; i < n; i++) {
      if (i < 0.9 * n || i % 50 === 0) { calls.push(['put', k ? ((k * 7919) % k + (k >> 1)) % k : -1, halfway(k + 1)]); k++ }
      else calls.push([i % 2 ? 'step' : 'closest'])
    }
    return { calls }
  },
  approaches: [{ code: { js: `
class StoneRow {
  constructor() {
    this.height = [0];                           //@ begin
    this.behind = [0];                           //@ begin
    this.steps = new Heap();                     //@ begin
    this.drawers = new Map();                    //@ begin
    this.shift = 30;                             //@ begin
    this.nearest = -1;                           //@ begin
  }
  put(behind, height) {
    const left = behind + 1, me = this.height.length, right = this.behind[left];
    this.height.push(height);                    //@ link
    this.behind.push(right);                     //@ link
    this.behind[left] = me;                      //@ link
    if (left > 0) this.steps.push([Math.abs(height - this.height[left]), left, me]);   //@ before
    if (right > 0) this.steps.push([Math.abs(height - this.height[right]), me, right]);   //@ after
    if (this.nearest !== 0) this.shelve(height);
  }
  shelve(height) {
    const key = height >> this.shift;
    for (let k = key - 2; k <= key + 2; k++) {
      const other = this.drawers.get(k);
      if (other === undefined) continue;
      const gap = Math.abs(other - height);      //@ look
      if (this.nearest < 0 || gap < this.nearest) this.nearest = gap;   //@ less
    }
    this.drawers.set(key, height);               //@ shelve
    if (this.nearest > 0 && this.nearest < 2 ** this.shift) {
      this.shift = 31 - Math.clz32(this.nearest);   //@ narrow
      this.drawers = new Map();                  //@ narrow
      for (const h of this.height.slice(1)) this.drawers.set(h >> this.shift, h);   //@ narrow
    }
  }
  step() {
    const { list } = this.steps;
    while (list.length && this.behind[list[0][1]] !== list[0][2]) this.steps.pop();   //@ drop
    return list.length ? list[0][0] : -1;        //@ top
  }
  closest() {
    return this.nearest;                         //@ ask
  }
}
class Heap {
  constructor() { this.list = []; }
  push(entry) {
    const a = this.list;
    let i = a.push(entry) - 1;
    for (; i > 0 && a[(i - 1) >> 1][0] > entry[0]; i = (i - 1) >> 1) a[i] = a[(i - 1) >> 1];
    a[i] = entry;
  }
  pop() {
    const a = this.list, last = a.pop();
    if (a.length === 0) return;
    let i = 0;
    for (let c = 1; c < a.length; c = 2 * i + 1) {
      if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++;
      if (a[c][0] >= last[0]) break;
      a[i] = a[c];
      i = c;
    }
    a[i] = last;
  }
}
` } }],
}
