// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const lettersOf = (words) => [...new Set(words.join(''))]
function isRight(got, { first, second, total }) {
  const words = [first, second, total], digit = {}, by = {}
  if (got.length !== 3 || got[0] + got[1] !== got[2]) return false
  return words.every((word, i) => {
    const text = String(got[i])
    return text.length === word.length && text[0] !== '0' && [...word].every((c, x) => (digit[c] ??= text[x]) === text[x] && (by[text[x]] ??= c) === c)
  })
}
export default {
  level: 'hard',
  call: {
    name: 'letterSum',
    takes: {
      first: { type: 'string', label: 'First word', least: 1, upTo: 7, most: 4, letters: 'A-Z', lettersSay: 'only capital letters' },
      second: { type: 'string', label: 'Second word', least: 1, upTo: 7, most: 4, letters: 'A-Z', lettersSay: 'only capital letters' },
      total: { type: 'string', label: 'Word for the result', least: 1, upTo: 8, most: 5, letters: 'A-Z', lettersSay: 'only capital letters' },
    },
    gives: 'int[]',
    valid: ({ first, second, total }) => (lettersOf([first, second, total]).length > 10 ? 'There are only ten digits, so use at most 10 different letters.' : undefined),
  },
  same: (got, want, input) => Array.isArray(got) && (want.length ? isRight(got, input) : got.length === 0),
  examples: [
    { in: { first: 'TWO', second: 'TWO', total: 'WOOD' }, out: [612, 612, 1224], why: 'T is 6, W is 1, O is 2 and D is 4. Then 612 + 612 = 1224, and no other choice of digits works.' },
    { in: { first: 'ON', second: 'ON', total: 'EYE' }, out: [], why: '15 + 15 = 030 would fit, but no number may begin with 0.' },
    { in: { first: 'A', second: 'B', total: 'C' }, out: [1, 2, 3], why: 'There are many solutions, such as 1 + 2 = 3 or 5 + 4 = 9. Any of them is right.' },
  ],
  hidden: [
    { name: 'Words of different length', in: { first: 'SEE', second: 'SO', total: 'NONE' }, breaks: 'Code that does not free a digit when it is taken back.', catches: ['Forgets the carry', 'Does not free a digit when it is taken back'] },
    { name: 'A carry in every column', in: { first: 'OFF', second: 'OFF', total: 'NONE' }, breaks: 'Code that forgets the carry.', catches: ['Forgets the carry', 'Does not free a digit when it is taken back'] },
    { name: 'Right only if two letters share a digit', in: { first: 'TEN', second: 'TEN', total: 'FEE' }, breaks: 'Code that gives two letters the same digit.', catches: ['Gives two letters the same digit', 'Forgets the carry'] },
    { name: 'The result is too short', in: { first: 'EGGS', second: 'EGG', total: 'ICE' }, breaks: 'Code that lets a number begin with 0.', catches: ['Lets a number begin with 0'] },
    { name: 'No carry at the end', in: { first: 'HEN', second: 'HEN', total: 'EGG' }, breaks: 'Code that gives two letters the same digit, or that does not free a digit when it is taken back.', catches: ['Gives two letters the same digit', 'Forgets the carry', 'Does not free a digit when it is taken back'] },
    { name: 'One letter only', in: { first: 'A', second: 'A', total: 'A' }, breaks: 'Code that lets a number begin with 0.', catches: ['Lets a number begin with 0'] },
    { name: 'Six letters', in: { first: 'BED', second: 'RED', total: 'BALL' }, breaks: 'Code that forgets the carry, or that lets a number begin with 0.', catches: ['Gives two letters the same digit', 'Lets a number begin with 0', 'Forgets the carry', 'Does not free a digit when it is taken back'] },
    { name: 'Six letters, longer words', in: { first: 'SEED', second: 'ADD', total: 'APPLE' }, breaks: 'Code that does not free a digit when it is taken back, or that forgets the carry.', catches: ['Forgets the carry', 'Does not free a digit when it is taken back'] },
    { name: 'Random, size 10', size: 10, make: 'random', breaks: 'Code that does not free a digit when it is taken back, or that forgets the carry.', catches: ['Forgets the carry', 'Does not free a digit when it is taken back'], near: ['every-row-of-digits: js, python'] },
    { name: 'Hardest, size 10', size: 10, make: 'worst', breaks: 'Code that gives two letters the same digit, or that does not free a digit when it is taken back.', catches: ['Forgets the carry', 'Does not free a digit when it is taken back'], near: ['every-row-of-digits: js, python'] },
  ],
  random: (r, n) => {
    const code = r.shuffle([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']), word = (x) => [...String(x)].map((d) => code[d]).join(''), num = (len) => r.int(10 ** (len - 1), 10 ** len - 1)
    if (!n && r.int(0, 3) === 0) { const [first, second] = [1, 2].map(() => Array.from({ length: r.int(1, 3) }, () => code[r.int(0, 3)]).join('')); return { first, second, total: Array.from({ length: r.int(1, 3) }, () => code[r.int(0, 4)]).join('') } }
    for (;;) {
      const a = num(n ? 7 : r.int(1, 3)), b = num(n ? 7 : r.int(1, 3)), words = [a, b, a + b].map(word), k = lettersOf(words).length
      if (n ? k === n && (n < 10 || a + b > 9999999) : k < 7) return { first: words[0], second: words[1], total: words[2] }
    }
  },
  worst: (n) => (n > 8 ? { first: 'HLYNYHL', second: 'IHEUIC', total: 'HDCVUEC' } : { first: 'KYAMVHV', second: 'MQVMAVK', total: 'YRHAVMR' }),
  approaches: [{ code: { js: `
function letterSum(first, second, total) {
  const words = [first, second, total], weight = {};
  words.forEach((word, i) => {
    let place = i < 2 ? 1 : -1;
    for (const letter of [...word].reverse()) {
      weight[letter] = (weight[letter] ?? 0) + place;       //@ weigh
      place *= 10;
    }
  });
  const heavy = (letter) => Math.abs(weight[letter]);
  const letters = Object.keys(weight).sort((a, b) => heavy(b) - heavy(a));   //@ sort
  const heads = first[0] + second[0] + total[0];
  const digit = {}, used = Array(10).fill(false);

  function go(i, balance) {
    let most = balance, least = balance;
    for (const letter of letters.slice(i)) {
      if (weight[letter] > 0) most += 9 * weight[letter];
      else least += 9 * weight[letter];
    }
    if (most < 0 || least > 0) return false;                //@ reach
    if (i === letters.length) return true;                  //@ done
    const letter = letters[i];
    for (let d = 0; d < 10; d++) {
      if (used[d] || (d === 0 && heads.includes(letter))) continue;
      digit[letter] = d;                                    //@ give
      used[d] = true;
      if (go(i + 1, balance + d * weight[letter])) return true;
      used[d] = false;                                      //@ back
    }
    return false;
  }

  if (!go(0, 0)) return [];                                 //@ none
  return words.map((word) => [...word].reduce((n, c) => n * 10 + digit[c], 0));   //@ end
}
` } }],
}
