// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const readingsOf = (n) => `${n} ${n === 1 ? 'reading' : 'readings'}`
export default {
  level: 'easy',
  sections: ['bits'],
  call: {
    name: 'checkNumbers',
    takes: {
      readings: { type: 'int[]', label: 'Readings', min: 0, max: 65535, least: 1, upTo: 300000, most: 9 },
      k: { type: 'int', label: 'Readings for one check number k', min: 1, max: 300000, most: 9 },
    },
    gives: 'int[]',
    valid: ({ readings, k }) => (k > readings.length ? `Readings for one check number k: the list has only ${readingsOf(readings.length)}, so k can be ${readings.length} at most.` : undefined),
  },
  examples: [
    { in: { readings: [9, 4, 14, 3, 10, 6], k: 3 }, out: [3, 9, 7, 15], why: 'In bits the first three are 1001, 0100 and 1110. The place for 8 has two ones, the place for 4 too, the places for 2 and 1 have one each. That makes 0011, which is 3.' },
    { in: { readings: [7, 7, 12], k: 2 }, out: [0, 11], why: 'Two equal numbers cancel out. 0111 and 1100 share only the place for 4, and 1011 is left.' },
    { in: { readings: [5, 8], k: 1 }, out: [5, 8], why: 'With k = 1 each check number is the reading itself.' },
  ],
  hidden: [
    { name: 'One reading', in: { readings: [6], k: 1 }, breaks: 'A loop that waits for a second window. There is one reading, one window and one check number.' },
    { name: 'Exactly one window', in: { readings: [3, 5, 9, 6], k: 4 }, breaks: 'Writing a number after each reading. Only the fourth one makes the window full, and there is no other window.', catches: ['Writes before the window is full'] },
    { name: 'Two numbers that share a bit', in: { readings: [3, 5, 6], k: 2 }, breaks: 'Subtracting the 3 that leaves. It shares a bit with the others, and the result even falls below 0.', catches: ['Subtracts the number that leaves'] },
    { name: 'The same reading again and again', in: { readings: [6, 6, 6, 6, 6], k: 4 }, breaks: 'Setting all bits of the leaving 6 to 0. Three others with the same bits stay, an odd number, so these bits have to be 1 at that moment.', catches: ['Clears the bits of the number that leaves'] },
    { name: 'Windows of one', in: { readings: [4, 9, 2, 9], k: 1 }, breaks: 'Taking out the wrong neighbour. With k = 1 the reading before has to go, not the one that has just come in.', catches: ['Forgets to take the old one out', 'Takes out the first one that stays'] },
    { name: 'Two windows', in: { readings: [8, 1, 4, 2], k: 3 }, breaks: 'Ending the loop one reading too early. The second window gets its last reading at the very end of the list.', catches: ['Stops one reading too early'] },
    { name: 'Largest and smallest numbers', in: { readings: [65535, 0, 65535, 65535, 0], k: 2 }, breaks: 'Treating a reading of 0 as no reading. It changes no bit, but it fills a place in the window.', catches: ['Forgets to take the old one out'] },
    { name: 'Rising readings', in: { readings: [1, 2, 3, 4, 5, 6, 7], k: 4 }, breaks: 'Adding up in place of the XOR. 1, 2, 3 and 4 have the sum 10, but their XOR is 4.', catches: ['Adds and subtracts as in a sum'] },
    { name: 'Largest size, windows of one', size: 300000, make: (r, n) => ({ readings: r.ints(n, 0, 65535), k: 1 }), want: ({ readings }) => readings, breaks: 'Putting each answer at the front of the list. With 300,000 answers that moves all the others each time.', catches: ['Forgets to take the old one out'] },
    { name: 'Largest size, windows of twenty', size: 300000, make: (r, n) => ({ readings: r.ints(n, 0, 65535), k: Math.min(20, n) }), breaks: 'Small slips at the edge of the window, on 299,981 windows with all sorts of bits.', catches: ['Takes out the first one that stays', 'Clears the bits of the number that leaves'] },
    { name: 'Largest size, by chance', size: 300000, make: 'random', breaks: 'Going through 150,000 readings again for each of the 150,001 windows.', catches: ['each-window-anew'] },
    { name: 'Largest size, all bits set', size: 300000, make: (r, n) => ({ readings: Array(n).fill(65535), k: n >> 1 }), want: ({ readings, k }) => Array(readings.length - k + 1).fill(k % 2 ? 65535 : 0), breaks: 'Going through each window anew, although all of them have the same check number.', catches: ['each-window-anew', 'Adds and subtracts as in a sum'] },
    { name: 'Largest size, one window', size: 300000, make: (r, n) => ({ readings: r.ints(n, 0, 65535), k: n }), breaks: 'A window that never moves. Here exactly one check number is asked for, from all 300,000 readings.', catches: ['Writes before the window is full'] },
  ],
  random: (r, n = r.int(1, 9)) => (n > 10 ? { readings: r.ints(n, 0, 65535), k: n >> 1 } : { readings: r.ints(n, 0, r.pick([3, 7, 15])), k: r.int(1, n) }),
  worst: (n) => ({ readings: Array.from({ length: n }, (_, i) => (i * 7919) % 65536), k: Math.max(1, n >> 1) }),
  approaches: [{ code: { js: `
function checkNumbers(readings, k) {
  const checks = [];                                 //@ begin
  let check = 0;                                     //@ begin
  for (let i = 0; i < readings.length; i++) {
    check ^= readings[i];                            //@ come
    if (i >= k) check ^= readings[i - k];            //@ go
    if (i >= k - 1) checks.push(check);              //@ write
  }
  return checks;                                     //@ end
}
` } }],
}
