// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const fibonacci = (n) => { let a = 'a', b = 'ab'; while (b.length < n) [a, b] = [b, b + a]; return b.slice(0, n) }
export default {
  level: 'very hard',
  sections: ['stacks-and-queues', 'strings'],
  call: {
    name: 'shortestCards',
    takes: { wall: { type: 'string', label: 'Inscription', least: 1, upTo: 100000, most: 9, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int[]',
  },
  examples: [
    { in: { wall: 'rokrrrkr' }, out: [2, 1, 2, 3, 3, 2, 2, 3], why: 'The o stands there only once. For the last sign “r” and “kr” are not enough, because both stand further in front too. “rkr” does it.' },
    { in: { wall: 'mimi' }, out: [3, 2, 2, 3], why: 'Every single sign stands there twice, and so does “mi”. “im” is found once and serves both signs in the middle.' },
    { in: { wall: 'zinc' }, out: [1, 1, 1, 1], why: 'All signs are different, so each card needs only its own sign.' },
  ],
  hidden: [
    { name: 'One sign', in: { wall: 'q' }, breaks: 'Asking the neighbours of an ending in the sorted list. There is no other ending here.' },
    { name: 'Equal signs', in: { wall: 'hhhhh' }, breaks: 'Counting overlapping places as one. “hhh” stands there three times, and only the whole wall stands there once.', catches: ['Counts copies that overlap as one', 'Takes an ending that stands further in front too'] },
    { name: 'The only o stands first', in: { wall: 'ovvvv' }, breaks: 'Forgetting to make a card longer. For the second sign “ov” is shorter than all pieces that begin there.', catches: ['Never makes a piece longer', 'Takes only pieces that begin at the sign'] },
    { name: 'A short piece that ends early', in: { wall: 'nnanna' }, breaks: 'Keeping a short piece when the walk has gone past its end. It no longer contains the sign.', catches: ['Keeps pieces that no longer reach the sign'] },
    { name: 'The line below shares more', in: { wall: 'llwl' }, breaks: 'Comparing each ending only with the one above it in the sorted list.', catches: ['Looks only at the line above'] },
    { name: 'A longer piece that began earlier', in: { wall: 'oopsop' }, breaks: 'Taking the piece that began last. For the second sign that is “ops”, but “oo” began earlier, still reaches it and is shorter.', catches: ['Takes the piece that began last'] },
    { name: 'Copies that overlap', in: { wall: 'mamamat' }, breaks: 'Looking for the next copy behind the end of the first. “mama” stands there twice, and both share a “ma”.', catches: ['Counts copies that overlap as one'] },
    { name: '60 signs of two kinds', size: 60, make: (r, n) => ({ wall: r.word(n, 'ab') }), breaks: 'Every rule that leaves out a case. Here short and long pieces lie across each other everywhere.', catches: ['Takes only pieces that begin at the sign', 'Never makes a piece longer', 'Looks only at the line above', 'Takes the piece that began last', 'Keeps pieces that no longer reach the sign'] },
    { name: 'Largest size, equal signs', size: 100000, make: (r, n) => ({ wall: 'a'.repeat(n) }), want: ({ wall }) => Array(wall.length).fill(wall.length), breaks: 'Comparing the endings sign by sign. Two of them share up to 99,999 signs.', catches: ['every-beginning-with-every-other'] },
    { name: 'Largest size, two signs in turn', size: 100000, make: (r, n) => ({ wall: 'ab'.repeat(n).slice(0, n) }), breaks: 'Filling in each card step by step. Nearly all of them have almost 100,000 signs.', catches: ['every-beginning-with-every-other'] },
    { name: 'Largest size, one different sign inside', size: 100000, make: (r, n) => ({ wall: `${'a'.repeat(n >> 1)}b${'a'.repeat(Math.max(0, n - (n >> 1) - 1))}` }), breaks: 'Going back to look for the nearest single sign. It is up to 50,000 signs away.', catches: ['every-beginning-with-every-other'] },
    { name: 'Largest size, signs by chance', size: 100000, make: (r, n) => ({ wall: r.word(n, 'ab') }), breaks: 'Comparing each beginning with all others. That is done 100,000 times along the whole wall.', catches: ['every-beginning-with-every-other'] },
    { name: 'Largest size, repeats at many distances', size: 100000, make: (r, n) => ({ wall: fibonacci(n) }), breaks: 'Sorting the endings by comparing them in full. This wall repeats itself after 1, 2, 3, 5, 8, 13 signs and so on.', catches: ['every-beginning-with-every-other'] },
  ],
  random(r, n = r.int(1, 8)) {
    return { wall: r.word(n, r.pick(['ab', 'abc', 'aab'])) }
  },
  worst: (n) => ({ wall: 'a'.repeat(n) }),
  approaches: [{ code: { js: `
function shortestCards(wall) {
  const n = wall.length, keys = new Float64Array(n), packed = new Float64Array(n);
  const rank = Int32Array.from(wall, (sign) => sign.charCodeAt(0));  //@ sort
  const order = new Int32Array(n);
  for (let size = 1, count = 0; count < n; size *= 2) {   //@ sort
    const half = size >> 1;
    for (let i = 0; i < n; i++) {
      const after = half && i + half < n ? rank[i + half] : 0;
      keys[i] = rank[i] * (n + 200) + after;              //@ sort
      packed[i] = keys[i] * n + i;
    }
    packed.sort();                                        //@ sort
    count = 0;
    for (let line = 0, before = -1; line < n; line++) {
      const i = packed[line] % n;
      if (keys[i] !== before) count++;
      before = keys[i];
      order[line] = i;
      rank[i] = count;                                    //@ sort
    }
  }

  const need = Array(n).fill(1);                          //@ share
  for (let i = 0, k = 0; i < n; i++) {                    //@ share
    k = Math.max(0, k - 1);
    if (rank[i] === 1) {
      k = 0;
      continue;
    }
    const above = order[rank[i] - 2];                     //@ share
    while (Math.max(i, above) + k < n && wall[i + k] === wall[above + k]) k++;
    need[i] = Math.max(need[i], k + 1);                   //@ share
    need[above] = Math.max(need[above], k + 1);           //@ share
  }

  const cards = [], open = [];
  let front = 0;
  for (let place = 0; place < n; place++) {
    if (place + need[place] <= n) {                       //@ enter
      while (open.length > front && need[open[open.length - 1]] >= need[place]) {  //@ enter
        open.pop();                                       //@ beaten
      }
      open.push(place);                                   //@ enter
    }
    while (front < open.length && open[front] + need[open[front]] <= place) {
      front++;                                            //@ leave
    }
    let card = place ? cards[place - 1] + 1 : n;          //@ card
    if (front < open.length) {                            //@ card
      card = Math.min(card, need[open[front]]);           //@ front
    }
    cards.push(card);                                     //@ card
  }
  return cards;                                           //@ end
}
` } }],
}
