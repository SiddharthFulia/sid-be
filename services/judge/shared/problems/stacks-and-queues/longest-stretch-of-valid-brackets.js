// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function inOrder(r, n) {
  let open = 0, text = ''
  while (text.length < n) {
    if (open && (open >= n - text.length || r.chance(0.5))) { text += ')'; open-- } else { text += '('; open++ }
  }
  return text
}
export default {
  level: 'hard',
  sections: ['strings', 'dp-sequences'],
  call: {
    name: 'longestValid',
    takes: { text: { type: 'string', label: 'Brackets', least: 0, upTo: 100000, most: 12, letters: '()', lettersSay: 'only the round brackets ( and )' } },
    gives: 'int',
  },
  examples: [
    { in: { text: '(()())(()' }, out: 6, why: 'The first six belong together: one pair around two others. Then one bracket opens that is never closed, so the last pair stands alone.' },
    { in: { text: '((())' }, out: 4, why: 'The very first bracket has no partner. The stretch begins right after it.' },
    { in: { text: ')()())()' }, out: 4, why: 'Two pairs side by side make one stretch of 4. The bracket behind them closes nothing and cuts them off from the last pair.' },
    { in: { text: '))((' }, out: 0, why: 'Two close too early and two open too late. No pair fits.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'A single bracket', in: { text: ')' } },
    { name: 'Closing before opening', in: { text: ')(' } },
    { name: 'The whole text', in: { text: '(())()' } },
    { name: 'The longest one is the last', in: { text: '())((()))' } },
    { name: 'One stays open in the middle', in: { text: '()()(()()()' } },
    { name: 'Joined only by the last bracket', in: { text: ')()(()()))' } },
    { name: 'Two walls, three pieces', in: { text: '()(()()(()' } },
    { name: 'Deep but never closed', in: { text: '((((()' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 12)) {
    let text = ''
    while (text.length < n) text += r.chance(0.35) ? r.pick('()') : inOrder(r, 2 * r.int(1, n > 12 ? 40 : 3))
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: '('.repeat(n - (n >> 1)) + ')'.repeat(n >> 1) }),
  approaches: [{ code: { js: `
function longestValid(text) {
  const n = text.length;
  return Math.max(walk(text, 0, n, 1), walk(text, n - 1, -1, -1));   //@ end
}

function walk(text, from, to, step) {
  const first = step > 0 ? "(" : ")";
  let ahead = 0, behind = 0, best = 0;           //@ begin
  for (let i = from; i !== to; i += step) {
    if (text[i] === first) ahead++;              //@ count ahead
    else behind++;                               //@ behind
    if (ahead === behind) {                      //@ equal
      best = Math.max(best, 2 * behind);         //@ equal
    } else if (behind > ahead) {                 //@ wall
      ahead = behind = 0;                        //@ wall
    }
  }
  return best;
}
` } }],
}
