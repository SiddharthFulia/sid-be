// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (k) => Array.from({ length: k }, (_, i) => i)
const spots = (park, sign) => park.flatMap((row, r) => [...row].flatMap((x, c) => (x === sign ? [[r, c]] : [])))
function crowd(r, n, people, boxes, hedges) {
  const part = Math.min(1, (n * n * 0.9) / (people + boxes + hedges)), cells = Array(n * n).fill('.')
  const signs = [...Array(Math.floor(people * part)).fill('P'), ...Array(Math.floor(boxes * part)).fill('S'), ...Array(Math.floor(hedges * part)).fill('#')]
  r.shuffle(upTo(n * n)).slice(0, signs.length).forEach((i, k) => { cells[i] = signs[k] })
  return { park: upTo(n).map((i) => cells.slice(i * n, (i + 1) * n).join('')) }
}
function corridor(n) {
  const cells = upTo(n).map(() => Array(n).fill('#')), way = []
  for (let r = 0; r < n; r += 2) {
    const left = r % 4 === 0
    for (const c of upTo(n)) way.push([r, left ? c : n - 1 - c])
    if (r + 2 < n) way.push([r + 1, left ? n - 1 : 0])
  }
  const k = Math.min(200, Math.floor(way.length * 0.44))
  way.forEach(([r, c], i) => { cells[r][c] = i < k ? 'P' : i >= way.length - k ? 'S' : '.' })
  return { park: cells.map((row) => row.join('')) }
}
export default {
  level: 'very hard',
  sections: ['binary-search', 'matrices'],
  call: {
    name: 'secondsToShelter',
    takes: { park: { type: 'string[]', label: 'Rows of the map', least: 1, upTo: 30, most: 5 } },
    gives: 'int',
    valid({ park }) {
      if (!park[0].length || park.some((row) => row.length !== park[0].length)) return 'All rows of the map need the same number of squares, at least one.'
      if (park[0].length > 30) return 'At most 30 squares in a row, please.'
      if (park.some((row) => /[^#.PS]/.test(row))) return 'Use . for a free square, # for a hedge, P for a person and S for a box.'
      if (spots(park, 'P').length > 200 || spots(park, 'S').length > 200) return 'At most 200 people and 200 boxes, please.'
    },
  },
  examples: [
    { in: { park: ['...P..', 'PS#...', '.###SS', '.P..##'] }, out: 7, why: 'The person in the last row needs 4 seconds to the box on the left, but 10 and 11 to the others, so he takes it. For the one right beside that box it is 7 seconds to the next one.' },
    { in: { park: ['P..', '#.S', 'P.#'] }, out: -1, why: 'Both can get to the box, but only one of them fits in.' },
    { in: { park: ['SPS.P'] }, out: 2, why: 'One goes to the box on his left in 1 second, and the other one needs 2 seconds to the box in the middle.' },
  ],
  hidden: [
    { name: 'Nobody in the park', in: { park: ['.S', '#.'] }, breaks: 'Code that takes at least one person for granted. Nobody has to go anywhere, so it takes 0 seconds.' },
    { name: 'Right beside it', in: { park: ['SP'] }, breaks: 'Beginning the range too high, or ending it too early. One second is enough here, and 0 seconds are not.' },
    { name: 'A hedge in between', in: { park: ['P#S', '.#.'] }, breaks: 'Counting rows and columns instead of walking. On paper the box is two squares away, but nobody gets there.', catches: ['Measures straight through the hedges', 'Forgets those who get no box'] },
    { name: 'One box too few', in: { park: ['S.P', 'P..', '..S', 'P.#'] }, breaks: 'Letting two people into one box, or only looking after those who get one.', catches: ['Lets several people into one box', 'Forgets those who get no box'] },
    { name: 'All in one row', in: { park: ['SS.PP'] }, breaks: 'Giving the nearest pair its box first. Then the other one has to walk 4 seconds, and 3 are enough.', catches: ['The nearest pair goes first', 'Takes people for hedges'] },
    { name: 'First come, first served', in: { park: ['S.P', '#SP'] }, breaks: 'Going through the people in the order of the map. The first one may take the lower box, but for the other one that is the only one near enough.', catches: ['Everybody takes the nearest free box in turn'] },
    { name: 'Round the outside', in: { park: ['P....', '.###.', '#S...'] }, breaks: 'Searching only up to rows plus columns. The way round the hedge takes 9 seconds on a map of 3 by 5.', catches: ['Looks only up to rows plus columns', 'Measures straight through the hedges'] },
    { name: 'Down, along and up again', in: { park: ['.#P..', '#.#..', 'S..#.', '.#...'] }, breaks: 'Searching only up to rows plus columns. This walk has 10 steps, and the map is 4 by 5.', catches: ['Looks only up to rows plus columns'] },
    { name: 'Past the others', in: { park: ['#P#.', 'SPS#', '#.##'] }, breaks: 'Taking people for hedges. The upper one has to get past the other one, whichever box he goes to.', catches: ['Takes people for hedges'] },
    { name: 'Eight and eight', size: 12, make: (r, n) => crowd(r, n, 8, 8, 20), breaks: 'Giving boxes away in turn. Among eight people there is nearly always one who would need another one more.' },
    { name: 'Thirteen and thirteen', size: 15, make: (r, n) => crowd(r, n, 13, 13, 25), breaks: 'Trying every way to share out the boxes. For 13 people there are more than 6 billion.', catches: ['every-sharing'] },
    { name: 'Largest size, one long corridor', size: 30, make: (r, n) => corridor(n), want: ({ park }) => park.join('').replace(/#/g, '').length - spots(park, 'P').length, breaks: 'Looking only up to rows plus columns, or giving the nearest boxes away first. Everybody wants the same box here.', catches: ['every-sharing', 'Looks only up to rows plus columns', 'The nearest pair goes first'] },
    { name: 'Largest size, by chance', size: 30, make: (r, n) => crowd(r, n, 200, 200, 40), breaks: 'Trying every way to share out the boxes, with 200 people.', catches: ['every-sharing', 'Everybody takes the nearest free box in turn'] },
    { name: 'Largest size, one box missing', size: 30, make: (r, n) => crowd(r, n, 200, 199, 0), want: ({ park }) => (spots(park, 'S').length < spots(park, 'P').length ? -1 : undefined), breaks: 'Trying every way, only to find that none is good. That somebody stays outside can be seen in the first check.', catches: ['every-sharing', 'Lets several people into one box', 'Forgets those who get no box'] },
  ],
  random(r, n) {
    const rows = n ? Math.max(1, Math.floor(Math.sqrt(n))) : r.int(1, 4), cols = n ? rows : r.int(1, 5), people = r.int(0, 3), boxes = r.int(people ? people - 1 : 0, 4)
    const cells = r.shuffle([...Array(people).fill('P'), ...Array(boxes).fill('S'), ...Array(Math.max(0, rows * cols - people - boxes)).fill('.').map((x) => (r.chance(0.25) ? '#' : x))]).slice(0, rows * cols).join('')
    return { park: upTo(rows).map((i) => cells.slice(i * cols, (i + 1) * cols)) }
  },
  approaches: [{ code: { js: `
function secondsToShelter(park) {
  const near = [];
  park.forEach((row, r) => [...row].forEach((sign, c) => {
    if (sign === 'P') near.push(boxesFrom(park, r, c));   //@ walk
  }));

  function enough(limit) {
    const owner = new Map();
    function place(p, asked) {
      for (const [box, seconds] of near[p]) {
        if (seconds > limit) return false;
        if (asked.has(box)) continue;
        asked.add(box);
        if (!owner.has(box) || place(owner.get(box), asked)) {
          owner.set(box, p);
          return true;
        }
      }
      return false;
    }
    return near.every((_, p) => place(p, new Set()));
  }

  let low = 0, high = park.length * park[0].length;
  if (!enough(high)) return -1;                   //@ first
  while (low < high) {
    const middle = (low + high) >> 1;             //@ half
    if (enough(middle)) high = middle;            //@ enough
    else low = middle + 1;                        //@ short
  }
  return low;                                     //@ end
}

function boxesFrom(park, r, c) {
  const cols = park[0].length, boxes = [], time = new Map([[r * cols + c, 0]]);
  for (const [square, seconds] of time) {
    const r = Math.floor(square / cols), c = square % cols;
    if (park[r][c] === 'S') boxes.push([square, seconds]);
    for (const [a, b] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      const sign = park[a]?.[b] ?? '#';
      if (sign !== '#' && !time.has(a * cols + b)) time.set(a * cols + b, seconds + 1);
    }
  }
  return boxes;
}
` } }],
}
