// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'medium',
  sections: ['strings'],
  call: {
    name: 'shortPath',
    takes: { path: { type: 'string', label: 'Path', least: 1, upTo: 10000, most: 24, letters: 'A-Za-z0-9._/', lettersSay: 'only letters, digits, dots, slashes and the underscore' } },
    gives: 'string',
    valid: ({ path }) => (path[0] === '/' ? undefined : 'Path: it has to begin with a slash.'),
  },
  examples: [
    { in: { path: '/art/box/..//map/./ink' }, out: '/art/map/ink', why: 'The two dots lead from box back to art. The extra slash and the single dot change nothing.' },
    { in: { path: '/../sun/' }, out: '/sun', why: 'There is nothing above the top folder, so the two dots have no effect. The slash at the end goes.' },
    { in: { path: '/x/.../y' }, out: '/x/.../y', why: 'Three dots are an ordinary name.' },
    { in: { path: '/a/b/../..' }, out: '/', why: 'Two folders down and two up again lead back to the top folder.' },
  ],
  cases: [
    { name: 'The top folder', in: { path: '/' } },
    { name: 'Only slashes', in: { path: '////' } },
    { name: 'Already short', in: { path: '/a/b/c' } },
    { name: 'Up more often than down', in: { path: '/a/../../../b' } },
    { name: 'Down again after going up', in: { path: '/a/b/../c/../../d' } },
    { name: 'Names with dots in them', in: { path: '/.a/b../c.d/..e' } },
    { name: 'A single dot at the end', in: { path: '/a/b/.' } },
    { name: 'Two dots right at the beginning', in: { path: '/..' } },
    { name: 'The same name again', in: { path: '/a/a/../a/a/..' } },
  ],
  large: [1000, 10000],
  random(r, n = r.int(1, 24)) {
    let path = ''
    for (;;) {
      const name = `/${r.pick(['a', 'b', 'cd', 'x1', '..', '..', '.', '', '...', '.c'])}`
      if (path.length + name.length > n) return { path: path + '/'.repeat(n - path.length) }
      path += name
    }
  },
  worst: (n) => ({ path: ('/.'.repeat(n >> 2) + '/a/..'.repeat(n)).slice(0, n) }),
  approaches: [{ code: { js: `
function shortPath(path) {
  const folders = [];                            //@ begin
  for (const name of path.split("/")) {
    if (name === "" || name === ".") continue;   //@ nothing
    if (name === "..") {
      folders.pop();                             //@ up leave
    } else {
      folders.push(name);                        //@ down
    }
  }
  return "/" + folders.join("/");                //@ end
}
` } }],
}
