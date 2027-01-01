// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'very hard',
  sections: ['strings'],
  call: {
    name: 'countPalindromes',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'int',
  },
  examples: [
    { in: { text: 'tuttutout' }, out: 7, why: 'The cards are t, u, tut, tt, uttu, tuttut and o. The last two letters bring nothing new, because u and t have their cards already.' },
    { in: { text: 'mmmm' }, out: 4, why: 'These are m, mm, mmm and mmmm. The first three stand at several places, but each of them needs only one card.' },
    { in: { text: 'church' }, out: 4, why: 'No piece with two or more letters reads the same from both sides. So there are cards for c, h, u and r only.' },
  ],
  cases: [
    { name: 'One letter', in: { text: 'k' } },
    { name: 'Two different letters', in: { text: 'no' } },
    { name: 'Two equal letters', in: { text: 'ee' } },
    { name: 'Equal letters outside, others inside', in: { text: 'bacaab' } },
    { name: 'The whole text is a palindrome', in: { text: 'abccba' } },
    { name: 'The same palindrome far apart', in: { text: 'eveandeve' } },
    { name: 'Shorter ones at the end are not enough', in: { text: 'aabaabaaab' } },
    { name: 'Nothing new for a long time', in: { text: 'abcabcabcabcabc' } },
    { name: 'All letters different', in: { text: 'abcdefghijklmnopqrstuvwxyz' } },
    { name: 'A step back over several cards', in: { text: 'xaaaaaay' } },
  ],
  large: [300, 50000],
  random(r, n = r.int(1, 10)) {
    const letters = r.pick(n > 10 ? ['ab', 'abc', 'abcdefghijklmnopqrstuvwxyz'] : ['ab', 'abc', 'abc', 'abcd'])
    let text = ''
    while (text.length < n) {
      const piece = r.word(r.int(1, n > 10 ? 40 : 4), letters)
      text += r.chance(0.4) ? piece : r.chance(0.5) ? piece + [...piece].reverse().join('') : n > 10 && r.chance(0.05) ? [...text.slice(-3000)].reverse().join('') : [...text.slice(-4)].reverse().join('')
    }
    return { text: text.slice(0, n) }
  },
  worst: (n) => ({ text: 'a'.repeat(n) }),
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
