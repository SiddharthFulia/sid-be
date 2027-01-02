// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const outOf = (ponds, streams) => { const out = upTo(ponds).map(() => []); for (const [a, b] of streams) out[a].push(b); return out }
const inOrder = (out) => { const into = out.map(() => 0); out.flat().forEach((b) => into[b]++); const order = upTo(out.length).filter((p) => !into[p]); for (const p of order) for (const to of out[p]) if (--into[to] === 0) order.push(to); return order }
export default {
  level: 'hard',
  sections: ['graph-search'],
  call: {
    name: 'firstPush',
    takes: {
      ponds: { type: 'int', label: 'Ponds', min: 1, max: 100000, most: 8 },
      streams: { type: 'int[][]', label: 'Streams (from, to)', min: 0, max: 99999, least: 0, upTo: 100000, most: 12 },
      boats: { type: 'int[]', label: 'Pond of each boat', min: 0, max: 99999, least: 1, upTo: 100000, most: 6 },
    },
    gives: 'int[]',
    valid({ ponds, streams, boats }) {
      if (streams.some((s) => s.length !== 2 || s[0] >= ponds || s[1] >= ponds)) return 'Each stream needs two ponds from 0 to ponds - 1.'
      if (boats.some((p) => p >= ponds)) return 'Each boat lies on a pond from 0 to ponds - 1.'
      if (inOrder(outOf(ponds, streams)).length < ponds) return 'These streams lead round in a circle. Water does not do that.'
    },
  },
  examples: [
    { in: { ponds: 7, streams: [[1, 2], [1, 4], [2, 3], [3, 6], [3, 4], [4, 6], [5, 4], [0, 2]], boats: [4, 1, 5] }, out: [1, 4], why: 'Then two boats lie on pond 4, and you can copy each push of one with the other. The third one goes from 5 to 4 and then to 6, which are two more pushes.' },
    { in: { ponds: 4, streams: [[0, 1], [0, 2], [2, 3]], boats: [0, 0] }, out: [], why: 'Both boats lie on the same pond. Your friend copies with one boat whatever you do with the other.' },
    { in: { ponds: 5, streams: [[4, 0], [4, 3], [3, 2], [3, 1], [2, 1]], boats: [2, 3] }, out: [1, 2], why: 'Boat 1 goes to pond 2, where boat 0 lies already. Each of them has exactly one push left. Going to pond 1 would leave your friend a single push.' },
  ],
  hidden: [
    { name: 'One boat, no stream', in: { ponds: 1, streams: [], boats: [0] }, breaks: 'Taking for granted that there is a push. The boat cannot move, so you have lost at once.' },
    { name: 'Three boats, each of them won', in: { ponds: 4, streams: [[3, 2], [3, 1], [2, 1], [2, 0]], boats: [2, 3, 2] }, breaks: 'Counting how many boats win alone. Three do, but the two on pond 2 cancel out, and only boat 1 on pond 3 decides.', catches: ['Asks each boat only whether it is won'] },
    { name: 'Two pushes that cancel out', in: { ponds: 5, streams: [[4, 3], [3, 2], [1, 0]], boats: [1, 4] }, breaks: 'Counting the pushes that are left. Boat 1 has two of them and is still worth 0, so boat 0 only has to take its single stream.', catches: ['Takes the longest way as the number'] },
    { name: 'From nothing to something', in: { ponds: 5, streams: [[4, 3], [3, 2], [1, 0]], boats: [4, 2, 1] }, breaks: 'Leaving out boats that are worth 0. Boat 0 is one, and it can go to a pond worth 1, as much as boat 2 has.', catches: ['Pushes only to a smaller number'] },
    { name: 'Join the other boat', in: { ponds: 4, streams: [[0, 1], [1, 2], [1, 3], [3, 2]], boats: [0, 1] }, breaks: 'Sending a boat to a pond where it is stuck. Boat 1 can do that, but boat 0 is still there then. Both boats have to lie on pond 1.', catches: ['Pushes only to a smaller number', 'Pushes the first boat that can reach a lost pond'] },
    { name: 'Three boats in one place', in: { ponds: 3, streams: [[2, 1], [2, 0]], boats: [2, 1, 2, 2] }, breaks: 'Adding the numbers of the boats. 1 + 1 + 1 is 3, and no single push takes 3 away. Two of these boats cancel out.', catches: ['Adds up the numbers', 'Takes the first stream that fits'] },
    { name: 'A way up', in: { ponds: 6, streams: [[5, 4], [5, 3], [4, 2], [4, 1], [2, 1], [3, 1], [0, 1], [5, 0]], boats: [5, 2, 4, 3] }, breaks: 'Looking only for ponds with a smaller number. A boat on a pond with 0 can go on to a pond with 2 here, and it is the first one that wins.', catches: ['Pushes only to a smaller number'] },
    { name: 'Four boats on one pond', in: { ponds: 3, streams: [[2, 1], [2, 0], [1, 0]], boats: [2, 2, 2, 2] }, breaks: 'Treating boats on one pond as one boat. Four equal boats cancel out in pairs, and your friend copies you.', catches: ['Counts boats on one pond once'] },
    { name: 'Two streams that win', in: { ponds: 6, streams: [[5, 4], [5, 2], [5, 3], [3, 0]], boats: [1, 5] }, breaks: 'Taking the first stream that fits in the order of the list. Ponds 2 and 4 both win here, and the one with the smallest number is asked for.', catches: ['Takes the first stream that fits'] },
    { name: 'Two ponds worth the same', in: { ponds: 6, streams: [[3, 5], [3, 2], [5, 4], [2, 1], [3, 0]], boats: [3, 4, 2] }, breaks: 'Taking the last or the first stream that fits. Ponds 5 and 2 are both worth 1, as much as the other boats together.', catches: ['Takes the first stream that fits'] },
    { name: 'A few ponds by chance', size: 40, make: 'random', breaks: 'Trying all positions of the boats. Forty boats on forty ponds can lie in more ways than any memory can hold.', catches: ['try-all-positions'] },
    { name: 'One long stream', size: 100000, make: (r, n) => { const way = r.shuffle(upTo(n)); return { ponds: n, streams: [...upTo(n - 1).map((i) => [way[i], way[i + 1]]), [way[0], way[1]]], boats: [...upTo(n - 1).map((i) => way[(i >> 1) * 2]), way[n - 2]] } }, breaks: 'Going over all ponds again and again until no number changes, upwards or downwards. The stream visits the ponds in a mixed order, and each number depends on the next.', catches: ['try-all-positions', 'pass-after-pass'] },
    { name: 'All boats on one wide pond', size: 100000, make: (r, n) => { const half = Math.max(2, n >> 1); return { ponds: half + 4, streams: [...upTo(half).map((i) => [half, i]), [half + 1, 0], [half + 2, 0], [half + 2, half + 1], ...upTo(Math.max(0, n - half - 3)).map((i) => [half + 3, i % half])], boats: [...Array(Math.max(2, (n >> 1) * 2 - 2)).fill(half), half + 2] } }, want: ({ boats }) => [boats.length - 1, 0], breaks: 'Looking through the streams of a pond anew for each boat on it. With 99,998 boats and 50,000 streams that would be 5 billion looks, and none of them wins.', catches: ['try-all-positions'] },
    { name: 'Largest size by chance', size: 100000, make: 'random', breaks: 'Remembering positions of all boats, or comparing each boat with each other one. The numbers of the ponds have to be worked out once and then used for all boats.', catches: ['try-all-positions'] },
    { name: 'Every pond flows into all below', size: 100000, make: (r, n) => { const k = Math.max(2, Math.floor((1 + Math.sqrt(1 + 8 * n)) / 2)); return { ponds: k, streams: upTo(k).flatMap((a) => upTo(a).map((b) => [a, b])), boats: r.list(n, () => r.int(0, k - 1)) } }, breaks: 'Numbers that are kept in a list with room for a few values only. With 447 ponds that all flow into each lower one the numbers go up to 446.', catches: ['try-all-positions'] },
  ],
  random: (r, n) => {
    const ponds = n ?? r.int(1, 7), order = r.shuffle(upTo(ponds)), many = ponds < 2 ? 0 : n ?? r.int(0, 11)
    const streams = r.list(many, () => { const i = r.int(1, ponds - 1); return [order[i], order[r.int(0, i - 1)]] })
    return { ponds, streams, boats: r.list(n ?? r.int(1, 4), () => r.int(0, ponds - 1)) }
  },
  worst: (n) => ({ ponds: n, streams: [...upTo(n - 1).map((i) => [i, i + 1])], boats: upTo(n).map((i) => (i >> 1) * 2).map((p) => Math.min(p, n - 1)) }),
  approaches: [{ code: { js: `
function firstPush(ponds, streams, boats) {
  const out = Array.from({ length: ponds }, () => []), into = new Int32Array(ponds);
  for (const [a, b] of streams) {
    out[a].push(b);
    into[b]++;
  }
  const order = [];
  for (let p = 0; p < ponds; p++) if (into[p] === 0) order.push(p);
  for (const p of order) {   // the list grows while it is read
    for (const to of out[p]) if (--into[to] === 0) order.push(to);   //@ order
  }
  const worth = new Int32Array(ponds), near = new Int32Array(ponds + 1).fill(-1);
  for (let j = ponds - 1; j >= 0; j--) {
    const p = order[j];
    for (const to of out[p]) near[worth[to]] = p;
    let w = 0;
    while (near[w] === p) w++;
    worth[p] = w;                                    //@ missing
  }
  let all = 0;
  for (const p of boats) all ^= worth[p];            //@ join
  if (all === 0) return [];                          //@ none
  const tried = new Uint8Array(ponds);
  for (let i = 0; i < boats.length; i++) {
    const p = boats[i];
    if (tried[p]) continue;
    tried[p] = 1;
    const need = worth[p] ^ all;                     //@ need
    let best = ponds;
    for (const to of out[p]) if (worth[to] === need && to < best) best = to;
    if (best < ponds) return [i, best];              //@ found
  }
  return [];
}
` } }],
}
