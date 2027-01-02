// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const number = (b, me) => b.join('').split(me).length - 1
function keep(board, n) { let free = 0; return board.map((row) => [...row].map((x) => (x === '.' && ++free > n ? 'ox'[free % 2] : x)).join('')) }
const strewn = (r, h, w, free) => { const open = new Set(r.shuffle(upTo(h * w)).slice(0, free)); return upTo(h).map((y) => upTo(w).map((x) => (open.has(y * w + x) ? '.' : r.chance(0.5) ? 'o' : 'x')).join('')) }
export default {
  level: 'very hard',
  sections: ['backtracking', 'bits'],
  call: {
    name: 'bestPlace',
    takes: { board: { type: 'string[]', label: 'Rows of the square', letters: 'ox.', lettersSay: 'only o for yours, x for his and . for a free field', least: 1, upTo: 6, most: 6 } },
    gives: 'int[]',
    valid({ board }) {
      if (!board[0].length || board[0].length > 6 || board.some((row) => row.length !== board[0].length)) return 'All rows need the same length, from 1 to 6.'
      if (number(board, '.') > 12) return 'At most 12 fields may be free.'
    },
  },
  examples: [
    { in: { board: ['xooo', '.xxo', '.xxo', 'xx.o'] }, out: [3, 2, 6], why: 'On 3,2 you turn two coasters, and your uncle has to pass. Then you take 1,0 and he takes 2,0. You have 11 and he has 5. The field 2,0 would turn three at once, but you would end 4 behind.' },
    { in: { board: ['.xo', 'x.o', 'ox.'] }, out: [0, 0, 8], why: 'On 0,0 and on 2,2 you turn all that is his, so he passes. The field in the middle stays free and counts for nobody. Both lead to 8, and 0,0 comes first.' },
    { in: { board: ['.ox', 'oox', 'xx.'] }, out: [-1, -1, -9], why: 'You have no line to close, so you pass. He takes 0,0, you pass again, and he takes 2,2. Everything is his.' },
  ],
  hidden: [
    { name: 'One coaster', in: { board: ['o'] }, breaks: 'Taking for granted that somebody can go on. The game is over already, and you are 1 ahead.' },
    { name: 'Nothing but free fields', in: { board: ['...', '...'] }, breaks: 'Putting a coaster where nothing turns. Without a line to close no field is allowed, and it ends level.', catches: ['Puts a coaster anywhere'] },
    { name: 'Fields that stay free', in: { board: ['.xo.', 'o..x'] }, breaks: 'Giving the free fields to the winner. Three stay free here, and they count for nobody.', catches: ['Gives the free fields to the winner'] },
    { name: 'Only a slanting line', in: { board: ['o..', '.x.', '.x.'] }, breaks: 'Looking only along rows and columns. From 2,2 the line goes up to the left.', catches: ['Forgets the slanting lines'] },
    { name: 'You pass, he goes on', in: { board: ['xxo.', '.oxx'] }, breaks: 'Ending the game when you cannot go on. Your uncle still can, twice, and then everything is his.', catches: ['Ends the game when somebody has to pass'] },
    { name: 'He passes twice', in: { board: ['oxx.', 'xx.o', '.oxo'] }, breaks: 'Ending the game when he cannot go on. From 2,0 you get all three free fields, because he has to pass each time.', catches: ['Ends the game when somebody has to pass'] },
    { name: 'Three at once, or two', in: { board: ['xo.o', '.xxo', 'oxo.'] }, breaks: 'Taking the field that turns most. Two of them turn two here, and the one that turns a single coaster is the best.', catches: ['Takes the field that turns most'] },
    { name: 'Two fields that are equally good', in: { board: ['xoo', '.xo', '...'] }, breaks: 'Letting a later field with the same lead replace the first one. 2,0 and 2,1 both end 4 ahead, and 2,0 is read first.', catches: ['Takes the last of several best fields'] },
    { name: 'The first field is the worst', in: { board: ['x..', '.xo', 'oo.'] }, breaks: 'Stopping at the first field that is allowed. From 0,1 you end 4 behind, from 0,2 and from 1,0 you end 4 ahead.', catches: ['Takes the last of several best fields'] },
    { name: 'The end of a row', in: { board: ['xo.ox', '.oxo.'] }, breaks: 'Walking on from the end of a row to the beginning of the next. Seen like that you could go on, but in truth you have to pass.', catches: ['Goes on over the edge'] },
    { name: 'Twelve free, at random', size: 12, make: (r, n) => ({ board: strewn(r, 6, 6, Math.min(12, n)) }), breaks: 'Putting a coaster without a look at all eight directions. With many free fields every one of them comes up.', near: ['play-to-the-end'] },
    { name: 'Twelve free, always many replies', size: 12, make: (r, n) => ({ board: keep(['.oxoo.', '.ox.xo', 'x..ooo', '.ox.x.', 'oox.xx', '.xoo.o'], n) }), want: () => [0, 5, 18], breaks: 'Playing every order of the free fields to the end. There are more than 40 million of them here.', catches: ['play-to-the-end'] },
    { name: 'Twelve free, a whole row open', size: 12, make: (r, n) => ({ board: keep(['oxxxo.', '.oxxxo', 'x.oox.', 'oxoxxx', '.oo.xo', '......'], n) }), want: () => [0, 5, -6], breaks: 'Playing every order of the free fields to the end. You are behind however you play, and the search has to show that for each field.', catches: ['play-to-the-end'] },
    { name: 'Twelve free, close to the end', size: 12, make: (r, n) => ({ board: keep(['..oo.o', 'xoxox.', '.xxooo', '.o..x.', 'x.xoox', 'ox.x.o'], n) }), want: () => [2, 0, 10], breaks: 'A poor order of the fields. Ten places are allowed at the start, and the best one is not the first. Each wrong beginning costs a search of its own.', near: ['play-to-the-end'] },
  ],
  random: (r, n) => {
    if (n) return { board: strewn(r, 6, 6, Math.min(12, n)) }
    const h = r.int(1, 4), w = r.int(2, 4)
    return { board: strewn(r, h, w, Math.min(h * w - 1, r.int(1, 5))) }
  },
  worst: (n) => ({ board: keep(['.oxoo.', '.ox.xo', 'x..ooo', '.ox.x.', 'oox.xx', '.xoo.o'], Math.min(12, n)) }),
  approaches: [{ code: { js: `
function bestPlace(board) {
  const step = board[0].length + 1;   // one empty column between the rows
  const ways = [1, step, step - 1, step + 1].flatMap((d) => [BigInt(d), BigInt(-d)]);
  const bits = (letter) => {
    let out = 0n;
    board.forEach((row, r) => [...row].forEach((x, c) => {
      if (x === letter) out |= 1n << BigInt(r * step + c);
    }));
    return out;
  };
  const size = (set) => {
    let n = 0;
    for (; set; set &= set - 1n) n++;
    return n;
  };
  const mine = bits('o'), other = bits('x'), fields = mine | other | bits('.');
  const known = new Map();

  function places(me, you) {
    const free = fields & ~(me | you);
    let out = 0n;
    for (const d of ways) {
      for (let run = you & me << d; run; run &= you) {
        run <<= d;   // BigInt: a shift by less than 0 goes to the right
        out |= run & free;
      }
    }
    return out;
  }

  function after(me, you) {   // both sides after each place, the other one first
    const out = [];
    for (let can = places(me, you); can; can &= can - 1n) {
      const bit = can & -can;
      let turn = 0n;
      for (const d of ways) {
        let run = 0n, x = bit << d;
        for (; x & you; x <<= d) run |= x;
        if (x & me) turn |= run;
      }
      out.push([you ^ turn, me | bit | turn]);
    }
    return out;
  }

  function ask(me, you, x) {
    const key = me << 48n | you, [low, high] = known.get(key) ?? [-36, 36];
    if (low > x) return low;
    if (high <= x) return high;
    const moves = after(me, you);
    let top = -36;
    if (moves.length) {
      const order = moves.map((move) => [size(places(...move)), move]);
      order.sort((a, b) => a[0] - b[0]);   //@ sort
      for (const [, [y, m]] of order) {
        top = Math.max(top, -ask(y, m, -x - 1));   //@ try
        if (top > x) break;   //@ stop
      }
    } else if (places(you, me)) {
      top = -ask(you, me, -x - 1);   //@ pass
    } else {
      top = size(me) - size(you);   //@ count
    }
    known.set(key, top > x ? [top, high] : [low, top]);   //@ keep
    return top;
  }

  let low = -36, high = 36, x = 0;
  while (low < high) {
    const lead = ask(mine, other, x);   //@ ask
    if (lead > x) low = lead;
    else high = lead;
    x = lead > x ? low : high - 1;   //@ next
  }
  const first = after(mine, other).findIndex(([y, m]) => -ask(y, m, -low) >= low);
  if (first < 0) return [-1, -1, low];   //@ none
  let can = places(mine, other);
  for (let i = 0; i < first; i++) can &= can - 1n;
  const at = (can & -can).toString(2).length - 1;
  return [Math.floor(at / step), at % step, low];   //@ done
}
` } }],
}
