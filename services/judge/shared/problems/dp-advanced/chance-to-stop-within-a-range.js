// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['sliding-window'],
  call: {
    name: 'chanceOfNoSpill',
    takes: {
      enough: { type: 'int', label: 'Enough litres', min: 0, max: 100000, most: 5 },
      stroke: { type: 'int', label: 'Largest stroke', min: 1, max: 1000, most: 4 },
      room: { type: 'int', label: 'Room in litres', min: 0, max: 200000, most: 12 },
    },
    gives: 'double',
  },
  examples: [
    { in: { enough: 4, stroke: 3, room: 5 }, out: 0.802469, why: 'The pump stops at 4, 5 or 6 litres. Only 6 are too much, and that happens in 16 of 81 cases. 65 / 81 is about 0.802469.' },
    { in: { enough: 5, stroke: 2, room: 5 }, out: 0.65625, why: 'The pump stops at 5 or at 6 litres. In 21 of 32 cases it hits the 5 exactly.' },
    { in: { enough: 1, stroke: 4, room: 2 }, out: 0.5, why: 'One stroke is always enough. With 1 or 2 litres nothing spills, with 3 or 4 it does.' },
    { in: { enough: 4, stroke: 3, room: 3 }, out: 0, why: 'The pump does not stop before 4 litres, and the barrel holds only 3.' },
  ],
  hidden: [
    { name: 'Nothing is needed', in: { enough: 0, stroke: 3, room: 2 }, breaks: 'Code that lets the pump go on when there is enough.', catches: ['Lets the pump go on when there is enough'] },
    { name: 'Nothing is needed, and no room', in: { enough: 0, stroke: 3, room: 0 }, breaks: 'Code that takes all amounts at the end as equally likely.', catches: ['Takes all amounts at the end as equally likely'] },
    { name: 'Always one litre', in: { enough: 5, stroke: 1, room: 5 }, breaks: 'Code that never lets an amount fall out of the sum.', catches: ['Never lets an amount fall out of the sum'] },
    { name: 'Room for the largest last stroke', in: { enough: 4, stroke: 3, room: 6 }, breaks: 'Code that lets the pump go on when there is enough, or that never lets an amount fall out of the sum.', catches: ['Lets the pump go on when there is enough', 'Never lets an amount fall out of the sum'] },
    { name: 'Hit it exactly', in: { enough: 3, stroke: 3, room: 3 }, breaks: 'Code that counts the rows of strokes instead of their chances.', catches: ['Takes all amounts at the end as equally likely', 'Counts the rows of strokes instead of their chances'] },
    { name: 'One litre less than the most', in: { enough: 5, stroke: 4, room: 7 }, breaks: 'Code that counts the rows of strokes instead of their chances, or that takes all amounts at the end as equally likely.', catches: ['Lets the pump go on when there is enough', 'Takes all amounts at the end as equally likely', 'Counts the rows of strokes instead of their chances', 'Never lets an amount fall out of the sum'] },
    { name: 'A barrel far too large', in: { enough: 2, stroke: 2, room: 12 }, breaks: 'Code that lets the pump go on when there is enough, or that never lets an amount fall out of the sum.', catches: ['Lets the pump go on when there is enough', 'Never lets an amount fall out of the sum'] },
    { name: 'Twenty litres, exactly', in: { enough: 20, stroke: 6, room: 20 }, breaks: 'Code that counts the rows of strokes instead of their chances, or that takes all amounts at the end as equally likely.', catches: ['Takes all amounts at the end as equally likely', 'Counts the rows of strokes instead of their chances', 'Never lets an amount fall out of the sum'] },
    { name: 'Strokes larger than the need', in: { enough: 6, stroke: 1000, room: 500 }, breaks: 'Code that counts the rows of strokes instead of their chances, or that takes all amounts at the end as equally likely.', catches: ['Lets the pump go on when there is enough', 'Takes all amounts at the end as equally likely', 'Counts the rows of strokes instead of their chances'] },
    { name: 'Enough from the start', in: { enough: 0, stroke: 1, room: 200000 }, breaks: 'Code that always pumps once before it looks whether there is enough.' },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Follow every row of strokes” runs out of time here.', catches: ['follow-every-row-of-strokes', 'Lets the pump go on when there is enough', 'Takes all amounts at the end as equally likely', 'Counts the rows of strokes instead of their chances', 'Never lets an amount fall out of the sum'], near: ['share-out-each-amount: python'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Follow every row of strokes” runs out of time here.', catches: ['follow-every-row-of-strokes', 'Lets the pump go on when there is enough', 'Takes all amounts at the end as equally likely', 'Counts the rows of strokes instead of their chances', 'Never lets an amount fall out of the sum'], near: ['share-out-each-amount: python'] },
  ],
  random(r, n) {
    const enough = n ?? r.int(0, 5), stroke = n ? r.int(2, Math.max(3, Math.min(1000, Math.floor(n / 10)))) : r.int(1, 4)
    return { enough, stroke, room: Math.max(0, enough + r.int(n ? 0 : -1, stroke - 1)) }
  },
  worst(n) {
    const stroke = Math.max(3, Math.min(1000, Math.floor(n / 10)))
    return { enough: n, stroke, room: n + Math.floor(stroke / 2) }
  },
  approaches: [{ code: { js: `
function chanceOfNoSpill(enough, stroke, room) {
  const chance = [1];
  let sum = 0;                                       //@ start
  for (let litres = 1; litres < enough + stroke; litres++) {
    if (litres - 1 < enough) sum += chance[litres - 1];   //@ in
    if (litres > stroke) sum -= chance[litres - 1 - stroke];   //@ out
    chance.push(sum / stroke);                       //@ mean
  }
  return chance.slice(enough, room + 1).reduce((a, b) => a + b, 0);   //@ end
}
` } }],
}
