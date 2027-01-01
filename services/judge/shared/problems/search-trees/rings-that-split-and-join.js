// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const fromRings = (...rings) => {
  const calls = []
  for (const ring of rings) ring.forEach((x, i) => { calls[x - 1] = ring[(i + 1) % ring.length] })
  return calls
}
const mixed = (n) => {
  const out = range(1, n + 1)
  let seed = 12345
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648
    const k = Math.floor((seed / 2147483648) * (i + 1))
    ;[out[i], out[k]] = [out[k], out[i]]
  }
  return out
}
export default {
  level: 'very hard',
  sections: ['linked-lists', 'graph-search'],
  call: {
    name: 'callsNeeded',
    takes: {
      calls: { type: 'int[]', label: 'Whom child 1, 2 and so on calls', min: 1, max: 200000, least: 1, upTo: 200000, most: 9 },
      steps: { type: 'int[][]', label: 'Steps', min: 1, max: 200000, least: 1, upTo: 12000, most: 8 },
    },
    gives: 'int[]',
    valid({ calls, steps }) {
      const n = calls.length, called = new Set()
      for (const x of calls) {
        if (x > n) return `There is no child ${x}. The list has ${n} children.`
        if (called.has(x)) return `Child ${x} is called by two children. Each one is called by exactly one.`
        called.add(x)
      }
      for (const step of steps) {
        if (step.length !== 3 || step[0] > 2) return 'Each step is [1, a, b] for an exchange or [2, a, b] for a question.'
        if (step[1] > n || step[2] > n) return `There is no child ${Math.max(step[1], step[2])}. The list has ${n} children.`
      }
    },
  },
  examples: [
    { in: { calls: [5, 1, 8, 9, 3, 4, 6, 2, 7], steps: [[2, 1, 8], [2, 1, 4], [1, 8, 4], [2, 1, 4], [1, 1, 4], [2, 8, 1], [2, 4, 8]] }, out: [3, -1, 7, -1, 3], why: '1 calls 5, 5 calls 3 and 3 calls 8. Child 4 is in another ring until 8 and 4 exchange their numbers. The second exchange splits the ring again.' },
    { in: { calls: [1, 2, 3], steps: [[2, 1, 2], [1, 1, 2], [2, 1, 2], [2, 3, 3]] }, out: [-1, 1, 0], why: 'At first everybody has its own number. After the exchange 1 and 2 call each other. 3 knows its own news without a call.' },
    { in: { calls: [3, 1, 4, 2], steps: [[2, 4, 3], [1, 3, 2], [2, 4, 3]] }, out: [3, -1], why: '4 calls 2, 2 calls 1 and 1 calls 3. After the exchange 3 calls 1 and 1 calls 3, so they are among themselves.' },
  ],
  hidden: [
    { name: 'One child alone', in: { calls: [1], steps: [[2, 1, 1]] }, breaks: 'Counting the call to itself. The child has the news already before it begins to phone.', catches: ['Counts a full round for the same child'] },
    { name: 'The other way round the ring', in: { calls: [4, 1, 2, 5, 3], steps: [[2, 1, 2], [2, 2, 1]] }, breaks: 'Counting against the direction of the calls. 2 calls 1 directly, but 1 needs four calls to get to 2.', catches: ['Counts the other way round', 'Gives up at the end of the row'] },
    { name: 'The same two exchange twice', in: { calls: [2, 3, 4, 5, 1], steps: [[1, 2, 5], [2, 2, 3], [1, 2, 5], [2, 2, 3]] }, breaks: 'Leaving a ring as it is when both belong to it. The first exchange splits it, the second one joins it again.', catches: ['Never splits a ring', 'Does all exchanges first'] },
    { name: 'Numbers, not places', in: { calls: [2, 3, 4, 1], steps: [[1, 1, 3], [2, 1, 3], [2, 1, 4]] }, breaks: 'Letting the two children change their places in the ring. Only whom they call is exchanged, so 1 and 4 are alone with each other.', catches: ['Lets the children change places'] },
    { name: 'The same child twice', in: { calls: [3, 4, 2, 1], steps: [[2, 3, 3], [1, 4, 4], [2, 1, 4], [2, 4, 4]] }, breaks: 'Waiting until the news has gone round once. Who asks for itself needs no call.', catches: ['Counts a full round for the same child'] },
    { name: 'Questions between exchanges', in: { calls: [1, 2, 3, 4], steps: [[1, 1, 2], [2, 1, 3], [1, 2, 3], [2, 1, 3], [1, 1, 4], [2, 1, 3]] }, breaks: 'Doing all exchanges first. Each question is about the rings at that moment.', catches: ['Does all exchanges first'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Following the calls. On average a question passes about 67,000 children.', catches: ['follow-the-calls'] },
    { name: 'Largest size, once round the ring', size: 200000, make: 'worst', want: ({ calls, steps }) => steps.filter(([kind]) => kind === 2).map(() => calls.length - 1), breaks: 'Following the calls. All children form one ring, and each question is about the child that hears it last.', catches: ['follow-the-calls'] },
    { name: 'Largest size, everybody alone', size: 200000, make: (r, n) => ({ calls: range(1, n + 1), steps: r.list(Math.min(12000, n), () => [r.int(1, 2), r.int(1, n), r.int(1, n)]) }), breaks: 'Working out all rings again after each exchange. There are nearly 200,000 of them.' },
    { name: 'Largest size, exchanges only', size: 200000, make: (r, n) => ({ calls: fromRings(r.shuffle(range(1, n + 1))), steps: range(0, Math.min(12000, n)).map((i, _, all) => [i < all.length - 1 ? 1 : 2, r.int(1, n), r.int(1, n)]) }), breaks: 'A tree that gets deeper with each exchange. Nearly 12,000 cuts and joins come before the only question.' },
  ],
  random(r, n = r.int(1, 9)) {
    const few = n < 20, near = Math.min(n, few ? r.pick([3, 9]) : n)
    return { calls: r.shuffle(range(1, n + 1)), steps: r.list(few ? r.int(1, 8) : Math.min(12000, n), () => [r.chance(few ? 0.5 : 0.1) ? 1 : 2, r.int(1, near), r.int(1, near)]) }
  },
  worst(n) {
    const ring = mixed(n), q = Math.min(12000, n)
    return { calls: fromRings(ring), steps: range(0, q).map((i) => {
      const k = Math.floor(i / 5) % n
      if (i % 5 < 2 && 5 * Math.floor(i / 5) + 1 < q) return [1, ring[k], ring[(k + (n >> 1)) % n]]
      const at = (i * 31) % n
      return [2, ring[at], ring[(at + n - 1) % n]]
    }) }
  },
  approaches: [{ code: { js: `
function callsNeeded(calls, steps) {
  const n = calls.length, done = new Uint8Array(n + 1), out = [];
  const left = new Int32Array(n + 1), right = new Int32Array(n + 1);
  const above = new Int32Array(n + 1), size = new Int32Array(n + 1);
  const rank = Float64Array.from(left, () => Math.random());

  function count(x) {
    size[x] = size[left[x]] + 1 + size[right[x]];
  }

  function cut(x) {
    let a = x, b = right[x], child = x, up = above[x];
    right[x] = above[x] = above[b] = 0;
    count(x);
    while (up) {
      const higher = above[up];
      above[up] = 0;
      if (right[up] === child) {
        right[up] = a; above[a] = up; a = up;
      } else {
        left[up] = b; above[b] = up; b = up;
      }
      count(up);
      child = up; up = higher;
    }
    return [a, b];
  }

  function join(a, b) {
    if (!a || !b) return a || b;
    const top = rank[a] > rank[b] ? a : b;
    if (top === a) { right[a] = join(right[a], b); above[right[a]] = a; }
    else { left[b] = join(a, left[b]); above[left[b]] = b; }
    count(top);
    return top;
  }

  function climb(x) {
    let place = size[left[x]];
    for (; above[x]; x = above[x]) {
      if (right[above[x]] === x) place += size[left[above[x]]] + 1;
    }
    return [x, place];
  }

  for (let start = 1; start <= n; start++) {
    const way = [];
    for (let x = start; !done[x]; x = calls[x - 1]) {   //@ build
      let last = 0;                                //@ build
      done[x] = 1;                                 //@ build
      while (way.length > 0 && rank[way[way.length - 1]] < rank[x]) count(last = way.pop());
      left[x] = last; above[last] = x;             //@ build
      if (way.length > 0) { above[x] = way[way.length - 1]; right[above[x]] = x; }
      way.push(x);                                 //@ build
    }
    while (way.length > 0) count(way.pop());
  }

  for (const [kind, a, b] of steps) {
    if (kind === 2) {
      const [top, i] = climb(a), [other, j] = climb(b);   //@ climb
      out.push(top === other ? (j - i + size[top]) % size[top] : -1);   //@ answer
      continue;
    }
    const [p, q] = cut(a), t = climb(b)[0], [u, v] = cut(b);   //@ cut
    if (t === p) join(u, q);                       //@ before
    else if (t === q) join(p, v);                  //@ behind
    else join(join(p, join(v, u)), q);             //@ both
  }
  return out;                                      //@ done
}
` } }],
}
