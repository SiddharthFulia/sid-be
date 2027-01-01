// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['strings'],
  call: {
    name: 'turnLetters',
    takes: { banner: { type: 'string', label: 'Banner', letters: 'a-zA-Z0-9 .,:*_-', lettersSay: 'only letters from a to z and A to Z, digits, spaces and the signs . , : * _ -', least: 1, upTo: 200000, most: 10 } },
    gives: 'string',
  },
  examples: [
    { in: { banner: 'eti*k-aylF' }, out: 'Fly*a-kite', why: 'The letters are e, t, i, k, a, y, l and F. They go back in from the last to the first, and the star and the dash stay.' },
    { in: { banner: 'oN.3' }, out: 'No.3', why: 'The two letters change places. N stays a capital letter, and the 3 is painted, so it does not move.' },
    { in: { banner: '*7*' }, out: '*7*', why: 'There is no letter, so nothing moves.' },
  ],
  hidden: [
    { name: 'One letter alone', in: { banner: 'q' }, breaks: 'Code that builds its answer only from swapped pairs. Here there is no pair, and the single letter has to come back.' },
    { name: 'Signs only', in: { banner: '5*-' }, breaks: 'Looking for the next letter without a look at the other pointer. There is none, so the pointers pass each other and swap two signs.', catches: ['Swaps again after the pointers have met'] },
    { name: 'Two signs in the middle', in: { banner: 'a.:b' }, breaks: 'Moving over the signs until the next letter comes. Both pointers jump past each other, and a and b are swapped back.', catches: ['Swaps again after the pointers have met', 'Turns the signs round too'] },
    { name: 'Signs at the front', in: { banner: '**go' }, breaks: 'Moving both pointers on when one of them stands at a sign. Then g and o never meet.', catches: ['Moves both pointers on in every round', 'Turns the signs round too'] },
    { name: 'Two words', in: { banner: 'sun up' }, breaks: 'Turning each word round by itself. The letters of the whole banner are one row, and the space does not cut it.', catches: ['Turns each word by itself'] },
    { name: 'A digit between letters', in: { banner: 'm4no' }, breaks: 'A ready-made test for letters or digits. The 4 is painted and has to stay in the second place.', catches: ['Takes digits for letters'] },
    { name: 'The sign between Z and a', in: { banner: 'x_yz' }, breaks: 'A test from A to z in one go. The sign _ lies between the capital and the small letters and would be moved.', catches: ['Tests from A to z in one go'] },
    { name: 'Capital letters', in: { banner: 'dRAw' }, breaks: 'Asking only for a to z. Then R and A count as painted signs and stay, and the answer is wRAd.', catches: ['Knows small letters only'] },
    { name: 'Nothing painted at all', in: { banner: 'reward' }, breaks: 'A loop that stops one pair too early. All three pairs have to be swapped, also the two letters in the middle.' },
    { name: 'Every kind of sign', in: { banner: 'Ab. c,7:*_-d' }, breaks: 'A list of signs in which one is missing. It is safer to ask whether something is a letter than whether it is a sign.', catches: ['Takes digits for letters', 'Tests from A to z in one go', 'Turns the signs round too'] },
    { name: 'Largest size, letters at the two ends', size: 200000, make: (r, n) => ({ banner: `a${'*'.repeat(n - 2)}b` }), want: ({ banner }) => `b${banner.slice(1, -1)}a`, breaks: 'Passing each other on the long way through the signs. Then the only two letters are swapped twice and hang as before.', catches: ['Swaps again after the pointers have met', 'Turns each word by itself'] },
    { name: 'Largest size, a sign after each letter', size: 200000, make: (r, n) => ({ banner: r.word(n, 'abcdefghijklmnopqrstuvwxyzABCXYZ').replace(/(.)./g, '$1-') }), breaks: 'Cutting 100,000 letters out of the text one by one. Each time the rest is copied, 10 billion signs and more.', catches: ['Turns the signs round too'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Searching the next letter from the edge of the text again after every swap. The pointers have to stay where they are.', catches: ['Moves both pointers on in every round'] },
  ],
  random: (r, n = r.int(1, 10)) => ({ banner: r.word(n, 'abcdeABCDE*-_.37') }),
  worst: (n) => ({ banner: 'abcdefg*'.repeat(Math.ceil(n / 8)).slice(0, n) }),
  approaches: [{ code: { js: `
function turnLetters(banner) {
  const isLetter = (c) => /[a-zA-Z]/.test(c);
  const signs = [...banner];                              //@ begin
  let left = 0, right = signs.length - 1;                 //@ begin
  while (left < right) {
    if (!isLetter(signs[left])) {
      left++;                                             //@ left
    } else if (!isLetter(signs[right])) {
      right--;                                            //@ right
    } else {
      [signs[left], signs[right]] = [signs[right], signs[left]];  //@ swap
      left++;                                             //@ swap
      right--;                                            //@ swap
    }
  }
  return signs.join('');                                  //@ end
}
` } }],
}
