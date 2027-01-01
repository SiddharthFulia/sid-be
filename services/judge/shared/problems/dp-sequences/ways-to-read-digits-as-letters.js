// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'waysToRead',
    takes: { digits: { type: 'string', label: 'Digits', least: 1, upTo: 100000, most: 7, letters: '0-9', lettersSay: 'only the digits 0 to 9' } },
    gives: 'int',
  },
  examples: [
    { in: { digits: '212105' }, out: 3, why: '2 1 2 10 5, 21 2 10 5 and 2 12 10 5, that is babje, ubje and blje. The 0 fits only behind the 1.' },
    { in: { digits: '27' }, out: 1, why: 'Only 2 and 7, that is bg. There is no letter with the number 27.' },
    { in: { digits: '306' }, out: 0, why: 'The 0 would have to be the end of 30, and 30 is too large.' },
    { in: { digits: '1111' }, out: 5, why: 'aaaa, kaa, aka, aak and kk.' },
  ],
  cases: [
    { name: 'One digit', in: { digits: '7' } },
    { name: 'Only a zero', in: { digits: '0' } },
    { name: 'A zero in front', in: { digits: '012' } },
    { name: 'Exactly 26', in: { digits: '26' } },
    { name: 'Two zeros in a row', in: { digits: '1200' } },
    { name: 'Tens and twenties', in: { digits: '102010' } },
    { name: 'A pair with a zero in the middle', in: { digits: '1012' } },
    { name: 'Nothing can be joined', in: { digits: '98765' } },
    { name: 'Larger and smaller than 26', in: { digits: '2526272' } },
    { name: 'Twenty times the same', in: { digits: '11111111111111111111' } },
  ],
  large: [1000, 100000],
  random(r, n = null) {
    if (!n) return { digits: r.word(r.int(1, 7), '1112225670') }
    let digits = ''
    while (digits.length < n) digits += r.pick(['1', '2', '1', '2', '6', '9', '10', '20'])
    return { digits: digits.slice(0, n - 1) + '1' }
  },
  worst: (n) => ({ digits: '1'.repeat(n) }),
  approaches: [{ code: { js: `
function waysToRead(digits) {
  let before = 0, here = 1;                              //@ begin
  for (let k = 0; k < digits.length; k++) {
    let count = digits[k] !== '0' ? here : 0;            //@ one
    const pair = k > 0 ? Number(digits[k - 1] + digits[k]) : 0;
    if (pair >= 10 && pair <= 26) count += before;       //@ two add
    before = here;                                       //@ move
    here = count % 1000000007;                           //@ move
  }
  return here;                                           //@ end
}
` } }],
}
