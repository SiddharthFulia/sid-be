// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const count = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`
const beadsOf = (r, n) => r.list(n, () => r.pick('aabcdefghijklmnoprstuvwyz')).join('')
const stretch = (r, n) => { const a = r.int(1, n), b = r.int(1, n); return a < b ? [a, b] : [b, a] }
const many = (n) => Math.min(15000, n)
export default {
  level: 'very hard',
  sections: ['linked-lists', 'offline-methods'],
  call: {
    name: 'finalChain',
    takes: {
      beads: { type: 'string', label: 'Beads', least: 1, upTo: 1000000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      turns: { type: 'int[][]', label: 'Turns, first and last place', min: 1, max: 1000000, least: 1, upTo: 15000, most: 7 },
    },
    gives: 'string',
    valid({ beads, turns }) {
      for (const turn of turns) {
        if (turn.length !== 2) return 'Each turn needs two numbers, the first and the last place.'
        if (turn[0] > turn[1]) return `The stretch from ${turn[0]} to ${turn[1]} ends before it begins.`
        if (turn[1] > beads.length) return `There is no place ${turn[1]}. The chain has ${count(beads.length, 'bead')}.`
      }
    },
  },
  examples: [
    { in: { beads: 'abcdefgh', turns: [[2, 5], [4, 7], [1, 6]] }, out: 'bfgdeach', why: 'The chain reads aedcbfgh after the first turn, aedgfbch after the second and bfgdeach after the third.' },
    { in: { beads: 'plum', turns: [[1, 4], [1, 2]] }, out: 'umlp', why: 'The whole chain becomes mulp. Places 1 and 2 hold m and u now, and these two change places again.' },
    { in: { beads: 'mango', turns: [[3, 3], [2, 5]] }, out: 'mogna', why: 'A stretch with a single bead looks the same from both sides. Then ango becomes ogna.' },
  ],
  hidden: [
    { name: 'A single bead', in: { beads: 'q', turns: [[1, 1], [1, 1]] }, breaks: 'Cutting before place 1 or behind the last one. There is nothing on either side, and nothing changes.' },
    { name: 'Up to the last place', in: { beads: 'velour', turns: [[3, 6]] }, breaks: 'Counting places from 0, or leaving out the last one. Places 3 to 6 are l, o, u and r.', catches: ['Counts the places from 0', 'Leaves out the last place'] },
    { name: 'The whole chain, then a part', in: { beads: 'orange', turns: [[1, 6], [1, 2]] }, breaks: 'Cutting a mirrored branch without letting the sign slide down first. Places 1 and 2 hold e and g after the first turn.', catches: ['Cuts through a mirrored branch', 'Takes the places of the first chain'] },
    { name: 'The pieces stay as they were', in: { beads: 'silver', turns: [[1, 3], [2, 5]] }, breaks: 'Changing only the order of the pieces. Each piece has to be read backwards as well.', catches: ['Changes only the order of the pieces'] },
    { name: 'One after the other, not backwards', in: { beads: 'copper', turns: [[1, 3], [2, 6]] }, breaks: 'Following the places in the wrong direction. Who asks where a place got its bead from has to begin with the last turn.', catches: ['Follows each place forwards'] },
    { name: 'Turns inside each other', in: { beads: 'zirconia', turns: [[1, 8], [2, 7], [3, 6], [4, 5]] }, breaks: 'Losing a sign. Each turn lies inside the one before, so signs meet on their way and cancel out.', catches: ['Cuts through a mirrored branch'] },
    { name: 'Largest size, nearly the whole chain', size: 1000000, make: 'worst', breaks: 'Moving the beads one by one. Each turn takes about 950,000 of them.', catches: ['turn-the-beads'] },
    { name: 'Largest size, short stretches', size: 1000000, make: (r, n) => ({ beads: beadsOf(r, n), turns: r.list(many(n), () => { const a = r.int(1, n); return [a, Math.min(n, a + r.int(1, 60))] }) }), breaks: 'Cutting into a piece that is mirrored already. The chain falls into nearly 30,000 pieces.' },
    { name: 'Largest size, always a bit further', size: 1000000, make: (r, n) => ({ beads: beadsOf(r, n), turns: range(0, many(n)).map((i) => [1, Math.max(1, n - many(n) + i + 1)]) }), breaks: 'A tree without random numbers. Every cut comes at the right end, so it would grow into one long branch.', catches: ['turn-the-beads'] },
    { name: 'Largest size, from outside to inside', size: 1000000, make: (r, n) => ({ beads: beadsOf(r, n), turns: range(0, Math.min(15000, n >> 1)).map((i) => [i + 1, n - i]) }), breaks: 'Moving the beads one by one. Each turn lies inside the one before, and all signs pile up in the middle.', catches: ['turn-the-beads'] },
  ],
  random(r, n = r.int(1, 10)) {
    return { beads: n > 10 ? beadsOf(r, n) : r.shuffle([...'abcdefghij'].slice(0, n)).join(''), turns: r.list(n > 10 ? many(n) : r.int(1, 7), () => stretch(r, n)) }
  },
  worst(n) {
    const near = Math.max(1, Math.floor(n / 20)), letters = 'klmnopqrstuvwxyzabcdefghij'
    return { beads: range(0, n).map((i) => letters[(i * i + (i >> 5)) % 26]).join(''), turns: range(0, many(n)).map((i) => [1 + ((i * 7919) % near), n - ((i * 104729) % near)]) }
  },
  approaches: [{ code: { js: `
const EMPTY = { first: 0, last: 0, size: 0, rank: 0, flip: false, left: null, right: null };

function piece(first, last) {
  const size = Math.abs(last - first) + 1;
  return { first, last, size, rank: Math.random(), flip: false, left: EMPTY, right: EMPTY };
}

function mirror(t) {
  [t.first, t.last] = [t.last, t.first];           //@ slide
  [t.left, t.right] = [t.right, t.left];           //@ slide
  t.left.flip = !t.left.flip;                      //@ slide
  t.right.flip = !t.right.flip;                    //@ slide
  t.flip = false;                                  //@ slide
}

function cut(t, k) {
  if (t === EMPTY) return [EMPTY, EMPTY, EMPTY];
  if (t.flip) mirror(t);
  let own = Math.abs(t.last - t.first) + 1, a = t, b = t, loose;
  const inside = k - t.left.size;
  if (inside <= 0) {
    [a, loose, t.left] = cut(t.left, k);
  } else if (inside >= own) {
    [t.right, loose, b] = cut(t.right, inside - own);
  } else {
    const way = t.first < t.last ? 1 : -1;
    loose = piece(t.first + way * inside, t.last);   //@ divide
    t.last = t.first + way * (inside - 1);         //@ divide
    [own, b, t.right] = [inside, t.right, EMPTY];   //@ divide
  }
  t.size = t.left.size + own + t.right.size;
  return [a, loose, b];
}

function split(t, k) {
  const [a, loose, b] = cut(t, k);                 //@ cut
  return [a, join(loose, b)];                      //@ cut
}

function join(a, b) {
  if (a === EMPTY || b === EMPTY) return a === EMPTY ? b : a;
  const top = a.rank > b.rank ? a : b;
  if (top.flip) mirror(top);
  top.size = a.size + b.size;
  if (top === a) a.right = join(a.right, b);
  else b.left = join(a, b.left);
  return top;
}

function finalChain(beads, turns) {
  let root = piece(0, beads.length - 1);           //@ whole
  for (const [first, last] of turns) {
    const [rest, c] = split(root, last);           //@ cut
    const [a, b] = split(rest, first - 1);         //@ cut
    b.flip = !b.flip;                              //@ sign
    root = join(join(a, b), c);                    //@ join
  }
  const out = [];
  function read(t) {
    if (t === EMPTY) return;
    if (t.flip) mirror(t);
    read(t.left);
    for (let k = t.first; k <= t.last; k++) out.push(beads[k]);   //@ read
    for (let k = t.first; k > t.last; k--) out.push(beads[k]);   //@ read
    if (t.first > t.last) out.push(beads[t.last]);   //@ read
    read(t.right);
  }
  read(root);
  return out.join('');                             //@ done
}
` } }],
}
