// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const series = (m) => Math.log(m) + 0.5772156649015329 + 1 / (2 * m) - 1 / (12 * m ** 2) + 1 / (120 * m ** 4) - 1 / (252 * m ** 6)
export default {
  level: 'medium',
  sections: ['number-theory'],
  call: {
    name: 'averagePackets',
    takes: {
      kinds: { type: 'int', label: 'Different pictures', min: 1, max: 1000000, most: 6 },
      have: { type: 'int', label: 'Already in the album', min: 0, max: 1000000, most: 6 },
    },
    gives: 'double',
    valid: ({ kinds, have }) => (have <= kinds ? undefined : `There are only ${kinds} different pictures, so ${have} cannot be in the album.`),
  },
  examples: [
    { in: { kinds: 4, have: 1 }, out: 22 / 3, why: 'On average 1.3333 packets bring the first new picture, 2 more the next one, and 4 more the last one.' },
    { in: { kinds: 3, have: 0 }, out: 5.5, why: 'The first packet always helps. Then it takes 1.5 packets on average, and 3 for the last picture.' },
    { in: { kinds: 5, have: 5 }, out: 0, why: 'Nothing is missing, so no packet is needed.' },
  ],
  hidden: [
    { name: 'Only one picture exists', in: { kinds: 1, have: 0 }, breaks: 'The smallest collection. The first packet completes it.', catches: ['Uses the formula for large numbers'] },
    { name: 'The last picture of a thousand', in: { kinds: 1000, have: 999 }, breaks: 'Expecting one packet for one picture. Only one of 1,000 packets helps.', catches: ['Takes the sum from the wrong end', 'Buys one packet per missing picture', 'Adds up the chances'] },
    { name: 'Fifty from the beginning', in: { kinds: 50, have: 0 }, breaks: 'Waiting 50 packets for each picture. The first ones come nearly by themselves: it takes 225 packets and not 2,500.', catches: ['Waits for each picture on its own', 'Rounds each part up'] },
    { name: 'Nine tenths are there', in: { kinds: 200, have: 180 }, breaks: 'Expecting that only little is left to do. The last 20 pictures take 720 packets, all 180 before them take 456.', catches: ['Takes the sum from the wrong end', 'Forgets what is in the album'] },
    { name: 'A complete album', in: { kinds: 1000000, have: 1000000 }, breaks: 'A sum without parts, or the logarithm of 0. The answer is 0.', catches: ['Forgets what is in the album'] },
    { name: 'Most pictures, empty album', size: 1000000, make: (r, n) => ({ kinds: n, have: 0 }), want: ({ kinds }) => kinds * series(kinds), breaks: 'Following the chances from packet to packet. 14.4 million packets are needed on average, and each one changes a million chances.', catches: ['packet-by-packet', 'Waits for each picture on its own', 'Buys one packet per missing picture'] },
    { name: 'Most pictures, half of them there', size: 1000000, make: (r, n) => ({ kinds: n, have: n >> 1 }), want: ({ kinds, have }) => kinds * series(kinds - have), breaks: 'Taking half of the average. The second half takes 13.7 of the 14.4 million packets.', catches: ['packet-by-packet', 'Takes the sum from the wrong end', 'Forgets what is in the album'] },
  ],
  random: (r, n) => { const kinds = n || r.int(1, 6); return { kinds, have: r.int(0, kinds) } },
  worst: (n) => ({ kinds: n, have: 0 }),
  approaches: [{ code: { js: `
function averagePackets(kinds, have) {
  let total = 0;                               //@ start
  for (let missing = kinds - have; missing > 0; missing--) {
    total += kinds / missing;                  //@ part
  }
  return total;                                //@ end
}
` } }],
}
