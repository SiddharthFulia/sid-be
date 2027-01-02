// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'hard',
  sections: ['binary-search'],
  call: {
    name: 'triesNeeded',
    takes: {
      cups: { type: 'int', label: 'Cups', min: 1, max: 100, most: 4 },
      floors: { type: 'int', label: 'Floors', min: 1, max: 1000, most: 10 },
    },
    gives: 'int',
  },
  examples: [
    { in: { cups: 2, floors: 6 }, out: 3, why: 'Begin at floor 3. If the cup breaks, try floors 1 and 2 with the other one. If it survives, go on at floor 5, and then at 4 or 6.' },
    { in: { cups: 2, floors: 10 }, out: 4, why: 'Begin at floor 4, and not in the middle. After a break at floor 5 the last cup would need up to 4 more tries, 5 in all.' },
    { in: { cups: 1, floors: 5 }, out: 5, why: 'If the only cup breaks too early, nobody will ever know the border. So go up floor by floor.' },
  ],
  hidden: [
    { name: 'One floor', in: { cups: 1, floors: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One floor and cups to spare', in: { cups: 4, floors: 1 }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Only one cup', in: { cups: 1, floors: 8 }, breaks: 'Code that halves the house again and again, although cups break.', catches: ['Halves the house again and again, although cups break'] },
    { name: 'As many floors as 3 tries can settle', in: { cups: 3, floors: 7 }, breaks: 'Code that counts the better end of each try and not the worse one.', catches: ['Counts the better end of each try and not the worse one'] },
    { name: 'One floor more', in: { cups: 3, floors: 8 }, breaks: 'Code that counts the better end of each try and not the worse one.', catches: ['Counts the better end of each try and not the worse one'] },
    { name: 'The same with two cups', in: { cups: 2, floors: 7 }, breaks: 'Code that halves the house again and again, although cups break.', catches: ['Halves the house again and again, although cups break', 'Counts the better end of each try and not the worse one'] },
    { name: 'More cups than can break', in: { cups: 9, floors: 5 }, breaks: 'Code that counts the better end of each try and not the worse one.', catches: ['Counts the better end of each try and not the worse one'] },
    { name: 'Two cups, 1 floor more than for 4 tries', in: { cups: 2, floors: 11 }, breaks: 'Code that begins in the middle as long as there are two cups.', catches: ['Begins in the middle as long as there are two cups', 'Halves the house again and again, although cups break', 'Counts the better end of each try and not the worse one'] },
    { name: 'Random, size 1,000', size: 1000, make: 'random', breaks: 'Ways that are right but too slow. “Think through every first floor” runs out of time here.', catches: ['try-every-first-floor', 'Goes up in equal steps with each cup', 'Counts the better end of each try and not the worse one'], near: ['table-of-cups-and-floors: python'] },
    { name: 'Hardest, size 1,000', size: 1000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Think through every first floor” runs out of time here.', catches: ['try-every-first-floor', 'Begins in the middle as long as there are two cups', 'Goes up in equal steps with each cup', 'Halves the house again and again, although cups break', 'Counts the better end of each try and not the worse one'] },
  ],
  random: (r, n) => ({ cups: n ? Math.min(100, n) : r.int(1, 4), floors: n ?? r.int(1, 10) }),
  worst: (n) => ({ cups: 2, floors: n }),
  approaches: [{ code: { js: `
function triesNeeded(cups, floors) {
  const cover = new Array(cups + 1).fill(0);         //@ start
  let tries = 0;
  while (cover[cups] < floors) {
    tries++;
    for (let c = cups; c > 0; c--) {
      cover[c] = cover[c - 1] + 1 + cover[c];        //@ grow
    }
  }
  return tries;                                      //@ end
}
` } }],
}
