// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
function inOrder(r, n) {
  let open = 0
  const row = []
  while (row.length < n) {
    if (open && (open >= n - row.length || r.chance(0.5))) { row.push(')'); open-- } else { row.push('('); open++ }
  }
  return row
}
export default {
  level: 'medium',
  call: {
    name: 'canBeInOrder',
    takes: { row: { type: 'string', label: 'Row with blots', least: 0, upTo: 20000, most: 8, letters: '()*', lettersSay: 'only the signs ( ) and *' } },
    gives: 'bool',
  },
  examples: [
    { in: { row: '(*)(*))' }, out: true, why: 'Read the first blot as nothing and the second one as\u00a0(. Then it says ()(()), and that is in order.' },
    { in: { row: '(*)(' }, out: false, why: 'The blot could close a bracket, but it stands before the last\u00a0(. Nothing can close that one.' },
    { in: { row: '((*' }, out: false, why: 'Two brackets are open and there is only one blot to close them.' },
    { in: { row: '*)*' }, out: true, why: 'The first blot has to be a\u00a0(. The second one can be nothing.' },
  ],
  cases: [
    { name: 'Empty row', in: { row: '' } },
    { name: 'Only a blot', in: { row: '*' } },
    { name: 'The blot comes too early to close', in: { row: '*(' } },
    { name: 'The blot comes too late to open', in: { row: ')*' } },
    { name: 'Blots only', in: { row: '*****' } },
    { name: 'All blots have to open', in: { row: '**))' } },
    { name: 'All blots have to close', in: { row: '((**' } },
    { name: 'Enough blots, but in the wrong place', in: { row: '**((' } },
    { name: 'One\u00a0) too many', in: { row: '(*)))' } },
    { name: 'No blot, everything in order', in: { row: '(()())' } },
  ],
  large: [1000, 20000],
  random(r, n = r.int(0, 8)) {
    if (n <= 8 && r.chance(0.4)) return { row: r.list(n, () => r.pick('()*')).join('') }
    const row = inOrder(r, n - (n % 2)).map((c) => (r.chance(0.3) ? '*' : c))
    if (n % 2) row.push(r.pick('(*)'))
    if (row.length > 1 && r.chance(0.5)) row[r.int(0, row.length - 1)] = r.pick('()')
    return { row: row.join('') }
  },
  worst: (n) => ({ row: '*'.repeat(n) }),
  approaches: [{ code: { js: `
function canBeInOrder(row) {
  let low = 0, high = 0;                           //@ begin
  for (const sign of row) {
    if (sign === "(") { low++; high++; }           //@ open
    else if (sign === ")") { low--; high--; }      //@ close
    else { low--; high++; }                        //@ blot
    if (high < 0) return false;                    //@ none
    if (low < 0) low = 0;                          //@ cut
  }
  return low === 0;                                //@ end
}
` } }],
}
