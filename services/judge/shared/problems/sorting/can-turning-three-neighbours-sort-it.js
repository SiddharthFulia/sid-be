// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'canSort',
    takes: { crates: { type: 'int[]', label: 'Weights from left to right', min: 1, max: 1000000000, least: 1, upTo: 200000, most: 8 } },
    gives: 'bool',
  },
  examples: [
    { in: { crates: [35, 50, 12, 41, 20] }, out: true, why: 'Two turns of the first three bring 12 to the front: 12, 35, 50, 41, 20. The others can be brought home in the same way.' },
    { in: { crates: [18, 4, 25, 30] }, out: false, why: 'Only 18 and 4 stand the wrong way round. It looks nearly done, and still no number of turns mends just this one pair.' },
    { in: { crates: [9, 27, 14, 9, 6] }, out: true, why: 'Two crates weigh 9, and it does not matter which of them stands first. That is what makes it possible here.' },
  ],
  hidden: [
    { name: 'A single crate', in: { crates: [7] }, breaks: 'Looking at the last two crates without asking whether there are two. One crate alone is in order.' },
    { name: 'Two crates the wrong way round', in: { crates: [9, 4] }, breaks: 'Counting on a turn that does not exist. Two crates are too few for one, so the row stays as it is.' },
    { name: 'Two crates with one weight', in: { crates: [6, 6] }, breaks: 'Asking for weights that really grow. Two equal crates are in order too.' },
    { name: 'The lighter one has to jump', in: { crates: [5, 8, 2] }, breaks: 'Lifting a crate only over two lighter ones. 5 has to go over 8 first, which looks like a step back.', catches: ['Lifts a crate only over two lighter ones', 'Counts only neighbours'] },
    { name: 'Equal crates side by side', in: { crates: [8, 8, 3, 1] }, breaks: 'Deciding by odd and even alone. Five pairs are wrong, but the two crates with 8 can stand in for each other.', catches: ['Forgets that two equal crates help'] },
    { name: 'Equal crates far apart', in: { crates: [7, 9, 2, 7] }, breaks: 'Seeing equal crates only when they stand side by side. Here the two with 7 are at the two ends.', catches: ['Forgets that two equal crates help', 'Looks for equal crates only side by side'] },
    { name: 'Four crates in one ring', in: { crates: [14, 23, 31, 5] }, breaks: 'Believing that only a single swapped pair is hopeless. Here all four stand wrong, 5 has to pass three, and that is odd.', catches: ['Says no only when two stand wrong'] },
    { name: 'Two dips', in: { crates: [6, 3, 8, 5] }, breaks: 'Counting only neighbours in the wrong order. There are two of them, but 6 and 5 are a third wrong pair.', catches: ['Counts only neighbours'] },
    { name: 'The smallest and the largest weight', in: { crates: [1000000000, 1, 999999999, 2] }, breaks: 'A table with one counter for every weight that is allowed. It would need a billion of them for four crates.' },
    { name: 'Largest size, backwards', size: 200000, make: 'worst', want: () => true, breaks: 'Carrying out the turns. Each crate has to go all the way to the front, 20 billion places in total.', catches: ['bring-the-lightest-forward'] },
    { name: 'Largest size, by chance', size: 200000, make: (r, n) => ({ crates: r.shuffle(r.list(n, (i) => 5 * i + r.int(1, 5))) }), breaks: 'Looking for the lightest crate of the rest again and again: 20 billion comparisons.', catches: ['bring-the-lightest-forward'] },
    { name: 'Largest size, only two neighbours wrong', size: 200000, make: (r, n) => { const crates = r.list(n, (i) => 4 * i + 9), p = n >> 1; [crates[p], crates[p + 1]] = [crates[p + 1], crates[p]]; return { crates } }, want: () => false, breaks: 'Calling a row that is nearly sorted easy. 199,998 crates stand rightly, and the other two can never be mended.', catches: ['bring-the-lightest-forward'] },
    { name: 'Largest size, one weight twice', size: 200000, make: (r, n) => { const crates = r.list(n, (i) => 4 * i + 9); crates[n - 1] = crates[0]; return { crates } }, want: () => true, breaks: 'Looking for two equal crates by comparing each with each. They stand at the two ends of the row.' },
  ],
  random(r, n = r.int(1, 8)) {
    const crates = r.shuffle(r.list(n, (i) => 3 * i + r.int(1, 3)))
    if (n > 1 && r.chance(0.3)) crates[r.int(0, n - 1)] = r.pick(crates)
    return { crates }
  },
  worst: (n) => ({ crates: Array.from({ length: n }, (_, i) => 3 * (n - i)) }),
  approaches: [{ code: { js: `
function canSort(crates) {
  const n = crates.length;
  const order = [...crates.keys()].sort((a, b) => crates[a] - crates[b]);   //@ sort
  for (let k = 1; k < n; k++) {                          //@ equal
    if (crates[order[k - 1]] === crates[order[k]]) return true;   //@ equal yes
  }
  const seen = new Array(n).fill(false);                 //@ sort
  let odd = false;                                       //@ sort
  for (let start = 0; start < n; start++) {
    if (seen[start]) continue;
    let length = 0;                                      //@ ring
    for (let place = start; !seen[place]; place = order[place]) {   //@ ring
      seen[place] = true;                                //@ ring
      length++;                                          //@ ring
    }
    if (length % 2 === 0) odd = !odd;                    //@ size flip
  }
  return !odd;                                           //@ end
}
` } }],
}
