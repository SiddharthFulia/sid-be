// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
function spread(r, n, length) {
  const step = Math.floor(1000000000 / n)
  return { arrivals: r.shuffle(range(0, n)).map((i) => i * step + r.int(0, step - 1)), minutes: r.ints(n, 1, Math.min(1000000000, 2 * length)) }
}
export default {
  level: 'hard',
  sections: ['greedy', 'sorting'],
  call: {
    name: 'mostShips',
    takes: {
      docks: { type: 'int', label: 'Docks', min: 1, max: 100000, most: 4 },
      arrivals: { type: 'int[]', label: 'Minute of each arrival', min: 0, max: 1000000000, least: 1, upTo: 200000, most: 8 },
      minutes: { type: 'int[]', label: 'Minutes each ship needs', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 },
    },
    gives: 'int[]',
    valid({ arrivals, minutes }) {
      if (arrivals.length !== minutes.length) return 'Each ship needs an arrival and its minutes.'
      return new Set(arrivals).size < arrivals.length ? 'Two ships arrive at the same minute.' : undefined
    },
  },
  examples: [
    { in: { docks: 3, arrivals: [8, 2, 10, 6, 3, 5], minutes: [2, 6, 1, 3, 5, 3] }, out: [2, 3], why: 'The ships of the minutes 2, 3 and 5 go to the docks 1, 2 and 3, and all three are done at 8. The ship from minute 6 has waited and gets dock 1. The ones from 8 and 10 both find dock 2 free.' },
    { in: { docks: 2, arrivals: [5, 0], minutes: [7, 8] }, out: [1, 1], why: 'The ship from minute 0 takes dock 1, the one from minute 5 takes dock 2. Each has unloaded one ship, so the smaller number is the answer.' },
    { in: { docks: 2, arrivals: [7, 5, 4], minutes: [8, 7, 9] }, out: [2, 2], why: 'At minute 7 both docks are taken, until 13 and until 12. The ship waits five minutes for dock 2.' },
  ],
  hidden: [
    { name: 'One ship, five docks', in: { docks: 5, arrivals: [30], minutes: [12] }, breaks: 'Mixing up the numbers from 1 with places from 0. Four docks never see a ship.' },
    { name: 'Done in the minute of the arrival', in: { docks: 3, arrivals: [5, 7, 4], minutes: [1, 6, 3] }, breaks: 'Asking for an end before the arrival. Dock 1 is done at 7, and in this minute it is free.', catches: ['Counts a dock as busy in its last minute'] },
    { name: 'Always on time', in: { docks: 2, arrivals: [0, 3, 6], minutes: [3, 3, 3] }, breaks: 'Sending every second ship to dock 2, because dock 1 seems to be busy still.', catches: ['Counts a dock as busy in its last minute'] },
    { name: 'Free for longer does not count', in: { docks: 2, arrivals: [1, 5, 0], minutes: [2, 2, 4] }, breaks: 'Taking the dock that was done first. At minute 5 both are free, and then only the number matters.', catches: ['Takes the dock that was free first'] },
    { name: 'The list is not sorted', in: { docks: 2, arrivals: [5, 1, 6], minutes: [7, 9, 1] }, breaks: 'Going through the ships as they stand in the list. The second one in it arrives first.', catches: ['Does not sort by arrival'] },
    { name: 'A late start moves the end', in: { docks: 2, arrivals: [4, 2, 5, 8], minutes: [5, 9, 5, 5] }, breaks: 'Counting the minutes from the arrival. The ship from minute 5 begins at 9 and blocks its dock until 14.', catches: ['Counts the minutes from the arrival'] },
    { name: 'Two docks done together', in: { docks: 2, arrivals: [4, 5, 6], minutes: [6, 5, 4] }, breaks: 'Taking any dock that gets free next. Both are done at 10, so the third ship goes to dock 1.', catches: ['Takes the larger number when two docks finish together'] },
    { name: 'Three docks done together', in: { docks: 3, arrivals: [3, 0, 1, 2], minutes: [2, 6, 5, 4] }, breaks: 'A heap of busy docks that only knows the ends. All three are done at 6, and number 1 is next.', catches: ['Takes the larger number when two docks finish together', 'Sends ships away when all docks are busy'] },
    { name: 'Six giants at two docks', in: { docks: 2, arrivals: [3, 1, 6, 2, 9, 4], minutes: [1000000000, 1000000000, 1000000000, 1000000000, 1000000000, 1000000000] }, breaks: 'Adding up in 32 bits. After three ships dock 1 is busy until 3,000,000,001.', catches: ['Keeps the ends in 32 bits', 'Returns the last of equally busy docks'] },
    { name: 'Ends beyond 32 bits', in: { docks: 2, arrivals: [10, 20, 30, 40, 50, 60], minutes: [800000000, 600000000, 1000000000, 1000000000, 600000000, 700000000] }, breaks: 'An end in 32 bits turns negative. Then the dock looks free, and ships go to it that should wait.', catches: ['Keeps the ends in 32 bits'] },
    { name: 'Many ships, a hundred docks', size: 40000, make: (r, n) => ({ docks: 100, ...spread(r, n, 100 * Math.floor(1000000000 / n)) }), breaks: 'A mix of free docks and waiting ships over the whole day. Two different ways have to agree here.', catches: ['Counts the minutes from the arrival', 'Takes the dock that was free first'] },
    { name: 'Long waiting at three docks', size: 100000, make: (r, n) => ({ docks: 3, ...spread(r, n, 500000000) }), breaks: 'A clock that is too small. The last ships begin after 16 trillion minutes.', catches: ['Keeps the ends in 32 bits', 'Counts the minutes from the arrival'] },
    { name: 'Largest size, one dock', size: 200000, make: (r, n) => ({ docks: 1, arrivals: range(0, n).map((i) => (i === n - 1 ? 1000000000 : i)), minutes: Array(n).fill(1000000000) }), want: ({ arrivals }) => [1, arrivals.length], breaks: 'Looking through all waiting ships again and again. Nearly all 200,000 are waiting.' },
    { name: 'Largest size, every dock is taken', size: 200000, make: 'worst', breaks: 'Asking all docks for each ship. There are 100,000 docks, and after a while none is free.', catches: ['ask-every-dock'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ docks: Math.max(1, n >> 1), ...spread(r, n, 1000000000) }), breaks: 'Searching for the free dock with the smallest number one by one. Most of the time tens of thousands are busy.', catches: ['ask-every-dock'] },
  ],
  random(r, n = r.int(2, 8)) { return n > 8 ? { docks: 50, ...spread(r, n, 50 * Math.floor(1000000000 / n)) } : { docks: r.int(1, 4), arrivals: r.shuffle(range(0, n + 5)).slice(0, n), minutes: r.ints(n, 1, 9) } },
  worst: (n) => ({ docks: Math.max(1, n >> 1), arrivals: range(0, n).map((i) => n - i), minutes: range(0, n).map((i) => 900000000 + ((i * 7919) % 99991)) }),
  approaches: [{ code: { js: `
function mostShips(docks, arrivals, minutes) {
  const order = arrivals.map((_, i) => i).sort((a, b) => arrivals[a] - arrivals[b]);   //@ begin
  const ships = new Array(docks + 1).fill(0);            //@ begin
  const free = ships.map((_, i) => i + 1).slice(0, docks), busy = [];   //@ begin
  for (const i of order) {                               //@ next
    let start = arrivals[i], dock;                       //@ next
    while (busy.length > 0 && busy[0][0] <= start) {     //@ next
      add(free, takeTop(busy, bySoonest)[1], byNumber);  //@ back
    }
    if (free.length > 0) {                               //@ open wait
      dock = takeTop(free, byNumber);                    //@ open
    } else {
      [start, dock] = takeTop(busy, bySoonest);          //@ wait
    }
    add(busy, [start + minutes[i], dock], bySoonest);    //@ go
    ships[dock]++;                                       //@ go
  }
  let best = 1;                                          //@ end
  for (let d = 2; d <= docks; d++) if (ships[d] > ships[best]) best = d;   //@ end
  return [best, ships[best]];                            //@ end
}

const byNumber = (a, b) => a < b;
const bySoonest = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

function add(heap, x, before) {
  let i = heap.length;
  while (i > 0 && before(x, heap[(i - 1) >> 1])) {
    heap[i] = heap[(i - 1) >> 1];
    i = (i - 1) >> 1;
  }
  heap[i] = x;
}

function takeTop(heap, before) {
  const top = heap[0], last = heap.pop();
  let i = 0;
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1;
    if (child + 1 < heap.length && before(heap[child + 1], heap[child])) child++;
    if (before(last, heap[child])) break;
    heap[i] = heap[child];
    i = child;
  }
  if (heap.length > 0) heap[i] = last;
  return top;
}
` } }],
}
