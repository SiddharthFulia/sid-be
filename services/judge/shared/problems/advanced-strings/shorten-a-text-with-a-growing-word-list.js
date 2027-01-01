// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'writeSlips',
    takes: { text: { type: 'string', label: 'Text', least: 1, upTo: 50000, most: 10, letters: 'a-z', lettersSay: 'only small letters from a to z' } },
    gives: 'string[]',
  },
  examples: [
    { in: { text: 'hahahahaha' }, out: ['0h', '0a', '1a', '3h', '2h', '2'], why: 'The text is cut into h, a, ha, hah, ah and a. The first five go on the list. The last piece, a, is word 2 already, and no letter follows it.' },
    { in: { text: 'zzzzzz' }, out: ['0z', '1z', '2z'], why: 'The pieces are z, zz and zzz, each one letter longer than the one before.' },
    { in: { text: 'cloudy' }, out: ['0c', '0l', '0o', '0u', '0d', '0y'], why: 'No letter comes twice, so no word of the list ever fits. Nothing is saved.' },
  ],
  hidden: [
    { name: 'One letter', in: { text: 'q' }, breaks: 'Code that takes it for granted that there is more than one. Here there is just one.' },
    { name: 'Two equal letters', in: { text: 'oo' }, breaks: 'Code that loses the last piece when no letter follows it.', catches: ['Loses the last piece when no letter follows it', 'Numbers the words from 0, so 0 means two things'] },
    { name: 'The last piece is a long word', in: { text: 'aabaab' }, breaks: 'Code that puts only the new letter on the list, not the word with it.', catches: ['Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'] },
    { name: 'Nothing is left at the end', in: { text: 'abababa' }, breaks: 'Code that takes the first word of the list that fits, not the longest.', catches: ['Takes the first word of the list that fits, not the longest', 'Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'] },
    { name: 'A word of the list inside of the text', in: { text: 'abcbcabcab' }, breaks: 'Code that numbers the words from 0, so 0 means two things.', catches: ['Loses the last piece when no letter follows it', 'Numbers the words from 0, so 0 means two things'] },
    { name: 'Numbers with two digits', in: { text: 'abcdefghijklmjjakakb' }, breaks: 'Code that takes the first word of the list that fits, not the longest.', catches: ['Takes the first word of the list that fits, not the longest', 'Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'] },
    { name: 'A refrain', in: { text: 'tralalatralalatralala' }, breaks: 'Code that puts only the new letter on the list, not the word with it.', catches: ['Takes the first word of the list that fits, not the longest', 'Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'] },
    { name: 'All letters equal', in: { text: 'mmmmmmmmmmmmmmmmmmmmmmmm' }, breaks: 'Code that loses the last piece when no letter follows it.', catches: ['Takes the first word of the list that fits, not the longest', 'Loses the last piece when no letter follows it', 'Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'] },
    { name: 'Random, size 50,000', size: 50000, make: 'random', breaks: 'Code that numbers the words from 0, so 0 means two things.', catches: ['Takes the first word of the list that fits, not the longest', 'Loses the last piece when no letter follows it', 'Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'] },
    { name: 'Hardest, size 50,000', size: 50000, make: 'worst', breaks: 'Work that grows too fast, on the input that makes the most of it. “Go through the whole list for each slip” runs out of time here in Python.', catches: ['go-through-the-list: python', 'Takes the first word of the list that fits, not the longest', 'Loses the last piece when no letter follows it', 'Numbers the words from 0, so 0 means two things', 'Puts only the new letter on the list, not the word with it'], near: ['go-through-the-list: js, java, cpp'] },
  ],
  random(r, n = r.int(1, 10)) {
    if (n < 11) return { text: r.word(n, r.pick(['ab', 'aab', 'abc'])) }
    const phrase = r.word(r.int(5, 60), 'aeilnrst')
    return { text: r.chance(0.5) ? r.word(n, r.pick(['ab', 'abcdefghijklmnopqrstuvwxyz'])) : phrase.repeat(Math.ceil(n / phrase.length)).slice(0, n) }
  },
  worst(n) {
    let x = 7, text = ''
    for (let i = 0; i < n; i++) { x = (x * 48271) % 2147483647; text += String.fromCharCode(97 + (x >> 8) % 26) }
    return { text }
  },
  approaches: [{ code: { js: `
function writeSlips(text) {
  const number = new Map(), slips = [];                   //@ begin
  let here = 0;
  for (const letter of text) {
    const slip = here + letter;
    if (number.has(slip)) {
      here = number.get(slip);                            //@ known
    } else {
      slips.push(slip);                                   //@ send
      number.set(slip, slips.length);                     //@ list
      here = 0;
    }
  }
  if (here) {
    slips.push(String(here));                             //@ rest
  }
  return slips;                                           //@ end
}
` } }],
}
