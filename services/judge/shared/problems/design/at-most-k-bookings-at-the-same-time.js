// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const MOST = 1000000000
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const list = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)
export default {
  level: 'hard',
  sections: ['range-queries', 'search-trees'],
  call: {
    kind: 'class',
    name: 'BikeRental',
    takes: {
      bikes: { type: 'int', label: 'Bikes in the shop', min: 1, max: 10000, most: 5 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: MOST, least: 1, upTo: 40000, most: 10 },
    },
    does: { book: { takes: { start: 'int', end: 'int' }, gives: 'bool' }, most: { takes: { start: 'int', end: 'int' }, gives: 'int' } },
    valid({ calls }) {
      const odd = calls.find(([, a, b]) => a >= b)
      if (odd) return `The time from ${odd[1]} to ${odd[2]} has no length. The end has to come after the start.`
    },
  },
  examples: [
    { in: { bikes: 2, calls: [['book', 1, 3], ['book', 4, 7], ['book', 2, 5], ['book', 2, 4], ['most', 0, 8], ['book', 3, 4], ['most', 3, 5], ['book', 5, 8], ['book', 6, 8], ['most', 7, 8]] }, out: [true, true, true, false, 2, true, 2, true, false, 1], why: '2 to 5 meets both bookings before it, but one after the other, so two bikes will do. From 2 to 3 both are out, and 2 to 4 is refused. At 3 one comes back, so 3 to 4 is fine.' },
    { in: { bikes: 3, calls: [['book', 0, 5], ['book', 0, 5], ['book', 0, 5], ['book', 4, 6], ['book', 5, 6], ['most', 5, 6], ['most', 4, 6]] }, out: [true, true, true, false, true, 1, 3], why: 'All three bikes are out until 5. 4 to 6 is refused, and it does not count from 5 to 6 either. So only one bike is out then.' },
  ],
  hidden: [
    { name: 'A single booking', in: { bikes: 1, calls: [['book', 0, MOST]] }, breaks: 'A list with a place for each hour. This one booking covers a billion of them.' },
    { name: 'Nothing is booked yet', in: { bikes: 10000, calls: [['most', 0, 9], ['book', 4, 5], ['most', 5, 9], ['most', 0, 9]] }, breaks: 'Searching for the largest number where there is none. Nobody is out then, and that is 0.' },
    { name: 'The end does not count', in: { bikes: 1, calls: [['book', 5, 9], ['book', 2, 5], ['book', 9, 12], ['book', 4, 6], ['most', 9, 10]] }, breaks: 'Comparing with <= where it has to be <. 2 to 5 and 9 to 12 only touch the booking in between.', catches: ['Takes the end for a part of the booking'] },
    { name: 'A refused booking leaves no trace', in: { bikes: 1, calls: [['book', 10, 20], ['book', 15, 30], ['most', 20, 30], ['book', 20, 25]] }, breaks: 'Entering the booking first and never taking it out again. From 20 on the bike is free.', catches: ['Keeps refused bookings'] },
    { name: 'Meets three, one after the other', in: { bikes: 2, calls: [['book', 0, 2], ['book', 3, 5], ['book', 6, 8], ['book', 1, 7], ['most', 0, 8], ['book', 4, 5]] }, breaks: 'Counting the bookings that a request meets. 1 to 7 meets three, but never two at the same moment.', catches: ['Counts all bookings that meet the new one'] },
    { name: 'The busy time lies in the middle', in: { bikes: 2, calls: [['book', 40, 50], ['book', 44, 60], ['book', 10, 90], ['book', 10, 44], ['most', 0, 99], ['most', 50, 70]] }, breaks: 'Looking only at the first hour of a request. At 10 both bikes are there, but from 44 to 50 both are out.', catches: ['Looks only at the beginning', 'Forgets what began earlier'] },
    { name: 'The latest hours', in: { bikes: 2, calls: [['book', MOST - 2, MOST], ['book', 0, MOST], ['most', MOST - 1, MOST], ['book', 500000000, MOST - 1], ['most', 0, 1]] }, breaks: 'A tree that ends before 1,000,000,000, or a middle worked out as half of a sum beyond 32 bits.' },
    { name: 'A thousand calls, by chance', size: 1000, make: 'random', breaks: 'Any slip that shows only with many bookings that begin and end inside of each other.', catches: ['Counts all bookings that meet the new one', 'Takes the end for a part of the booking', 'Keeps refused bookings', 'Looks only at the beginning', 'Forgets what began earlier'] },
    { name: 'Largest size, many questions', size: 40000, make: 'worst', breaks: 'Going through all beginnings and ends for each call. 27,000 times 26,000 of them is 700 million steps.', catches: ['sorted-changes'] },
    { name: 'Largest size, by chance', size: 40000, make: (r, n) => ({ bikes: 40, calls: r.list(n, (i) => { const a = r.int(0, 900000000); return i % 10 < 3 ? ['book', a, a + r.int(1, 5000000)] : ['most', r.int(0, 300000000), MOST - r.int(0, 100000000)] }) }), breaks: 'Going through all beginnings and ends for each call. Here some requests are refused in between.', catches: ['sorted-changes: python, java, cpp'], near: ['sorted-changes: js'] },
  ],
  random(r, n = r.int(6, 9)) {
    const small = n <= 10, last = small ? 8 : 3000
    return { bikes: small ? r.int(1, 3) : 8, calls: r.list(n, () => { const a = r.int(0, last - 1); return [r.chance(small ? 0.7 : 0.5) ? 'book' : 'most', a, r.int(a + 1, small ? last : Math.min(last, a + 120))] }) }
  },
  worst(n) {
    const books = Math.ceil(n / 3)
    return { bikes: 10000, calls: range(0, n).map((i) => { const a = (i * 387420489) % 990000000; return i < books ? ['book', a, a + 1 + ((i * 7919) % 9000000)] : ['most', i, MOST - i] }) }
  },
  approaches: [{ code: { js: `
const SPAN = 2 ** 30;   // more than any hour
const fresh = () => ({ left: null, right: null, more: 0, top: 0 });

class BikeRental {
  constructor(bikes) {
    this.bikes = bikes;
    this.root = fresh();                         //@ begin
  }
  ask(node, low, high, start, end) {
    if (!node) return 0;                         //@ nobody
    if (start <= low && high <= end) return node.top;   //@ whole
    const mid = (low + high) / 2;
    let best = 0;
    if (start < mid) best = this.ask(node.left, low, mid, start, end);
    if (end > mid) best = Math.max(best, this.ask(node.right, mid, high, start, end));
    return node.more + best;                     //@ back
  }
  add(node, low, high, start, end) {
    if (start <= low && high <= end) {
      node.more++;                               //@ cover
      node.top++;                                //@ cover
      return;
    }
    const mid = (low + high) / 2;
    if (start < mid) {
      node.left ??= fresh();                     //@ grow
      this.add(node.left, low, mid, start, end);
    }
    if (end > mid) {
      node.right ??= fresh();                    //@ grow
      this.add(node.right, mid, high, start, end);
    }
    const left = node.left?.top ?? 0, right = node.right?.top ?? 0;   //@ above
    node.top = node.more + Math.max(left, right);   //@ above
  }
  most(start, end) {
    return this.ask(this.root, 0, SPAN, start, end);
  }
  book(start, end) {
    if (this.most(start, end) === this.bikes) return false;   //@ refuse
    this.add(this.root, 0, SPAN, start, end);
    return true;
  }
}
` } }],
}
