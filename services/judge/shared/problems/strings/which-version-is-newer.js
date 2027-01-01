// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
const partsIn = (n) => Math.min(100, Math.max(1, Math.floor((n + 1) / 20)))
export default {
  level: 'easy',
  sections: ['two-pointers'],
  call: {
    name: 'newerVersion',
    takes: {
      first: { type: 'string', label: 'Version on the first phone', letters: '0-9.', lettersSay: 'only digits and dots', least: 1, upTo: 2000, most: 9 },
      second: { type: 'string', label: 'Version on the second phone', letters: '0-9.', lettersSay: 'only digits and dots', least: 1, upTo: 2000, most: 9 },
    },
    gives: 'string',
    valid: ({ first, second }) => {
      for (const version of [first, second]) {
        const parts = version.split('.')
        if (parts.some((part) => part === '')) return 'Between two dots, at the beginning and at the end there has to be a number.'
        if (parts.length > 100) return 'A version has at most 100 parts.'
        if (parts.some((part) => Number(part) > 1e9)) return 'A part is at most 1,000,000,000.'
      }
      return undefined
    },
  },
  examples: [
    { in: { first: '4.0.9.1', second: '4.0.10' }, out: '4.0.10', why: '4 and 0 are equal. Then 10 is more than 9, and that decides. The 1 at the end of the first version is no longer looked at.' },
    { in: { first: '3.12.08', second: '3.12.8.0' }, out: 'same', why: '08 is the number 8. The first version has no fourth part, so a 0 stands against the 0.' },
    { in: { first: '7.2', second: '7.2.0.1' }, out: '7.2.0.1', why: 'The first version goes on with 0 and 0. The fourth part is 0 against 1.' },
  ],
  hidden: [
    { name: 'Nothing but a zero', in: { first: '0', second: '0' }, breaks: 'Naming a winner in every case. Two equal versions have none.' },
    { name: 'One digit more', in: { first: '3.99.8', second: '3.100' }, breaks: 'Comparing signs, not numbers. The sign 9 comes after the sign 1, but 99 is less than 100.', catches: ['Compares the two texts as a dictionary does', 'Cuts at the dots, but compares text'] },
    { name: 'Zeros in front', in: { first: '6.007', second: '6.7' }, breaks: 'Comparing the parts as text. “007” and “7” look different and are the same number.', catches: ['Cuts at the dots, but compares text', 'Compares the two texts as a dictionary does'] },
    { name: 'Zeros behind', in: { first: '5', second: '5.0.0' }, breaks: 'Taking the longer version for the newer one. The two parts more are both 0.', catches: ['Takes the longer one when the rest is equal', 'Leaves out the dots', 'Compares the two texts as a dictionary does'] },
    { name: 'Something left at the end', in: { first: '8.1.0.0.2', second: '8.1' }, breaks: 'Stopping where the shorter version ends. The 2 in the fifth place is still to come.', catches: ['Stops where the shorter one ends'] },
    { name: 'The very first version', in: { first: '0', second: '0.0.0.1' }, breaks: 'Calling both the same because the first one has ended. Three parts later a 1 stands against nothing.', catches: ['Stops where the shorter one ends'] },
    { name: 'One early win, then only losses', in: { first: '2.0.1.0', second: '1.7.3.9' }, breaks: 'Going on after the first difference. The second version is ahead in three parts, and it does not help.', catches: ['Counts who is ahead in more parts'] },
    { name: 'Few parts against large ones', in: { first: '12.1000', second: '13.5' }, breaks: 'Leaving out the dots. That compares 121000 with 135, although 13 is more than 12.', catches: ['Leaves out the dots'] },
    { name: 'A part of a million', in: { first: '1.0.1000000', second: '1.1.0' }, breaks: 'Packing the parts into one number with three digits for each. The million runs over into the parts before it.', catches: ['Gives three digits to each part'] },
    { name: 'The largest part there can be', in: { first: '1000000000', second: '999999999' }, breaks: 'Comparing from the left sign by sign. A billion begins with a 1 and is still the larger number.', catches: ['Compares the two texts as a dictionary does', 'Cuts at the dots, but compares text'] },
    { name: 'Longest text, the last part decides', size: 2000, make: (r, n) => { const front = range(0, partsIn(n) - 1).map(() => String(r.int(0, 1e9)).padStart(19, '0')), rest = n - 20 * front.length; return { first: [...front, '7'.padStart(rest, '0')].join('.'), second: [...front, '8'.padStart(rest, '0')].join('.') } }, want: ({ second }) => second, breaks: 'Looking only at the first few parts, or losing digits. 99 parts are equal, and the last is 7 against 8.' },
    { name: 'Longest text, and still the same', size: 2000, make: (r, n) => { const zeros = range(0, partsIn(n) - 1).map(() => '0'.repeat(19)); return { first: '7', second: ['7'.padStart(n - 20 * zeros.length, '0'), ...zeros].join('.') } }, want: () => 'same', breaks: 'Judging by the length. 1 sign stands against 2,000, and all that is written there more is zeros.', catches: ['Takes the longer one when the rest is equal', 'Compares the two texts as a dictionary does'] },
  ],
  random(r, n) {
    if (n) { const part = () => String(r.int(0, 999)).padStart(3, '0'), all = range(0, Math.max(1, n >> 2)).map(part); return { first: all.join('.'), second: [...all.slice(0, -1), part()].join('.') } }
    const part = () => `${r.chance(0.15) ? '0' : ''}${r.pick([0, 0, 1, 2, 9, 10, 11])}`, front = range(0, r.int(0, 2)).map(part)
    const end = () => range(0, r.int(front.length ? 0 : 1, 2)).map(part)
    const a = [...front, ...end()], b = r.chance(0.2) ? [...a.map((x) => (r.chance(0.3) ? `0${x}` : x)), ...range(0, r.int(0, 2)).map(() => '0')] : [...front, ...end()]
    const fit = (xs) => { const text = xs.join('.'); return text.length > 9 ? fit(xs.slice(0, -1)) : text }
    return r.chance(0.5) ? { first: fit(a), second: fit(b) } : { first: fit(b), second: fit(a) }
  },
  worst(n) { const version = '12.'.repeat(Math.ceil(n / 3)).slice(0, -1); return { first: version, second: version } },
  approaches: [{ code: { js: `
function newerVersion(first, second) {
  let i = 0, j = 0;                                      //@ begin
  while (i < first.length || j < second.length) {        //@ read
    let a = 0, b = 0;                                    //@ read
    while (i < first.length && first[i] !== '.') {       //@ read
      a = a * 10 + Number(first[i]);                     //@ one
      i++;                                               //@ one
    }
    while (j < second.length && second[j] !== '.') {     //@ read
      b = b * 10 + Number(second[j]);                    //@ two
      j++;                                               //@ two
    }
    if (a !== b) {                                       //@ read
      return a > b ? first : second;                     //@ decide
    }
    i++;                                                 //@ skip
    j++;                                                 //@ skip
  }
  return 'same';                                         //@ end
}
` } }],
}
