// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['tree-techniques', 'offline-methods'],
  call: {
    name: 'howFar',
    takes: {
      numbers: { type: 'int[]', label: 'Numbers from left to right', min: 1, max: 1000000000, least: 1, upTo: 60000, most: 8 },
      games: { type: 'int[][]', label: 'Games (start, limit)', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 4 },
    },
    gives: 'int[][]',
    valid({ numbers, games }) {
      if (new Set(numbers).size < numbers.length) return 'No two numbers in the row may be equal.'
      if (!games.every((game) => game.length === 2 && game[0] < numbers.length)) return 'A game needs two numbers: a place that exists, and its limit.'
    },
  },
  examples: [
    { in: { numbers: [17, 12, 15, 16, 9, 6, 30], games: [[0, 40], [1, 14], [5, 50]] }, out: [[12, 25], [13, 1], [0, 0]], why: 'Game 1 goes 17, 15, 16, 6, 30, with moves of 2, 1, 10 and 24. Game 2 goes 12, 15, 16, 6 and just reaches its limit. In game 3 only one number stands further right, so there is no second closest.' },
    { in: { numbers: [10, 12, 8], games: [[0, 9]] }, out: [[2, 4]], why: '12 and 8 are both 2 away from 10. The smaller one counts as closer, so the second closest is 12. From there only 8 is left, 4 away.' },
  ],
  hidden: [
    { name: 'A single number', in: { numbers: [5], games: [[0, 10]] }, breaks: 'Reading the two ends of the chain as if they were numbers of the row. Nobody can move here.' },
    { name: 'Two numbers', in: { numbers: [3, 8], games: [[0, 100]] }, breaks: 'Sending the first player to the only number that is left. There is a closest one, but no second closest.', catches: ['Takes the only number left as the second closest'] },
    { name: 'As far up as down', in: { numbers: [10, 12, 8, 11], games: [[0, 50]] }, breaks: 'A wrong choice when two are equally far. 11 is the closest to 10, then come 12 and 8, and the smaller one counts as closer.', catches: ['Takes the larger number when two are equally close'] },
    { name: 'Both on the same side', in: { numbers: [20, 19, 17, 30], games: [[0, 50]] }, breaks: 'Comparing only the two direct neighbours in the sorted chain. The closest to 20 is 19, and the second closest is 17 behind it, not 30.', catches: ['Compares only the two direct neighbours'] },
    { name: 'Just at the limit', in: { numbers: [5, 9, 2, 7, 1], games: [[0, 4], [0, 3]] }, breaks: 'Stopping before a move that just reaches the limit. Both games use up all of it, and that is allowed.', catches: ['Forbids a move that just reaches the limit'] },
    { name: 'Room for half a pair', in: { numbers: [20, 19, 17, 30], games: [[0, 10]] }, breaks: 'Moving only in pairs. The first move has length 3, the second would have 13, so the first player moves alone.', catches: ['Moves only in full pairs'] },
    { name: 'A limit of zero', in: { numbers: [4, 6, 9], games: [[0, 0], [1, 0]] }, breaks: 'Moving first and looking at the limit afterwards.' },
    { name: 'From the smallest to the largest', in: { numbers: [1, 500000000, 1000000000], games: [[0, 1000000000]] }, breaks: 'A chain whose lower end has the value 0. That would be closer to 1 than any number of the row.' },
    { name: 'Largest size, one long way down', size: 60000, make: (r, n) => ({ numbers: range(0, n).map((i) => 16000 * (n - i)), games: r.list(Math.min(n, 50000), () => [r.int(0, Math.min(n - 1, 100)), r.int(900000000, 1000000000)]) }), breaks: 'Playing every game move by move. Each of the 50,000 games has about 40,000 moves.', catches: ['play-it', 'Lets the second player begin'] },
    { name: 'Largest size, closing in', size: 60000, make: 'worst', breaks: 'Taking one smaller and one larger number for granted. Large and small ones take turns, and both closest ones always lie on the same side.', catches: ['play-it', 'Compares only the two direct neighbours'] },
    { name: 'Largest size, by chance', size: 60000, make: 'random', breaks: 'Comparing each number with all the others to its right: 1.8 billion steps before the first game begins.', catches: ['play-it', 'Lets the second player begin', 'Compares only the two direct neighbours', 'Moves only in full pairs'] },
  ],
  random(r, n = r.int(1, 8)) {
    const small = n <= 8, width = small ? 2 : Math.floor(1000000000 / n)
    const numbers = r.shuffle(range(0, n)).map((x) => x * width + r.int(1, width))
    return { numbers, games: r.list(small ? r.int(1, 4) : Math.min(n, 50000), () => [r.int(0, n - 1), r.int(0, small ? 25 : 1000000000)]) }
  },
  worst: (n) => ({ numbers: range(0, n).map((i) => (i % 2 ? 1 + 12000 * ((i - 1) / 2) : 1000000000 - 12000 * (i / 2))), games: range(0, Math.min(n, 50000)).map((i) => [i % 50, 1000000000 - i]) }),
  approaches: [{ code: { js: `
function howFar(numbers, games) {
  const n = numbers.length, far = 1e10;
  const v = [...numbers, -far, far];                   //@ begin
  const order = numbers.map((_, place) => place).sort((a, b) => v[a] - v[b]);   //@ begin
  const chain = [n, ...order, n + 1];                  //@ begin
  const before = Array(n + 2).fill(n), after = Array(n + 2).fill(n + 1);   //@ begin
  for (let i = 0; i <= n; i++) {                       //@ begin
    after[chain[i]] = chain[i + 1];                    //@ begin
    before[chain[i + 1]] = chain[i];                   //@ begin
  }
  const near = Array(n).fill(n), second = Array(n).fill(n);   //@ begin
  for (let place = 0; place < n; place++) {
    let low = before[place], high = after[place];      //@ pick
    for (const pick of [near, second]) {               //@ pick
      if (v[place] - v[low] <= v[high] - v[place]) {   //@ pick
        pick[place] = low;
        low = before[low];
      } else {
        pick[place] = high;
        high = after[high];
      }
    }
    after[before[place]] = after[place];               //@ leave
    before[after[place]] = before[place];              //@ leave
  }
  // n stands for "nowhere", and getting there is too far for any limit
  const lone = Array(n + 1).fill(far), levels = [];    //@ pairs
  let to = Array(n + 1).fill(n);                       //@ pairs
  let first = Array(n + 1).fill(far), other = Array(n + 1).fill(0);   //@ pairs
  for (let place = 0; place < n; place++) {            //@ pairs
    const middle = second[place];                      //@ pairs
    if (middle >= n) continue;                         //@ pairs
    lone[place] = Math.abs(v[middle] - v[place]);
    if (near[middle] >= n) continue;
    to[place] = near[middle];
    first[place] = lone[place];
    other[place] = Math.abs(v[to[place]] - v[middle]);
  }
  levels.push({ to, first, other });                   //@ pairs
  for (let pairs = 2; pairs <= n / 2; pairs *= 2) {
    const last = levels[0];                            //@ double
    to = last.to.map((t) => last.to[t]);               //@ double
    first = last.first.map((x, i) => x + last.first[last.to[i]]);   //@ double
    other = last.other.map((x, i) => x + last.other[last.to[i]]);   //@ double
    levels.unshift({ to, first, other });              //@ double
  }
  return games.map(([start, limit]) => {               //@ end
    let place = start, rest = limit, one = 0, two = 0;   //@ start
    for (const { to, first, other } of levels) {       //@ try
      const cost = first[place] + other[place];        //@ try
      if (cost > rest) continue;                       //@ try
      one += first[place];                             //@ jump
      two += other[place];                             //@ jump
      rest -= cost;                                    //@ jump
      place = to[place];                               //@ jump
    }
    if (lone[place] <= rest) {                         //@ ask
      one += lone[place];                              //@ lone
    }
    return [one, two];                                 //@ write
  });
}
` } }],
}
