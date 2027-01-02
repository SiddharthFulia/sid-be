// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['strings'],
  call: {
    name: 'countPalindromes',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 100000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'tuttutout' }, out: 7, why: 'The cards are t, u, tut, tt, uttu, tuttut and o. The last two letters bring nothing new, because u and t have their cards already.' },
    { in: { text: 'mmmm' }, out: 4, why: 'These are m, mm, mmm and mmmm. The first three stand at several places, but each of them needs only one card.' },
    { in: { text: 'church' }, out: 4, why: 'No piece with two or more letters reads the same from both sides. So there are cards for c, h, u and r only.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'k' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two different letters', in: { text: 'no' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'Two equal letters', in: { text: 'ee' }, breaks: 'Code that looks only for palindromes with a letter in the middle.', catches: ['Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle'] },
    { name: 'Equal letters outside, others inside', in: { text: 'bacaab' }, breaks: 'Code that never tries a beginning further left.', catches: ['Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle', 'Never tries a beginning further left', 'Takes only the longest one around each middle'] },
    { name: 'The whole text is a palindrome', in: { text: 'abccba' }, breaks: 'Code that takes only the longest one around each middle.', catches: ['Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle', 'Never tries a beginning further left', 'Takes only the longest one around each middle'] },
    { name: 'The same palindrome far apart', in: { text: 'eveandeve' }, breaks: 'Code that counts a palindrome again at each place where it stands.', catches: ['Counts a palindrome again at each place where it stands', 'Never tries a beginning further left', 'Takes only the longest one around each middle'] },
    { name: 'Shorter ones at the end are not enough', in: { text: 'aabaabaaab' }, breaks: 'Code that never tries a beginning further left, or that takes only the longest one around each middle.', catches: ['Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle', 'Never tries a beginning further left', 'Takes only the longest one around each middle'] },
    { name: 'Nothing new for a long time', in: { text: 'abcabcabcabcabc' }, breaks: 'Code that counts a palindrome again at each place where it stands.', catches: ['Counts a palindrome again at each place where it stands'] },
    { name: 'All letters different', in: { text: 'abcdefghijklmnopqrstuvwxyz' }, breaks: 'A start value that is not quite right, such as 1 where nothing has been counted yet.' },
    { name: 'A step back over several cards', in: { text: 'xaaaaaay' }, breaks: 'Code that looks only for palindromes with a letter in the middle, or that counts a palindrome again at each place where it stands.', catches: ['Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle'] },
    { name: 'Random, size 100,000', size: 100000, make: 'random', breaks: 'Ways that are right but too slow. “Read every piece from both sides” runs out of time here.', catches: ['read-every-piece', 'Counts a palindrome again at each place where it stands', 'Looks only for palindromes with a letter in the middle', 'Never tries a beginning further left', 'Takes only the longest one around each middle'], near: ['only-the-longest-at-the-end: js'] },
    { name: 'Hardest, size 100,000', size: 100000, make: 'worst', breaks: '“Read every piece from both sides” and “Only the longest one at the end can be new” do not get through here.', catches: ['read-every-piece', 'only-the-longest-at-the-end'] },
  ],
  random(r, n = r.int(1, 10)) {
    const letters = r.pick(n > 10 ? ['ab', 'abc', 'abcdefghijklmnopqrstuvwxyz'] : ['ab', 'abc', 'abc', 'abcd'])
    let text = ''
    while (text.length < n) {
      const piece = r.word(r.int(1, n > 10 ? 40 : 4), letters)
      text += r.chance(0.4) ? piece : r.chance(0.5) ? piece + [...piece].reverse().join('') : n > 10 && r.chance(0.05) ? [...text.slice(-3000)].reverse().join('') : [...text.slice(-4)].reverse().join('')
    }
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: n < 4 ? 'a'.repeat(n) : `${'a'.repeat((n >> 1) - 1)}b${'a'.repeat(n - (n >> 1))}` }),
  approaches: [{ code: { js: `
function countPalindromes(text) {
  const length = [-1, 0], shorter = [0, 0];            //@ begin
  const leads = [new Map(), new Map()];

  function fitting(card, i) {
    while (text[i - length[card] - 1] !== text[i]) {   //@ search
      card = shorter[card];
    }
    return card;
  }

  let at = 1;
  for (let i = 0; i < text.length; i++) {
    const letter = text[i];
    at = fitting(at, i);
    if (!leads[at].has(letter)) {
      const card = length.length;
      length.push(length[at] + 2);                     //@ card
      leads.push(new Map());
      if (length[card] === 1) {
        shorter.push(1);
      } else {
        shorter.push(leads[fitting(shorter[at], i)].get(letter));   //@ link
      }
      leads[at].set(letter, card);
    }
    at = leads[at].get(letter);                        //@ go
  }
  return length.length - 2;                            //@ end
}
` } }],
}
