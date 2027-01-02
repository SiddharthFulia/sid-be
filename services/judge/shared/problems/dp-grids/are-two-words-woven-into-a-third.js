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
  hidden: [
    { name: 'No wagon at all', in: { first: '', second: '', train: '' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'Only one track is used', in: { first: '', second: 'tea', train: 'tea' }, breaks: 'Code that takes it for granted that there is something at all. Here there is nothing.' },
    { name: 'A wagon too many', in: { first: 'on', second: 'up', train: 'onups' }, breaks: 'Code that does not notice wagons that are left over at the end.', catches: ['Does not notice wagons that are left over at the end'] },
    { name: 'A wagon is missing', in: { first: 'on', second: 'up', train: 'onu' }, breaks: 'Code that leaves out a special case, one that is easy to forget when only the samples are tried.' },
    { name: 'A strange wagon at the end', in: { first: 'aa', second: 'aa', train: 'aaab' }, breaks: 'Code that looks for each word on its own, and lets both use the same wagon.', catches: ['Looks for each word on its own, and lets both use the same wagon'] },
    { name: 'Only the longer way round works', in: { first: 'aab', second: 'aac', train: 'aaacab' }, breaks: 'Code that always takes the first track when both have the letter.', catches: ['Always takes the first track when both have the letter'] },
    { name: 'One after the other', in: { first: 'pin', second: 'pit', train: 'pitpin' }, breaks: 'Code that always takes the first track when both have the letter.', catches: ['Always takes the first track when both have the letter'] },
    { name: 'The right end after a wrong middle', in: { first: 'on', second: 'no', train: 'oonn' }, breaks: 'Code that only compares which letters there are.', catches: ['Only compares which letters there are'] },
    { name: 'Both words would use the same wagon', in: { first: 'xy', second: 'xz', train: 'xzyx' }, breaks: 'Code that only compares which letters there are.', catches: ['Only compares which letters there are', 'Looks for each word on its own, and lets both use the same wagon'] },
    { name: 'All alike', in: { first: 'eee', second: 'eeee', train: 'eeeeeee' }, breaks: 'Bounds that are off by one: a walk that stops a step too early or goes one too far.' },
    { name: 'Random, size 500', size: 500, make: 'random', breaks: 'Code that always takes the first track when both have the letter.', catches: ['try-both-tracks: python', 'Always takes the first track when both have the letter'] },
    { name: 'Hardest, size 500', size: 500, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Try both tracks for each wagon” runs out of time here.', catches: ['try-both-tracks', 'Looks for each word on its own, and lets both use the same wagon'] },
  ],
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
