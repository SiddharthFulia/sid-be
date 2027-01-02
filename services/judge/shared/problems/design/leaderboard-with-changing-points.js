// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['search-trees', 'range-queries'],
  call: {
    kind: 'class',
    name: 'ClimbBoard',
    takes: {
      top: { type: 'int', label: 'Most points', min: 1, max: 10000, most: 8 },
      calls: { type: 'calls', label: 'Calls, one after the other', min: -10000, max: 50000, least: 1, upTo: 50000, most: 14 },
    },
    does: { change: { takes: { climber: 'int', by: 'int' } }, reset: { takes: { climber: 'int' } }, best: { takes: { k: 'int' }, gives: 'int' } },
    valid({ top, calls }) {
      const points = new Map()
      for (const [verb, who, by] of calls) {
        if (who < 1) return `${verb} needs a number from 1 on.`
        if (verb === 'best') continue
        const now = verb === 'reset' ? 0 : (points.get(who) ?? 0) + by
        if (now < 0 || now > top) return `Climber ${who} would have ${now} points. A total stays between 0 and ${top}.`
        points.set(who, now)
      }
    },
  },
  examples: [
    { in: { top: 6, calls: [['change', 1, 4], ['change', 2, 3], ['change', 3, 4], ['change', 4, 1], ['best', 2], ['change', 2, 2], ['best', 2], ['reset', 3], ['best', 3]] }, out: [null, null, null, null, 8, null, 9, null, 10], why: 'First the two with 4 points are best. Then climber 2 has 5, and one of the two with 4 comes next. After the reset 5, 4 and 1 are left.' },
    { in: { top: 5, calls: [['change', 7, 5], ['change', 7, -3], ['change', 8, 3], ['best', 1], ['best', 4]] }, out: [null, null, null, 3, 5], why: 'Climber 7 had 5 points but has only 2 now, so 8 is ahead. Only two climbers have points, and all of theirs count for k = 4.' },
    { in: { top: 3, calls: [['change', 1, 2], ['change', 2, 2], ['change', 3, 2], ['best', 2], ['reset', 1], ['reset', 2], ['best', 2]] }, out: [null, null, null, 4, null, null, 2], why: 'Three climbers share the first place. Only two of them are asked for, so the answer is 4 and not 6.' },
  ],
  hidden: [
    { name: 'Nobody has points', in: { top: 5, calls: [['best', 3], ['reset', 1], ['best', 1]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'One climber', in: { top: 4, calls: [['change', 9, 4], ['best', 1], ['reset', 9], ['best', 1]] }, breaks: 'Code that leaves the old total on the board.', catches: ['Leaves the old total on the board'] },
    { name: 'All have the same points', in: { top: 3, calls: [['change', 1, 3], ['change', 2, 3], ['change', 3, 3], ['best', 1], ['best', 2], ['best', 3]] }, breaks: 'Code that counts equal totals only once.', catches: ['Takes everybody who is level with the k-th', 'Counts equal totals only once'] },
    { name: 'Step by step to the top', in: { top: 4, calls: [['change', 1, 1], ['change', 1, 1], ['change', 1, 1], ['change', 1, 1], ['best', 1]] }, breaks: 'Code that takes the change for the new total.', catches: ['Takes the change for the new total'] },
    { name: 'The best one falls back', in: { top: 8, calls: [['change', 1, 8], ['change', 2, 6], ['change', 3, 2], ['change', 1, -7], ['best', 1], ['best', 2], ['best', 3]] }, breaks: 'Code that takes the change for the new total, or that leaves the old total on the board.', catches: ['Leaves the old total on the board', 'Takes the change for the new total'] },
    { name: 'Back to 0 without a reset', in: { top: 5, calls: [['change', 1, 5], ['change', 1, -5], ['change', 2, 1], ['best', 1], ['best', 2]] }, breaks: 'Code that takes the change for the new total, or that leaves the old total on the board.', catches: ['Leaves the old total on the board', 'Takes the change for the new total'] },
    { name: 'Only one point possible', in: { top: 1, calls: [['change', 1, 1], ['change', 2, 1], ['best', 1], ['best', 5]] }, breaks: 'Code that takes everybody who is level with the k-th.', catches: ['Takes everybody who is level with the k-th', 'Counts equal totals only once'] },
    { name: 'k ends inside a crowd', in: { top: 7, calls: [['change', 1, 7], ['change', 2, 4], ['change', 3, 4], ['change', 4, 4], ['change', 5, 2], ['best', 3], ['best', 4], ['best', 5]] }, breaks: 'Code that counts equal totals only once, or that takes everybody who is level with the k-th.', catches: ['Takes everybody who is level with the k-th', 'Counts equal totals only once'] },
    { name: 'Every number of points once', in: { top: 7, calls: [['change', 1, 1], ['change', 2, 2], ['change', 3, 3], ['change', 4, 4], ['change', 5, 5], ['change', 6, 6], ['change', 7, 7], ['best', 1], ['best', 2], ['best', 3], ['best', 4], ['best', 6], ['best', 7]] }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Largest numbers', in: { top: 10000, calls: [['change', 50000, 10000], ['change', 1, 9999], ['best', 50000], ['change', 50000, -10000], ['best', 1]] }, breaks: 'Code that leaves the old total on the board.', catches: ['Leaves the old total on the board'] },
    { name: 'Nobody has climbed yet', in: { top: 1, calls: [['best', 1]] }, breaks: 'Code that adds up the best ones and does not ask whether there are any.' },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Ways that are right but too slow. “Sort all totals when asked” and “Count the climbers with each number of points” run out of time here in some languages.', catches: ['sort-everybody', 'count-by-points: python', 'Takes everybody who is level with the k-th', 'Leaves the old total on the board'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: '“Sort all totals when asked” and “Count the climbers with each number of points” run out of time here in some languages.', catches: ['sort-everybody', 'count-by-points: python', 'Leaves the old total on the board'] },
  ],
  random(r, n = r.int(5, 13)) {
    const top = n > 13 ? 10000 : r.int(2, 8), people = n > 13 ? n >> 2 : 4, points = Array(people + 1).fill(0)
    return { top, calls: r.list(n, (i) => {
      const who = r.int(1, people), kind = i < n / 3 ? 'change' : r.pick(['change', 'change', 'best', 'best', 'best', 'reset'])
      if (kind === 'best') return ['best', r.int(1, n > 13 ? people : 5)]
      if (kind === 'reset') { points[who] = 0; return ['reset', who] }
      const now = r.int(0, top), by = now - points[who]
      points[who] = now
      return ['change', who, by]
    }) }
  },
  worst(n) {
    const half = Math.ceil(n / 2)
    return { top: 10000, calls: Array.from({ length: n }, (_, i) => (i < half ? ['change', i + 1, ((i * 7919) % 10000) + 1] : i % 8 ? ['best', n - (i % 7)] : ['reset', i - half + 1])) }
  },
  approaches: [{ code: { js: `
class ClimbBoard {
  constructor(top) {
    this.top = top;
    this.people = new Int32Array(top + 1);                //@ begin
    this.sums = new Int32Array(top + 1);                  //@ begin
    this.points = new Map();
  }
  change(climber, by) {
    const old = this.points.get(climber) ?? 0;
    this.enter(old, -1);                                  //@ move
    this.enter(old + by, 1);                              //@ move
    this.points.set(climber, old + by);                   //@ move
  }
  reset(climber) {
    this.change(climber, -(this.points.get(climber) ?? 0));   //@ reset
  }
  enter(points, people) {
    for (let i = this.top + 1 - points; i <= this.top; i += i & -i) {
      this.people[i] += people;
      this.sums[i] += people * points;
    }
  }
  best(k) {
    let at = 0, sum = 0, step = 1;
    while (step * 2 <= this.top) step *= 2;
    for (; step > 0; step >>= 1) {
      const bar = at + step;
      if (bar <= this.top && this.people[bar] <= k) {     //@ look
        k -= this.people[bar];                            //@ take
        sum += this.sums[bar];                            //@ take
        at = bar;                                         //@ take
      }
    }
    return sum + k * (this.top - at);                     //@ rest
  }
}
` } }],
}
