// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  call: {
    name: 'hangCoats',
    takes: {
      tickets: { type: 'int[]', label: 'Ticket numbers', min: 0, max: 1000000000, least: 1, upTo: 30000, most: 9 },
      hooks: { type: 'int', label: 'Number of hooks', min: 1, max: 30000, most: 10 },
    },
    gives: 'int[]',
    valid({ tickets, hooks }) {
      if (tickets.length > hooks) return 'There are more guests than hooks, so somebody would never find a free one.'
      if (new Set(tickets).size < tickets.length) return 'No ticket number may come twice.'
    },
  },
  examples: [
    { in: { tickets: [24, 57, 14, 35, 94, 68, 17], hooks: 10 }, out: [4, 7, 5, 6, 8, 9, 0], why: 'With ten hooks the last digit is the remainder. 14 finds hook 4 taken and gets 5. 35 therefore gets 6, and 94 has to go on from 4 to 8. 17 begins at 7 and goes past the end to hook 0.' },
    { in: { tickets: [12, 6, 3], hooks: 5 }, out: [2, 1, 3], why: 'The remainders 2, 1 and 3 are all different. Every coat gets its own hook.' },
    { in: { tickets: [7, 15, 11, 3], hooks: 4 }, out: [3, 0, 1, 2], why: 'All four leave the remainder 3. So they fill the ring from hook 3 on, and each guest walks one hook further.' },
  ],
  cases: [
    { name: 'One hook, one guest', in: { tickets: [9], hooks: 1 } },
    { name: 'Ticket 0', in: { tickets: [0, 6, 12], hooks: 6 } },
    { name: 'The first one hangs on the last hook', in: { tickets: [4, 9, 0], hooks: 5 } },
    { name: 'The ring gets full', in: { tickets: [5, 2, 8, 11, 0, 3], hooks: 6 } },
    { name: 'Two groups grow together', in: { tickets: [21, 23, 31, 22, 41], hooks: 10 } },
    { name: 'All belong to the same hook', in: { tickets: [2, 9, 16, 23, 30], hooks: 7 } },
    { name: 'The next hook is taken as well', in: { tickets: [18, 17, 27], hooks: 10 } },
    { name: 'A free hook in front does not help', in: { tickets: [6, 13, 14], hooks: 7 } },
    { name: 'The largest number', in: { tickets: [1000000000, 999999999, 0], hooks: 3 } },
  ],
  large: [1000, 30000],
  random(r, n) {
    if (!n) { const hooks = r.int(1, 9), tickets = r.shuffle(Array.from({ length: 40 }, (_, i) => i)).slice(0, r.int(1, hooks)); return { tickets, hooks } }
    const seen = new Set()
    while (seen.size < Math.floor(n * 0.97)) seen.add(r.int(0, 1000000000))
    return { tickets: [...seen], hooks: n }
  },
  worst: (n) => ({ tickets: Array.from({ length: n }, (_, i) => i * n), hooks: n }),
  approaches: [{ code: { js: `
function hangCoats(tickets, hooks) {
  const next = Array.from({ length: hooks }, (_, h) => h);   //@ begin
  const landed = [];
  for (const ticket of tickets) {
    let h = ticket % hooks;              //@ home
    while (next[h] !== h) {
      next[h] = next[next[h]];           //@ jump
      h = next[h];                       //@ go
    }
    landed.push(h);                      //@ put
    next[h] = (h + 1) % hooks;           //@ put
  }
  return landed;                         //@ end
}
` } }],
}
