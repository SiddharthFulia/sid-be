// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const SIDES = 'LRDUBF'
const pointOf = (i) => {
  const a = i >> 3, p = [0, 0, 0]
  p[a] = i & 4 ? 2 : -2
  p[(a + 1) % 3] = i & 2 ? 1 : -1
  p[(a + 2) % 3] = i & 1 ? 1 : -1
  return p
}
const indexOf = (p) => {
  const a = p.findIndex((x) => Math.abs(x) === 2)
  return 8 * a + (p[a] > 0 ? 4 : 0) + (p[(a + 1) % 3] > 0 ? 2 : 0) + (p[(a + 2) % 3] > 0 ? 1 : 0)
}
const TURNS = {}
for (let side = 0; side < 6; side++) {
  const axis = side >> 1, sign = side % 2 ? 1 : -1, b = (axis + 1) % 3, c = (axis + 2) % 3, source = Array.from({ length: 24 }, (_, i) => i)
  for (let i = 0; i < 24; i++) {
    const p = pointOf(i), q = [...p]
    if (p[axis] * sign < 0) continue
    q[b] = sign * p[c]
    q[c] = -sign * p[b]
    source[indexOf(q)] = i
  }
  let table = source
  for (const times of '123') {
    TURNS[SIDES[side] + times] = table
    table = source.map((i) => table[i])
  }
}
const turned = (cube, name) => TURNS[name].map((i) => cube[i]).join('')
const START = [...SIDES].map((x) => x.repeat(4)).join('')
const NINE = ['R', 'U', 'F'].flatMap((side) => ['1', '2', '3'].map((times) => side + times))
const undo = (name) => name[0] + (4 - name[1])
const mixed = (mix) => mix.reduce(turned, START)
const inOrder = (cube) => [0, 4, 8, 12, 16, 20].every((i) => cube.slice(i, i + 4) === cube[i].repeat(4))
const goalOf = (cube) => [...SIDES].map((_, s) => SIDES[SIDES.indexOf(cube[8 * (s >> 1)]) ^ (s % 2)].repeat(4)).join('')
function solve(mix) {
  const cube = mixed(mix), done = goalOf(cube)
  const ways = [new Map([[cube, []]]), new Map([[done, []]])], layers = [[cube], [done]], rounds = []
  while (cube !== done) {
    const k = layers[0].length <= layers[1].length ? 0 : 1, fresh = []
    let meet = null
    for (const now of layers[k]) {
      for (const name of NINE) {
        const after = turned(now, name)
        if (meet || ways[k].has(after)) continue
        ways[k].set(after, k ? [undo(name), ...ways[1].get(now)] : [...ways[0].get(now), name])
        fresh.push(after)
        if (ways[1 - k].has(after)) meet = after
      }
    }
    layers[k] = fresh
    rounds.push({ k, count: fresh.length, cube: meet ?? fresh[0], meet })
    if (meet) return { cube, done, rounds, answer: [...ways[0].get(meet), ...ways[1].get(meet)], first: ways[0].get(meet).length }
  }
  return { cube, done, rounds, answer: [], first: 0 }
}
function longMix(seed) {
  let x = seed * 7919
  const next = (n) => { x = (x * 48271) % 2147483647; return x % n }
  return Array.from({ length: 1000 }, () => 'UDLRFB'[next(6)] + (1 + next(3)))
}
export default {
  level: 'very hard',
  sections: ['graph-search', 'offline-methods'],
  call: {
    name: 'turnBack',
    takes: { mix: { type: 'string[]', label: 'Turns that mixed the cube', least: 1, upTo: 1000, most: 8 } },
    gives: 'string[]',
    valid({ mix }) {
      if (mix.some((name) => !/^[UDLRFB][123]$/.test(name))) return 'A turn is one of the letters U, D, L, R, F, B and a number from 1 to 3.'
    },
  },
  same: (got, want, { mix }) => Array.isArray(got) && got.length === want.length && got.every((name) => /^[UDLRFB][123]$/.test(name)) && inOrder(got.reduce(turned, mixed(mix))),
  examples: [
    { in: { mix: ['U1', 'D1', 'F1', 'R3', 'B1'] }, out: ['F3', 'U1', 'F3', 'R2'], why: 'Going back turn by turn would take five. Four are enough, and then other colours are up and in front than at the beginning.' },
    { in: { mix: ['R1', 'L3'] }, out: [], why: 'Both halves have turned the same way round. So the whole cube was turned, and each side still has one colour.' },
    { in: { mix: ['F3', 'F3'] }, out: ['F2'], why: 'Six quarter turns of the front are the same as two. One more half turn puts it right.' },
  ],
  hidden: [
    { name: 'The whole cube was turned', in: { mix: ['U3', 'D1'] }, breaks: 'Waiting until the first colours are on their old sides. Each side has one colour, so nothing is left to do.', catches: ['Wants each colour back on its old side', 'Goes back turn by turn'] },
    { name: 'Turned upside down', in: { mix: ['F2', 'B2'] }, breaks: 'The same with half turns. Up and down have changed places, and the cube is in order.', catches: ['Wants each colour back on its old side'] },
    { name: 'A single turn', in: { mix: ['B1'] }, breaks: 'Expecting at least one step on both walks. One of them never leaves its first cube here.' },
    { name: 'Three half turns', in: { mix: ['U2', 'R2', 'F2'] }, breaks: 'Going round by quarter turns only. A half turn is one turn, so the answer has three.', catches: ['Counts a half turn as two'] },
    { name: 'Up, then left', in: { mix: ['U1', 'L1'] }, breaks: 'Mixing with R instead of L. That gives the same cube, but it lies differently, and the answer turns the wrong sides.', catches: ['Turns R instead of L when mixing', 'Does not take back the second walk'] },
    { name: 'There and back again', in: { mix: ['R1', 'U1', 'R3', 'U3'] }, breaks: 'Thinking that opposite turns cancel. Between them another side has moved, and it takes four turns.', catches: ['Does not take back the second walk'] },
    { name: 'All six sides', in: { mix: ['D1', 'L2', 'F1', 'R3', 'U2', 'B3'] }, breaks: 'Mixing up where the cells of one side go. Each of the six sides moves here once.', catches: ['Turns R instead of L when mixing'] },
    { name: 'Eleven turns away', make: () => ({ mix: ['F3', 'L3', 'R2', 'F1', 'L1', 'B2', 'F1', 'B3', 'R3', 'B3', 'U1', 'R3', 'D3', 'R1'] }), want: ({ mix }) => solve(mix).answer, breaks: 'Walking from one end only. Nearly all 3,674,160 cubes come before the one in order, each with its way.', catches: ['one-walk'] },
    { name: 'Eleven turns once more', make: () => ({ mix: ['F2', 'R1', 'L2', 'R2', 'U3', 'B3', 'R2', 'D2', 'F2', 'D1', 'L3', 'U2', 'L1', 'D1'] }), want: ({ mix }) => solve(mix).answer, breaks: 'Searching in depth, turn by turn. Eleven turns with nine choices each are more than 31 billion rows.', catches: ['one-walk'] },
    { name: 'A thousand turns', make: () => ({ mix: longMix(5) }), want: ({ mix }) => solve(mix).answer, breaks: 'Undoing them all. After a thousand turns the cube is still only ten turns away from the order.', catches: ['one-walk', 'Goes back turn by turn'] },
  ],
  random: (r) => ({ mix: r.list(r.int(1, 5), () => r.pick([...'UDLRFB']) + r.int(1, 3)) }),
  approaches: [{ code: { js: `
const SIDES = 'LRDUBF';                                   // opposite sides stand together
const NINE = ['R1', 'R2', 'R3', 'U1', 'U2', 'U3', 'F1', 'F2', 'F3'];

function makeTurns() {
  const point = (i) => {                                  // cell i, four for each side
    const a = i >> 3, p = [0, 0, 0];
    p[a] = i & 4 ? 2 : -2;
    p[(a + 1) % 3] = i & 2 ? 1 : -1;
    p[(a + 2) % 3] = i & 1 ? 1 : -1;
    return p;
  };
  const index = (p) => {
    const a = p.findIndex((x) => Math.abs(x) === 2);
    return 8 * a + 4 * (p[a] > 0) + 2 * (p[(a + 1) % 3] > 0) + (p[(a + 2) % 3] > 0);
  };
  const turns = {};
  for (let s = 0; s < 6; s++) {
    const axis = s >> 1, sign = s % 2 ? 1 : -1, b = (axis + 1) % 3, c = (axis + 2) % 3;
    const source = Array.from({ length: 24 }, (_, i) => i);
    for (let i = 0; i < 24; i++) {
      const p = point(i);
      if (p[axis] * sign < 0) continue;                   // this cell does not move
      [p[b], p[c]] = [sign * p[c], -sign * p[b]];
      source[index(p)] = i;
    }
    let table = source;
    for (const times of '123') {
      turns[SIDES[s] + times] = table;
      const last = table;
      table = source.map((i) => last[i]);
    }
  }
  return turns;
}

function turnBack(mix) {
  const turns = makeTurns();
  const turn = (cube, name) => {
    let after = '';
    for (const i of turns[name]) after += cube[i];
    return after;
  };
  let cube = [...SIDES].map((side) => side.repeat(4)).join(''), done = '';
  for (const name of mix) cube = turn(cube, name);        //@ mix
  for (let s = 0; s < 6; s++) {                           // the corner at 0, 8 and 16 stays
    const colour = SIDES.indexOf(cube[(s >> 1) * 8]);     //@ goal
    done += SIDES[colour ^ (s % 2)].repeat(4);            //@ goal
  }

  if (cube === done) return [];                           //@ none
  const ways = [new Map([[cube, []]]), new Map([[done, []]])];   //@ begin
  const layers = [[cube], [done]];                        //@ begin
  while (true) {
    const k = layers[0].length <= layers[1].length ? 0 : 1;   //@ side
    const fresh = [];
    for (const now of layers[k]) {
      for (const name of NINE) {
        const after = turn(now, name);                    //@ turn
        if (ways[k].has(after)) continue;
        const back = name[0] + (4 - name[1]), way = ways[k].get(now);   //@ keep
        ways[k].set(after, k ? [back, ...way] : [...way, name]);   //@ keep
        fresh.push(after);                                //@ keep
        if (ways[1 - k].has(after))
          return [...ways[0].get(after), ...ways[1].get(after)];   //@ meet
      }
    }
    layers[k] = fresh;
  }
}
` } }],
}
