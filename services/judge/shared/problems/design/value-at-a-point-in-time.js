// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['binary-search'],
  call: {
    kind: 'class',
    name: 'PriceBook',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 1, max: 1000000, least: 1, upTo: 50000, most: 12 } },
    does: { change: { takes: { room: 'int', day: 'int', price: 'int' } }, ask: { takes: { room: 'int', day: 'int' }, gives: 'int' } },
    valid({ calls }) {
      const last = new Map()
      for (const [verb, room, day] of calls) {
        if (verb !== 'change') continue
        if (last.get(room) >= day) return `Room ${room}: the change on day ${day} does not come after the one on day ${last.get(room)}.`
        last.set(room, day)
      }
    },
  },
  examples: [
    { in: { calls: [['change', 3, 2, 60], ['change', 3, 5, 75], ['change', 8, 4, 90], ['change', 3, 9, 70], ['change', 3, 12, 80], ['change', 3, 15, 95], ['ask', 3, 10], ['ask', 3, 5], ['ask', 8, 3], ['ask', 3, 20]] }, out: [null, null, null, null, null, null, 70, 75, -1, 95], why: 'On day 10 the price of day 9 still holds. On day 5 the new price holds already. Room 8 has no price before day 4. After day 15 nothing changed any more.' },
    { in: { calls: [['ask', 6, 1], ['change', 6, 4, 50], ['ask', 6, 3], ['ask', 6, 4], ['change', 6, 7, 55], ['ask', 6, 6], ['ask', 6, 7]] }, out: [-1, null, -1, 50, null, 50, 55], why: 'Before day 4 the room has no price. From day 4 to day 6 it costs 50, from day 7 on 55.' },
  ],
  hidden: [
    { name: 'A room nobody knows', in: { calls: [['change', 1, 1, 10], ['ask', 2, 1]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'On the very day of the first change', in: { calls: [['change', 1, 5, 10], ['ask', 1, 5], ['ask', 1, 4], ['ask', 1, 6]] }, breaks: 'Code that knows a price only on the day of a change.', catches: ['Knows a price only on the day of a change', 'Lets a new price hold only from the next day on', 'Gives the first price for the days before it'] },
    { name: 'Asked before and after the next change', in: { calls: [['change', 2, 3, 30], ['ask', 2, 9], ['change', 2, 8, 40], ['ask', 2, 9], ['ask', 2, 7]] }, breaks: 'Code that always gives the newest price of the room.', catches: ['Always gives the newest price of the room', 'Knows a price only on the day of a change'] },
    { name: 'Two rooms on the same day', in: { calls: [['change', 1, 4, 11], ['change', 2, 4, 22], ['ask', 1, 4], ['ask', 2, 4], ['ask', 1, 3]] }, breaks: 'Code that gives the first price for the days before it.', catches: ['Lets a new price hold only from the next day on', 'Gives the first price for the days before it'] },
    { name: 'A room changes more often than the other', in: { calls: [['change', 1, 2, 11], ['change', 2, 1, 20], ['change', 2, 3, 21], ['change', 2, 5, 22], ['ask', 1, 5], ['ask', 2, 4], ['ask', 2, 2]] }, breaks: 'Code that knows a price only on the day of a change, or that always gives the newest price of the room.', catches: ['Always gives the newest price of the room', 'Knows a price only on the day of a change'] },
    { name: 'The price goes back to an old one', in: { calls: [['change', 7, 1, 50], ['change', 7, 2, 60], ['change', 7, 3, 50], ['ask', 7, 2], ['ask', 7, 3], ['ask', 7, 1]] }, breaks: 'Code that lets a new price hold only from the next day on.', catches: ['Always gives the newest price of the room', 'Lets a new price hold only from the next day on'] },
    { name: 'All days from the first to the last', in: { calls: [['change', 1, 2, 5], ['change', 1, 4, 6], ['change', 1, 5, 7], ['ask', 1, 1], ['ask', 1, 2], ['ask', 1, 3], ['ask', 1, 4], ['ask', 1, 5]] }, breaks: 'Code that gives the first price for the days before it, or that lets a new price hold only from the next day on.', catches: ['Always gives the newest price of the room', 'Knows a price only on the day of a change', 'Lets a new price hold only from the next day on', 'Gives the first price for the days before it'] },
    { name: 'Largest numbers', in: { calls: [['change', 1000000, 1000000, 1000000], ['ask', 1000000, 999999], ['ask', 1000000, 1000000]] }, breaks: 'Code that gives the first price for the days before it, or that lets a new price hold only from the next day on.', catches: ['Lets a new price hold only from the next day on', 'Gives the first price for the days before it'] },
    { name: 'No price was ever set', in: { calls: [['ask', 1, 1]] }, breaks: 'Code that looks into the list of a room that nobody has named before.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that knows a price only on the day of a change, or that always gives the newest price of the room.', catches: ['Always gives the newest price of the room', 'Knows a price only on the day of a change', 'Lets a new price hold only from the next day on', 'Gives the first price for the days before it'], near: ['walk-back-from-the-newest: python'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Walk back from the newest change” runs out of time here in Python.', catches: ['walk-back-from-the-newest: python', 'Always gives the newest price of the room'], near: ['walk-back-from-the-newest: js, java'] },
  ],
  random(r, n = r.int(3, 12)) {
    const rooms = n > 12 ? r.int(1, 20) : r.int(1, 2), last = new Map()
    let latest = 1
    return { calls: r.list(n, () => {
      const room = r.int(1, rooms)
      if (r.chance(0.5)) return ['ask', room, r.int(1, latest + 2)]
      const day = (last.get(room) ?? 0) + r.int(1, n > 12 ? 5 : 3)
      last.set(room, day)
      latest = Math.max(latest, day)
      return ['change', room, day, r.int(1, n > 12 ? 1000 : 20) * 5]
    }) }
  },
  worst: (n) => ({ calls: Array.from({ length: n }, (_, i) => (i < n / 2 ? ['change', 1, i + 1, (i % 90) + 10] : ['ask', 1, 1 + (i % 9)])) }),
  approaches: [{ code: { js: `
class PriceBook {
  constructor() {
    this.changes = new Map();                    //@ begin
  }
  change(room, day, price) {
    if (!this.changes.has(room)) this.changes.set(room, []);   //@ change
    this.changes.get(room).push({ day, price });   //@ change
  }
  ask(room, day) {
    const list = this.changes.get(room) ?? [];   //@ open
    let low = 0, high = list.length;             //@ open
    while (low < high) {
      const mid = (low + high) >> 1;             //@ look
      if (list[mid].day <= day) {
        low = mid + 1;                           //@ right
      } else {
        high = mid;                              //@ left
      }
    }
    return low > 0 ? list[low - 1].price : -1;   //@ answer
  }
}
` } }],
}
