// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'fewestSteps',
    takes: {
      first: { type: 'int', label: 'First jug (litres)', min: 1, max: 1000, most: 8 },
      second: { type: 'int', label: 'Second jug (litres)', min: 1, max: 1000, most: 8 },
      goal: { type: 'int', label: 'Needed (litres)', min: 1, max: 1000, most: 20 },
    },
    gives: 'int',
  },
  examples: [
    { in: { first: 4, second: 5, goal: 2 }, out: 6, why: 'Fill the 5, pour into the 4: 1 litre stays. Empty the 4, pour that litre in, fill the 5 again and top up the 4: 3 litres go, 2 stay.' },
    { in: { first: 7, second: 4, goal: 3 }, out: 2, why: 'Fill the 7 and pour into the 4 until that is full. Then 3 litres are left in the first jug. It does not matter which jug holds them.' },
    { in: { first: 6, second: 4, goal: 3 }, out: -1, why: 'Both jugs hold an even number of litres. So there is always an even number in each of them, whatever you do.' },
    { in: { first: 3, second: 5, goal: 8 }, out: -1, why: 'Two full jugs hold 8 litres together, but the 8 have to be in one jug, and none is that large.' },
  ],
  cases: [
    { name: 'The goal is one of the jugs', in: { first: 3, second: 8, goal: 8 } },
    { name: 'Two equal jugs', in: { first: 5, second: 5, goal: 3 } },
    { name: 'The goal is larger than both jugs', in: { first: 5, second: 7, goal: 9 } },
    { name: 'One litre from 3 and 8', in: { first: 3, second: 8, goal: 1 } },
    { name: 'Better to pour from the small jug', in: { first: 3, second: 7, goal: 6 } },
    { name: 'Better to pour from the large jug', in: { first: 5, second: 8, goal: 6 } },
    { name: 'A jug of one litre', in: { first: 1, second: 6, goal: 4 } },
    { name: 'Common divisor 2, even goal', in: { first: 6, second: 8, goal: 4 } },
    { name: 'The largest jug, filled once', in: { first: 999, second: 1000, goal: 1000 } },
    { name: 'A jug for a single cup', in: { first: 3, second: 1, goal: 2 } },
  ],
  large: [100, 1000],
  random(r, n) {
    if (n) return { first: r.int(Math.ceil(n * 0.7), n), second: r.int(Math.ceil(n * 0.7), n), goal: r.int(1, Math.ceil(n * 0.6)) }
    return { first: r.int(1, 8), second: r.int(1, 8), goal: r.int(1, 9) }
  },
  worst: (n) => ({ first: Math.max(2, n), second: Math.max(1, n - 1), goal: Math.max(1, Math.floor(n / 2)) }),
  approaches: [{ code: { js: `
function fewestSteps(first, second, goal) {
  const ways = [pour(first, second, goal), pour(second, first, goal)];
  const found = ways.filter((steps) => steps > 0);
  return found.length ? Math.min(...found) : -1;         //@ end
}

// From the jug x into the jug y, never back
function pour(first, second, goal) {
  let x = 0, y = 0, steps = 0;                 //@ begin
  while (true) {
    if (y === second) {                        //@ empty
      y = 0;                                   //@ empty
    } else if (x === 0) {                      //@ fill
      x = first;                               //@ fill
    } else {
      const over = Math.min(x, second - y);    //@ pour
      x -= over;                               //@ pour
      y += over;                               //@ pour
    }
    steps++;
    if (x === goal || y === goal) return steps;          //@ hit
    if (x === 0 && y === 0) return -1;         //@ back
  }
}
` } }],
}
