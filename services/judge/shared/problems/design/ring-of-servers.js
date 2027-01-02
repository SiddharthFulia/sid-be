// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const some = (n) => (n === 0 ? 'no place' : n === 1 ? 'one place' : `${n} places`)
export default {
  level: 'hard',
  sections: ['hashing', 'binary-search'],
  call: {
    kind: 'class',
    name: 'ServerRing',
    takes: {
      size: { type: 'int', label: 'Places on the ring', min: 1, max: MOST, most: 12 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST - 1, least: 1, upTo: 100000, most: 10 },
    },
    does: { mark: { takes: { server: 'int', place: 'int' }, gives: 'int' }, leave: { takes: { server: 'int' }, gives: 'int' }, holder: { takes: { place: 'int' }, gives: 'int' }, load: { takes: { server: 'int' }, gives: 'int' } },
    valid({ size, calls }) {
      if (calls.some(([verb, a, b]) => (verb === 'mark' ? b : verb === 'holder' ? a : 0) >= size)) return `The places go from 0 to ${size - 1}.`
      if (calls.some(([verb, a]) => verb !== 'holder' && a > 99999)) return 'Server numbers go up to 99,999.'
      if (calls.filter(([verb]) => verb === 'mark').length > 30000) return 'At most 30,000 marks are set.'
    },
  },
  examples: [
    { in: { size: 7, calls: [['mark', 4, 1], ['mark', 9, 5], ['holder', 6], ['mark', 4, 3], ['load', 9], ['mark', 2, 5], ['load', 9], ['leave', 2], ['holder', 5], ['leave', 4]] }, out: [7, 4, 4, 2, 2, 2, 0, 2, 9, 5], why: 'The first mark takes the whole ring. 9 then gets the places 2 to 5. Place 6 lies behind all marks, so it goes on to 0 and 1, and that is 4. The second mark of 4 takes 2 and 3 back. At place 5 the 2 covers the 9, until it leaves again.' },
    { in: { size: 12, calls: [['mark', 6, 11], ['mark', 6, 2], ['mark', 9, 0], ['holder', 1], ['leave', 6], ['load', 9], ['leave', 9], ['holder', 4]] }, out: [12, 0, 1, 6, 11, 12, 12, -1], why: 'The second mark of 6 changes nothing, because 6 holds all places anyway. 9 gets only place 0, as there is a mark right before it, at 11. When 6 leaves, 11 places go to 9. In the end there is no mark.' },
  ],
  hidden: [
    { name: 'Nobody is there', in: { size: 5, calls: [['holder', 3]] }, breaks: 'Looking for the next mark when there is none.' },
    { name: 'Past the end of the ring', in: { size: 20, calls: [['mark', 1, 4], ['mark', 2, 15], ['holder', 16], ['holder', 4], ['holder', 5], ['mark', 3, 2], ['load', 3]] }, breaks: 'Stopping at the last place. 16 to 19 and 0 to 4 belong together, and the mark at 2 takes 16 to 19 and 0 to 2.', catches: ['Stops at the end of the ring', 'Gives each place to the nearest mark'] },
    { name: 'Two marks at one place', in: { size: 30, calls: [['mark', 5, 10], ['mark', 3, 20], ['mark', 8, 20], ['holder', 15], ['mark', 1, 20], ['holder', 15], ['leave', 1], ['leave', 3], ['holder', 15]] }, breaks: 'Keeping one server for each place. Here 3, 8 and 1 meet at 20, and after 1 and 3 have left it is the turn of 8.', catches: ['Lets the newest mark at a place count'] },
    { name: 'Next to a mark of its own', in: { size: 40, calls: [['mark', 9, 30], ['mark', 2, 10], ['mark', 9, 20], ['mark', 2, 5], ['mark', 2, 25], ['load', 2]] }, breaks: 'Counting places that stay where they are. At 20 and at 5 nothing moves, because the same server held the stretch before.', catches: ['Counts places that stay with their server'] },
    { name: 'Leaves with four marks', in: { size: 50, calls: [['mark', 6, 10], ['mark', 6, 11], ['mark', 7, 30], ['mark', 6, 40], ['mark', 4, 41], ['mark', 6, 45], ['leave', 6], ['load', 7], ['load', 4], ['mark', 6, 10]] }, breaks: 'Taking only one mark away, or giving a stretch to a mark of the server that leaves. All of it goes to 7 and 4.', catches: ['Takes only one mark away'] },
    { name: 'The same mark twice', in: { size: 9, calls: [['mark', 3, 6], ['mark', 3, 6], ['mark', 1, 6], ['load', 3], ['leave', 3], ['leave', 3], ['load', 1]] }, breaks: 'Keeping the mark twice, or counting a whole ring as nothing. Both marks are at 6, and 1 holds all 9 places.' },
    { name: 'A ring with one place', in: { size: 1, calls: [['mark', 5, 0], ['mark', 2, 0], ['mark', 7, 0], ['leave', 2], ['holder', 0], ['leave', 5], ['load', 7]] }, breaks: 'A stretch of length 0. From the mark once round to itself is one place here.', catches: ['Lets the newest mark at a place count'] },
    { name: 'The largest ring', in: { size: MOST, calls: [['mark', 99999, MOST - 1], ['mark', 0, 0], ['load', 0], ['mark', 99998, 1], ['leave', 99999], ['load', 99998], ['holder', MOST - 1]] }, breaks: 'Going through the places one by one, or a product of place and server in 32 bits.', catches: ['Gives a mark its place only from the next one on'] },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip that shows only with many marks. Servers leave and come back, and often several meet at one place.', catches: ['Stops at the end of the ring', 'Counts places that stay with their server', 'Lets the newest mark at a place count', 'Takes only one mark away'] },
    { name: 'Largest size, set first and then asked', size: 100000, make: 'worst', breaks: 'Looking at all marks for each question. 30,000 marks and 70,000 questions are 2 billion steps.', catches: ['all-marks'] },
    { name: 'Largest size, marks at random', size: 100000, make: (r, n) => ({ size: MOST, calls: r.list(n, (i) => (i % 10 < 3 ? ['mark', r.int(0, 99999) % (i % 7 ? 100000 : 300), r.int(0, MOST - 1)] : i % 50 === 49 ? ['leave', r.int(0, 299)] : i % 3 ? ['holder', r.int(0, MOST - 1)] : ['load', r.int(0, 299)])) }), breaks: 'Looking at all marks for each question. Here servers with a hundred marks leave as well.', catches: ['all-marks'] },
  ],
  random(r, n = r.int(6, 9)) {
    const small = n <= 10, size = small ? r.int(3, 10) : n, servers = small ? 4 : 40
    return { size, calls: r.list(n, () => {
      const verb = r.pick(['mark', 'mark', 'mark', 'holder', 'load', 'leave']), server = r.int(1, servers)
      return verb === 'mark' ? [verb, server, r.int(0, size - 1)] : verb === 'holder' ? [verb, r.int(0, size - 1)] : verb === 'leave' && r.chance(small ? 0.3 : 0.7) ? ['holder', r.int(0, size - 1)] : [verb, server]
    }) }
  },
  worst(n) {
    const marks = Math.floor(n * 0.3), size = MOST
    return { size, calls: range(0, n).map((i) => (i < marks ? ['mark', (i * 37) % 1000, (i * 618033) % size] : ['holder', (i * 7654321) % size])) }
  },
  approaches: [{ code: { js: `
const WIDE = 100000;    // more than any server number

class ServerRing {
  constructor(size) {
    this.size = size;
    this.marks = [];                             //@ begin
    this.places = new Map();                     //@ begin
    this.held = new Map();                       //@ begin
  }
  find(code) {
    let low = 0, high = this.marks.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.marks[mid] < code) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  holder(place) {
    if (!this.marks.length) return -1;           //@ nobody
    const i = this.find(place * WIDE);           //@ next
    return this.marks[i % this.marks.length] % WIDE;   //@ next
  }
  stretch(place) {
    const n = this.marks.length, i = this.find(place * WIDE);
    const before = Math.floor(this.marks[(i + n - 1) % n] / WIDE);
    return place > before ? place - before : place - before + this.size;
  }
  give(server, count) {
    this.held.set(server, this.load(server) + count);
  }
  mark(server, place) {
    const code = place * WIDE + server, i = this.find(code);
    if (this.marks[i] === code) return 0;        //@ there
    const old = this.holder(place);
    this.marks.splice(i, 0, code);               //@ insert
    if (!this.places.has(server)) this.places.set(server, []);
    this.places.get(server).push(place);         //@ insert
    if (old === server || this.holder(place) !== server) return 0;   //@ same
    const moved = this.stretch(place);           //@ move
    this.give(server, moved);                    //@ move
    this.give(old, -moved);                      //@ move
    return moved;
  }
  leave(server) {
    const places = this.places.get(server) ?? [], total = this.load(server);
    const mine = places.filter((p) => this.holder(p) === server);   //@ stretches
    const stretches = mine.map((p) => [p, this.stretch(p)]);        //@ stretches
    for (const p of places) this.marks.splice(this.find(p * WIDE + server), 1);   //@ out
    for (const [p, length] of stretches) this.give(this.holder(p), length);       //@ hand
    this.places.delete(server);
    this.held.delete(server);
    return total;                                //@ total
  }
  load(server) {
    return this.held.get(server) ?? 0;           //@ load
  }
}
` } }],
}
