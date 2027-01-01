// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const BILLION = 1000000000
const times = (k, f) => Array.from({ length: Math.max(0, k) }, (_, i) => f(i))
const cooks = (k) => times(k, () => ['cook'])
export default {
  level: 'medium',
  sections: ['hashing'],
  call: {
    kind: 'class',
    name: 'KitchenQueue',
    takes: { calls: { type: 'calls', label: 'Orders and cooking, in turn', min: 1, max: BILLION, least: 1, upTo: 200000, most: 14 } },
    does: { order: { takes: { table: 'int', dish: 'int' } }, cook: { gives: 'int' } },
  },
  examples: [
    { in: { calls: [['order', 4, 11], ['order', 7, 12], ['order', 4, 13], ['cook'], ['order', 7, 14], ['order', 4, 15], ['cook'], ['cook'], ['order', 4, 16], ['cook'], ['cook'], ['cook']] }, out: [null, null, null, 11, null, null, 13, 15, null, 12, 14, 16], why: 'Dish 13 passes the 12, because 11 of the same table still hangs there. After 15 nothing of table 4 is left. So 16 goes to the end, behind the two orders of table 7.' },
    { in: { calls: [['order', 3, 21], ['order', 1, 22], ['order', 2, 23], ['cook'], ['cook'], ['cook']] }, out: [null, null, null, 21, 22, 23], why: 'Three different tables. Nobody has anyone to join, so they are cooked in the order in which they came.' },
    { in: { calls: [['cook'], ['order', 5, 8], ['cook'], ['cook']] }, out: [-1, null, 8, -1], why: 'At the beginning nothing hangs there, and after dish 8 nothing is left.' },
  ],
  hidden: [
    { name: 'An empty kitchen', in: { calls: [['cook']] }, breaks: 'Taking something out of an empty row. The answer is -1, and the row stays empty.' },
    { name: 'One table after a break', in: { calls: [['order', 1, 5], ['cook'], ['cook'], ['order', 1, 6], ['cook']] }, breaks: 'Believing that a table still stands in the row because it has been there once. Dish 6 is never cooked then.', catches: ['Forgets that a table has left the row'] },
    { name: 'Three orders of one table', in: { calls: [['order', 2, 31], ['order', 2, 32], ['order', 2, 33], ['cook'], ['cook'], ['cook']] }, breaks: 'Joining at the wrong end of the table. The new order goes behind the last one, not behind the first one or in front.', catches: ['Goes behind the first order of its table', 'Cooks the newest order of a table first'] },
    { name: 'Four orders of the table behind', in: { calls: [['order', 5, 35], ['order', 6, 36], ['order', 6, 37], ['order', 5, 38], ['order', 6, 39], ['order', 6, 40], ['cook'], ['cook'], ['cook'], ['cook'], ['cook'], ['cook']] }, breaks: 'Searching from the front and stopping at the first order of the table. The new one has to pass all of them.', catches: ['Goes behind the first order of its table', 'Cooks the newest order of a table first', 'Cooks for the tables in turns'] },
    { name: 'A table between two others', in: { calls: [['order', 1, 41], ['order', 2, 42], ['order', 3, 43], ['order', 2, 44], ['cook'], ['cook'], ['cook'], ['cook']] }, breaks: 'Going to the end, alone or with the whole table. Dish 44 stands before 43, and table 2 keeps its place.', catches: ['Puts every order at the end', 'Moves the whole table to the end'] },
    { name: 'Gone and back again', in: { calls: [['order', 1, 51], ['order', 2, 52], ['cook'], ['order', 1, 53], ['cook'], ['cook']] }, breaks: 'Keeping the old place of a table whose orders are all cooked. Dish 53 comes after the 52.', catches: ['Forgets that a table has left the row'] },
    { name: 'The table in front goes on', in: { calls: [['order', 6, 61], ['order', 7, 62], ['order', 6, 63], ['cook'], ['order', 6, 64], ['cook'], ['cook'], ['cook']] }, breaks: 'Changing to the next table after each dish. As long as table 6 has orders in front, nobody else is served.', catches: ['Cooks for the tables in turns', 'Moves the whole table to the end'] },
    { name: 'The same dish at two tables', in: { calls: [['order', 8, 70], ['order', 9, 70], ['order', 9, 71], ['order', 8, 72], ['cook'], ['cook'], ['cook'], ['cook']] }, breaks: 'Searching for the dish and not for the table. Dish 70 hangs there twice, and the 72 belongs to the first one.', catches: ['Puts every order at the end'] },
    { name: 'Smallest and largest numbers', in: { calls: [['order', BILLION, 1], ['order', 1, BILLION], ['order', BILLION, BILLION], ['cook'], ['cook'], ['cook'], ['cook']] }, breaks: 'A list with one place for each table number. Table 1,000,000,000 would need a billion places.' },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'A table that is not taken out of the map when it leaves. Here tables come and go all the time.', catches: ['Forgets that a table has left the row', 'Puts every order at the end', 'Cooks for the tables in turns'] },
    { name: 'Largest size, one table', size: 200000, make: (r, n) => ({ calls: [...times(n >> 1, (i) => ['order', 77, i + 1]), ...cooks(n - (n >> 1))] }), want: ({ calls }) => calls.map(([verb], i) => (verb === 'order' ? null : i - (calls.length >> 1) < calls.length >> 1 ? i - (calls.length >> 1) + 1 : -1)), breaks: 'Searching for the last order from the front, or going behind the first one. All 100,000 belong to the same table.', catches: ['Goes behind the first order of its table', 'Cooks the newest order of a table first'] },
    { name: 'Largest size, every table once', size: 200000, make: 'worst', want: ({ calls }) => { let k = 0; return calls.map(([verb]) => (verb === 'order' ? null : calls[k++][2])) }, breaks: 'Looking through the row for a table that is not there. With 112,500 orders that makes over 6 billion looks.', catches: ['search-the-row'] },
  ],
  random: (r, n = r.int(3, 13)) => {
    const big = n > 14, names = big ? r.ints(40, 1, BILLION) : r.pick([[1, 2], [1, 2, 3], [2, 5, 8]])
    let dish = 0, waiting = 0
    return { calls: times(n, () => {
      const order = big ? r.chance(0.48) : r.chance(waiting ? 0.6 : 0.9)
      waiting = Math.max(0, waiting + (order ? 1 : -1))
      return order ? ['order', r.pick(names), big ? r.int(1, BILLION) : ++dish] : ['cook']
    }) }
  },
  worst: (n) => { const orders = (n >> 1) + (n >> 4); return { calls: [...times(orders, (i) => ['order', i * 5000 + 7, i + 1]), ...cooks(n - orders)] } },
  approaches: [{ code: { js: `
class KitchenQueue {
  constructor() {
    // Each queue is a list and the place where it begins.
    this.tables = { list: [], front: 0 };        //@ begin
    this.dishes = new Map();                     //@ begin
  }
  order(table, dish) {
    if (!this.dishes.has(table)) {               //@ look
      this.dishes.set(table, { list: [], front: 0 });   //@ line
      this.tables.list.push(table);              //@ line
    }
    this.dishes.get(table).list.push(dish);      //@ add
  }
  cook() {
    if (!this.dishes.size) return -1;            //@ none
    const table = this.tables.list[this.tables.front];   //@ cook
    const queue = this.dishes.get(table);        //@ cook
    const dish = queue.list[queue.front++];      //@ cook
    if (queue.front === queue.list.length) {     //@ cook
      this.dishes.delete(table);                 //@ leave
      this.tables.front++;                       //@ leave
    }
    return dish;                                 //@ cook
  }
}
` } }],
}
