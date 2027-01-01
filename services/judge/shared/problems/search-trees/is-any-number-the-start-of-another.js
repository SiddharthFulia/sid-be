// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['advanced-strings'],
  call: {
    name: 'allReachable',
    takes: { numbers: { type: 'string[]', label: 'Telephone numbers', least: 1, upTo: 10000, most: 6 } },
    gives: 'bool',
    valid({ numbers }) {
      const odd = numbers.find((x) => !/^[0-9]{1,10}$/.test(x))
      if (odd !== undefined) return `“${odd}” is not allowed. Take 1 to 10 digits.`
      const seen = new Set(), twice = numbers.find((x) => seen.size === seen.add(x).size)
      return twice === undefined ? undefined : `${twice} is there twice. Every number may occur only once.`
    },
  },
  examples: [
    { in: { numbers: ['408', '39', '52', '4071', '523'] }, out: false, why: '523 begins with 52. Whoever dials 523 is connected to 52 after two digits.' },
    { in: { numbers: ['7', '15', '187', '207', '14'] }, out: true, why: 'The 7 stands at the end of 187 and of 207, but not at the beginning. That does no harm.' },
    { in: { numbers: ['6301', '88', '63'] }, out: false, why: 'The longer number stands first in the list here. The order does not matter: 6301 cannot be reached.' },
  ],
  cases: [
    { name: 'A single number', in: { numbers: ['112'] } },
    { name: 'All ten digits alone', in: { numbers: ['3', '1', '4', '0', '5', '9', '2', '6', '8', '7'] } },
    { name: 'One digit too many', in: { numbers: ['5', '6', '55'] } },
    { name: 'Same length can never clash', in: { numbers: ['2210', '2201', '2120', '2012'] } },
    { name: 'The long one first', in: { numbers: ['90125', '4', '901'] } },
    { name: 'Other numbers in between', in: { numbers: ['12', '30', '121', '41', '1300', '2'] } },
    { name: 'Between the two stands another one', in: { numbers: ['3', '4', '31', '30'] } },
    { name: 'Zeros at the beginning', in: { numbers: ['00', '0', '1'] } },
    { name: 'In the middle, not at the beginning', in: { numbers: ['81', '4817', '981', '08'] } },
    { name: 'The end is the same', in: { numbers: ['45', '345', '2345', '12345'] } },
  ],
  large: [1000, 10000],
  random(r, n) {
    const all = new Set(), small = n === undefined, count = n ?? r.int(2, 6)
    while (all.size < count) all.add(small ? r.word(r.int(1, 4), '0123456789'.slice(0, 7)) : r.word(10, '0123456789'))
    const numbers = [...all]
    // Now and then one number becomes the beginning of another one
    if (r.chance(small ? 0.25 : 0.5) && count > 1) { const cut = numbers[0].slice(0, r.int(1, numbers[0].length)); if (!all.has(cut)) numbers[1] = cut }
    return { numbers: r.shuffle(numbers) }
  },
  worst: (n) => ({ numbers: Array.from({ length: n }, (_, i) => `77777${String((i * 7919) % 100000).padStart(5, '0')}`) }),
  approaches: [{ code: { js: `
const newNode = () => ({ next: new Map(), end: false });

function allReachable(numbers) {
  const root = newNode();                  //@ begin
  for (const number of numbers) {
    let node = root, fresh = false;
    for (const digit of number) {
      if (!node.next.has(digit)) {
        node.next.set(digit, newNode());   //@ add
        fresh = true;                      //@ add
      }
      node = node.next.get(digit);         //@ go
      if (node.end) return false;          //@ mark
    }
    if (!fresh) return false;              //@ inside
    node.end = true;                       //@ end
  }
  return true;                             //@ fine
}
` } }],
}
