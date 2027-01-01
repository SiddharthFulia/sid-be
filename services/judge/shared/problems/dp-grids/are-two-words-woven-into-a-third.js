// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const upTo = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
export default {
  level: 'medium',
  call: {
    name: 'couldBeJoined',
    takes: {
      first: { type: 'string', label: 'First track', least: 0, upTo: 500, most: 5, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      second: { type: 'string', label: 'Second track', least: 0, upTo: 500, most: 5, letters: 'a-z', lettersSay: 'only small letters from a to z' },
      train: { type: 'string', label: 'Train', least: 0, upTo: 1000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' },
    },
    gives: 'bool',
  },
  examples: [
    { in: { first: 'cot', second: 'cap', train: 'cacopt' }, out: true, why: 'The first c and the a come from the second track, then c and o from the first one, then p from the second and t from the first.' },
    { in: { first: 'cot', second: 'cap', train: 'taccop' }, out: false, why: 'The letters are right, but no train can begin with t: on the first track two wagons stand in front of it.' },
    { in: { first: 'at', second: 'an', train: 'atna' }, out: false, why: '“at” and “an” can both be found in it, but both need the first a. The a at the end comes too late for either.' },
  ],
  cases: [
    { name: 'No wagon at all', in: { first: '', second: '', train: '' } },
    { name: 'Only one track is used', in: { first: '', second: 'tea', train: 'tea' } },
    { name: 'A wagon too many', in: { first: 'on', second: 'up', train: 'onups' } },
    { name: 'A wagon is missing', in: { first: 'on', second: 'up', train: 'onu' } },
    { name: 'A strange wagon at the end', in: { first: 'aa', second: 'aa', train: 'aaab' } },
    { name: 'Only the longer way round works', in: { first: 'aab', second: 'aac', train: 'aaacab' } },
    { name: 'One after the other', in: { first: 'pin', second: 'pit', train: 'pitpin' } },
    { name: 'The right end after a wrong middle', in: { first: 'on', second: 'no', train: 'oonn' } },
    { name: 'Both words would use the same wagon', in: { first: 'xy', second: 'xz', train: 'xzyx' } },
    { name: 'All alike', in: { first: 'eee', second: 'eeee', train: 'eeeeeee' } },
  ],
  large: [12, 500],
  random: (r, n) => {
    const pool = n ? 'abc' : r.pick(['ab', 'abc', 'abcd']), size = () => n ?? r.int(0, 5), first = r.word(size(), pool), second = r.word(size(), pool), train = []
    for (let i = 0, j = 0; i < first.length || j < second.length;) if (j === second.length || (i < first.length && r.chance(0.5))) train.push(first[i++]); else train.push(second[j++])
    if (r.chance(n ? 0.1 : 0.5) && train.length > 1) { const a = r.int(0, train.length - 2), b = r.int(a + 1, train.length - 1); [train[a], train[b]] = [train[b], train[a]] }
    return { first, second, train: train.join('') }
  },
  worst: (n) => ({ first: 'a'.repeat(n), second: 'a'.repeat(n), train: `${'a'.repeat(2 * n - 1)}b` }),
  approaches: [{ code: { js: `
function couldBeJoined(first, second, train) {
  const n = first.length, m = second.length;
  if (n + m !== train.length) return false;          //@ length
  let possible = new Set([0]);                       //@ begin
  for (let k = 0; k < train.length; k++) {
    const wagon = train[k], before = possible;
    possible = new Set();
    for (const i of before) {
      if (first[i] === wagon) possible.add(i + 1);   //@ first
      if (second[k - i] === wagon) possible.add(i);  //@ second
    }
    if (possible.size === 0) return false;           //@ none
  }
  return possible.has(n);                            //@ end
}
` } }],
}
