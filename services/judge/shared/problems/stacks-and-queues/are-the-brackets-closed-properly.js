// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const PAIRS = ['()', '[]', '{}']
function inOrder(r, n) {
  const open = []
  let text = ''
  while (text.length < n) {
    if (open.length && (open.length >= n - text.length || r.chance(0.5))) text += open.pop()
    else { const [a, b] = r.pick(PAIRS); text += a; open.push(b) }
  }
  return text
}
export default {
  level: 'easy',
  call: {
    name: 'allClosed',
    takes: { text: { type: 'string', label: 'Brackets', least: 0, upTo: 100000, most: 12, letters: '()\\[\\]{}', lettersSay: 'only the brackets ( ) [ ] { }' } },
    gives: 'bool',
  },
  examples: [
    { in: { text: '([{}])[]' }, out: true, why: 'The curly pair lies inside the square one, and that one inside the round one. The last pair stands on its own.' },
    { in: { text: '([)]' }, out: false, why: 'There is one of each, but the round bracket closes while the square one inside it is still open.' },
    { in: { text: '{}((' }, out: false, why: 'The curly pair is fine. The two round brackets are never closed.' },
    { in: { text: '[]}' }, out: false, why: 'The last bracket closes something that was never opened.' },
  ],
  cases: [
    { name: 'Empty text', in: { text: '' } },
    { name: 'One bracket', in: { text: '(' } },
    { name: 'Closing first', in: { text: ')(' } },
    { name: 'The wrong kind closes', in: { text: '(]' } },
    { name: 'One closing bracket too many', in: { text: '(()))' } },
    { name: 'The first one stays open', in: { text: '[()[]' } },
    { name: 'Side by side', in: { text: '()[]{}()' } },
    { name: 'Six inside each other', in: { text: '{[({[()]})]}' } },
    { name: 'The partner waits further down', in: { text: '([))' } },
    { name: 'Two pairs cross deep inside', in: { text: '{(([}]))' } },
  ],
  large: [1000, 100000],
  random(r, n = r.int(0, 12)) {
    let text = inOrder(r, n - (n % 2))
    if (n % 2) text += r.pick('()[]{}')
    if (r.chance(0.5)) return { text }
    const i = r.int(0, Math.max(0, n - 1)), j = r.int(0, Math.max(0, n - 1)), list = [...text]
    if (n) r.chance(0.5) ? ([list[i], list[j]] = [list[j], list[i]]) : (list[i] = r.pick('()[]{}'))
    return { text: list.join('') }
  },
  worst(n) {
    const half = n >> 1, open = Array.from({ length: half }, (_, i) => '{[('[i % 3]), close = { '{': '}', '[': ']', '(': ')' }
    return { text: open.join('') + open.reverse().map((c) => close[c]).join('') + (n % 2 ? '(' : '') }
  },
  approaches: [{ code: { js: `
const PARTNER = { ")": "(", "]": "[", "}": "{" };

function allClosed(text) {
  const waiting = [];                            //@ begin
  for (const c of text) {
    if (!(c in PARTNER)) {                       //@ open
      waiting.push(c);                           //@ open
    } else if (waiting.at(-1) === PARTNER[c]) {  //@ close
      waiting.pop();                             //@ close
    } else {
      return false;                              //@ wrong
    }
  }
  return waiting.length === 0;                   //@ end
}
` } }],
}
