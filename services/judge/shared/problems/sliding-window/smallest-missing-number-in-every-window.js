// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const zigzag = (k) => range(0, k + 1).map((i) => (i % 2 ? k - (i >> 1) : i >> 1))
export default {
  level: 'hard',
  sections: ['hashing', 'arrays'],
  call: {
    name: 'freeLockers',
    takes: {
      lockers: { type: 'int[]', label: 'Locker of each visitor', min: 0, max: 1000000, least: 1, upTo: 300000, most: 10 },
      k: { type: 'int', label: 'Entries that count k', min: 1, max: 300000, most: 8 },
    },
    gives: 'int[]',
    valid: ({ lockers, k }) => (k > lockers.length ? `Entries that count k: the list has only ${lockers.length}, so k can be ${lockers.length} at most.` : undefined),
  },
  examples: [
    { in: { lockers: [0, 1, 3, 0, 2, 1, 7, 5, 2], k: 4 }, out: [2, 4, 4, 3, 0, 0], why: 'Among 0, 1, 3, 0 the first free locker is 2. Among 2, 1, 7, 5 there is no 0 any more, so the answer falls from 3 to 0 at once.' },
    { in: { lockers: [1, 2, 3, 4], k: 2 }, out: [0, 0, 0], why: 'Nobody has locker 0, so it is free all the time.' },
    { in: { lockers: [2, 0, 1, 0, 2, 1], k: 6 }, out: [3], why: 'There is one window with 0, 1 and 2 in it. The first number that is not there is 3.' },
  ],
  hidden: [
    { name: 'One visitor with locker 0', in: { lockers: [0], k: 1 }, breaks: 'A list of counts without a place for the answer k itself. Locker 0 is taken, so the answer is 1.', catches: ['Crosses a locker out at the first exit'] },
    { name: 'The answer falls from 4 to 0', in: { lockers: [0, 1, 2, 3, 9], k: 4 }, breaks: 'Searching only upwards from the last answer. When the 0 drops out, it has to fall back to 0.', catches: ['Searches only upwards'] },
    { name: 'A copy is still there', in: { lockers: [0, 1, 0, 2], k: 3 }, breaks: 'Calling a locker free as soon as one entry of it drops out. The other 0 still counts.', catches: ['Crosses a locker out at the first exit', 'Trusts the number that has just left'] },
    { name: 'Nobody takes locker 0', in: { lockers: [3, 1, 2, 1, 3], k: 3 }, breaks: 'Counting from 1. The lockers begin at 0, and 0 is free all the time.', catches: ['Begins at locker 1'] },
    { name: 'Everybody has the same locker', in: { lockers: [1, 1, 1, 1], k: 2 }, breaks: 'Taking the number of different lockers as the answer. One is taken, but it is not locker 0.', catches: ['Counts the different lockers'] },
    { name: 'The highest number there is', in: { lockers: [1000000, 0, 1000000, 1, 0], k: 3 }, breaks: 'Making room for k numbers only and then writing to place 1,000,000.', catches: ['Counts the different lockers'] },
    { name: 'Backwards', in: { lockers: [5, 4, 3, 2, 1, 0], k: 3 }, breaks: 'A window that is one entry too wide. Only the last one holds a 0, and there the 3 is free already.', catches: ['Lets each entry go one step too late'] },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Small slips that need many windows: the answer goes up and down thousands of times.', catches: ['Searches only upwards', 'Crosses a locker out at the first exit'] },
    { name: 'Largest size, all numbers in turn', size: 300000, make: 'worst', want: ({ lockers, k }) => Array(lockers.length - k + 1).fill(k), breaks: 'Searching from 0 for every window. Here 0 to 149,999 are always taken.', catches: ['search-from-zero'] },
    { name: 'Largest size, low and high in turn', size: 300000, make: (r, n) => { const k = (n >> 1) - 1, turn = zigzag(k); return { lockers: range(0, n).map((i) => turn[i % (k + 1)]), k } }, breaks: 'Going back to the number that left and searching on from there. Every second time that is a walk of up to 149,999 numbers.', catches: ['search-from-zero'] },
    { name: 'Largest size, one window', size: 300000, make: (r, n, gap = Math.floor((n * 299) / 300)) => ({ lockers: r.shuffle([...range(0, gap), ...range(gap + 1, n + 1)]), k: n }), want: ({ k }) => [k - 1000], breaks: 'Code that lets entries go before the window is full. The gap is near the top, at 299,000.' },
  ],
  random: (r, n = r.int(1, 9)) => {
    if (n > 10) return { lockers: r.ints(n, 0, n >> 2), k: n >> 1 }
    return { lockers: r.ints(n, 0, r.pick([2, 3, 5])), k: r.int(1, Math.min(n, 8)) }
  },
  worst: (n) => ({ lockers: Array.from({ length: n }, (_, i) => i % Math.max(1, n >> 1)), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function freeLockers(lockers, k) {
  const n = lockers.length, windows = n - k + 1;                 //@ begin
  const last = new Array(k + 1).fill(-1), before = new Array(n).fill(-1);  //@ begin
  for (let i = 0; i < n; i++) {                                  //@ begin
    const v = lockers[i];                                        //@ begin
    if (v <= k) { before[i] = last[v]; last[v] = i; }            //@ begin
  }
  const answer = new Array(windows).fill(0), jump = [];          //@ begin
  for (let s = 0; s <= windows; s++) jump.push(s);               //@ begin
  for (let v = 0; v <= k; v++) {                                 //@ number
    let right = n, left = last[v];                               //@ number
    for (;;) {
      if (right - left > k) {
        let s = firstEmpty(jump, left + 1);                      //@ gap
        while (s <= right - k) {                                 //@ gap
          answer[s] = v;                                         //@ claim
          jump[s] = s + 1;                                       //@ claim
          s = firstEmpty(jump, s);                               //@ claim
        }
      }
      if (left < 0) break;
      right = left;
      left = before[left];
    }
  }
  return answer;                                                 //@ end
}

function firstEmpty(jump, s) {
  while (jump[s] !== s) {
    jump[s] = jump[jump[s]];
    s = jump[s];
  }
  return s;
}
` } }],
}
