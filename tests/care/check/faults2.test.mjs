// The same for what only the long look knows: a version of Node and a picture of Docker that are in use by one
// thing only, while one helper after the other ends badly at each of its calls. Only on Linux.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { box, MB, KB } = await import(`${at}/care/box.mjs`);
const only = process.platform === 'linux' ? { timeout: 1_200_000 } : { skip: 'only on Linux' };
const DAY = 86_400_000, ago = (d) => new Date(Date.now() - d * DAY), NVM = '/.nvm/versions/node/';
const old = (b, p, days, what = 10 * KB) => { b.put(p, what); fs.utimesSync(b.at(p), ago(days), ago(days)); };
const disk = (b) => b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n');
const real = (name) => ['/usr/bin', '/bin'].map((d) => `${d}/${name}`).find((p) => fs.existsSync(p));
const PROGRAMS = ['find', 'grep', 'awk', 'sort', 'cat', 'sed', 'xargs', 'readlink', 'realpath', 'stat', 'timeout', 'head', 'tr'];
const NO = 'echo "x: Permission denied" >&2;', ENDS = { killed: [PROGRAMS, 'exit 137'], 'cut off': [['timeout'], 'exit 124'], 'not allowed': [['find', 'readlink', 'stat', 'realpath', 'xargs'], `${NO} exit 1`], 'may not read': [['grep'], `${NO} exit 2`], 'ends with 1': [['sort', 'awk', 'sed'], 'exit 1'] };

const nodes = () => { const b = box(); disk(b); b.pm2(); for (const v of ['v22.22.2', 'v18.19.0']) { old(b, `${b.home}${NVM}${v}/bin/node`, 90, MB); old(b, `${b.home}${NVM}${v}/lib/node_modules/npm/index.js`, 90); } b.put(`${b.home}/.nvm/alias/default`, '22\n'); return b; };
const ID = (c) => `sha256:${c.repeat(64)}`;
const docker = () => {
  const b = box(); b.pm2(); disk(b); b.folder('/var/lib/docker/containers'); b.process(40, ['/usr/bin/dockerd', '-H', 'fd://']);
  b.put('/images', `${ID('a')} postgres ${ID('1')}\n${ID('b')} redis ${ID('2')}\n`);
  b.tool('docker', `case "$1 \${2-}" in "ps -aq") echo c1 ;; "inspect --type") echo "${ID('b')}" ;; "image ls") if [[ $3 == -q ]]; then cut -d' ' -f1 "${b.R}/images"; else cat "${b.R}/images"; fi ;; "image inspect") cut -d' ' -f1 "${b.R}/images" | while read -r i; do echo "$i ${Math.floor(ago(100) / 1000)}"; done ;; "system df") echo 'Images|500MB (50%)' ;; "info --format") echo overlay2 ;; esac`);
  return b;
};
const pm2 = (list) => JSON.stringify(list.map((p) => ({ status: 'stopped', pm_cwd: '/home/ubuntu/bot', pm_exec_path: '/home/ubuntu/bot/index.js', ...p })));
const USED = {
  'old-node, by a link from elsewhere': [nodes, (b) => b.link('/usr/local/bin/node18', `${b.home}${NVM}v18.19.0/bin/node`)],
  'old-node, by a project': [nodes, (b) => b.put(`${b.home}/project/.nvmrc`, '18\n')],
  'old-node, by the list of PM2': [nodes, (b) => b.put(`${b.home}/.pm2/dump.pm2`, pm2([{ name: 'bot', exec_interpreter: `${b.home}${NVM}v18.19.0/bin/node` }]))],
  'old-node, by a line of cron': [nodes, (b) => b.put('/etc/cron.d/x', '5 3 1 * * ubuntu . ~/.nvm/nvm.sh && nvm use 18 && node /home/ubuntu/job.js\n')],
  'docker-unused, by a line of cron': [docker, (b) => b.put('/etc/cron.d/x', '5 3 1 * * root docker run --rm postgres:16 pg_dump\n')],
  'docker-unused, by the code of the site': [docker, (b) => b.put(`${b.app}/services/db.js`, "spawn('docker', ['run', '--rm', 'postgres'])\n")],
};
for (const [what, [make, plant]] of Object.entries(USED)) test(`a helper ends badly: ${what}`, only, () => {
  const id = what.split(',')[0], b = make(); plant(b);
  const ask = () => { try { return JSON.parse(b.care(['advice']).out).items.find((i) => i.id === id); } catch { return null; } };
  const bad = (i) => i && (i.advice?.verdict === 'remove' || i.advice?.verdict === 'fine');
  const whole = ask(); console.log(`${what} -> ${whole.advice?.verdict ?? 'nothing'}, can ${whole.can}: ${whole.advice?.why ?? whole.why}`); assert.ok(!bad(whole), 'seen when all is well');
  // Which calls belong to this thing? All between the first and the last one that speaks of it.
  for (const p of PROGRAMS) if (real(p)) b.tool(p, `exec ${real(p)} "$@"`);
  fs.rmSync(b.at('/calls'), { force: true }); ask();
  const calls = fs.readFileSync(b.at('/calls'), 'utf8').split('\n'), about = id === 'old-node' ? /\.nvm/ : /docker|postgres/;
  const first = calls.findIndex((l) => about.test(l)), last = calls.findLastIndex((l) => about.test(l));
  for (const p of PROGRAMS) fs.rmSync(b.at(`/bin/${p}`), { force: true });
  const wrong = []; let looks = 0, none = 0;
  for (const [how, [names, end]] of Object.entries(ENDS)) for (const name of names) {
    const before = calls.slice(0, first).filter((l) => l.startsWith(`${name} `)).length, mine = calls.slice(first, last + 1).filter((l) => l.startsWith(`${name} `)).length;
    if (!mine) continue;
    b.tool(name, `i=1; until mkdir "${b.R}/calls-$i" 2>/dev/null; do i=$((i + 1)); done\nread -r n <"${b.R}/nth"; if (( i == n )); then ${end}; fi\nexec ${real(name)} "$@"`);
    for (let n = before + 1; n <= before + mine; n += 1) {
      for (const f of fs.readdirSync(b.root)) if (f.startsWith('calls-')) fs.rmdirSync(`${b.root}/${f}`);
      b.put('/nth', `${n}\n`); looks += 1; const i = ask(); if (!i) none += 1; if (bad(i)) wrong.push(`${name} ${how}, call ${n}: ${i.advice.why}`);
    }
    fs.rmSync(b.at(`/bin/${name}`));
  }
  console.log(`${what}: ${looks} looks, ${none} without an answer, ${wrong.length} wrong${wrong.map((w) => `\n   ${w}`).join('')}`);
  assert.equal(wrong.length, 0);
});
