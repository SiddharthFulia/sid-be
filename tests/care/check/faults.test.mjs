// Something uses Ollama, and while that is looked for ONE of the small programs is killed, as when memory runs
// out. Each of them, each of its calls, one after the other. The answer may be a refusal or none at all, but never
// that it can go. Only on Linux: one look takes half a second there and a minute on the owner's computer.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const only = process.platform === 'linux' ? {} : { skip: 'only on Linux' };
const PROGRAMS = ['find', 'grep', 'awk', 'sort', 'cat', 'sed', 'xargs', 'readlink', 'realpath', 'stat', 'timeout', 'head', 'tr'];
const real = (name) => ['/usr/bin', '/bin'].map((d) => `${d}/${name}`).find((p) => fs.existsSync(p));
const USED = {
  'a line of cron': (b) => b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu ollama run llama3 x\n'),
  'nginx': (b) => b.put('/etc/nginx/conf.d/ai.conf', 'server { location /ai/ { proxy_pass http://localhost:11434/; } }\n'),
  'a script of cron': (b) => { b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu /home/ubuntu/jobs/a.sh\n'); b.put(`${b.home}/jobs/a.sh`, '#!/bin/sh\ncurl -s localhost:11434/api/generate\n'); },
  'a program that has a model open': (b) => b.process(70, ['python3', '/opt/x.py'], { open: ['/usr/share/ollama/.ollama/models/blobs/sha256-1'] }),
  'the variables of a program': (b) => b.process(70, ['python3', '/opt/x.py'], { environ: { LLM: 'http://localhost:11434' } }),
  'the code of the site': (b) => b.put(`${b.app}/services/llm.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"),
  'the code of a program of PM2': (b) => { b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', pm_exec_path: '/home/ubuntu/bot/index.js', pm_cwd: '/home/ubuntu/bot' }])); b.put(`${b.home}/bot/index.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"); },
};
// How it ends badly. The first line of each log says what a helper does: killed, or not allowed to look.
const ENDS = [[PROGRAMS, 'exit 137', 'killed'], [['grep'], 'echo "grep: x: Permission denied" >&2; exit 2', 'not allowed'], [['find', 'readlink', 'stat', 'realpath'], 'echo "$0: x: Permission denied" >&2; exit 1', 'not allowed'], [['sort', 'awk', 'sed'], 'exit 1', 'ends with 1']];
for (const [what, plant] of Object.entries(USED)) test(`a helper ends badly, and ${what} uses it`, only, (t) => {
  const b = furnish(); plant(b); const { can } = b.item('ollama');
  if (can && process.env.SMALL) { t.skip('this version does not know this way'); return; }      // for the small mend of 2 January
  assert.equal(can, false, 'seen when nothing is killed');
  const wrong = []; let looks = 0, none = 0;
  for (const [names, end, how] of ENDS) for (const name of names) {
    const file = real(name); if (!file) continue;
    // Counts its calls by folders, since several run at once.
    b.tool(name, `i=1; until mkdir "${b.R}/calls-$i" 2>/dev/null; do i=$((i + 1)); done\nread -r n <"${b.R}/nth"; if (( i == n )); then ${end}; fi\nexec ${file} "$@"`);
    for (let n = 1; n < 120; n += 1) {
      for (const f of fs.readdirSync(b.root)) if (f.startsWith('calls-')) fs.rmdirSync(`${b.root}/${f}`);
      b.put('/nth', `${n}\n`); looks += 1;
      let i = null; try { i = JSON.parse(b.care(['state']).out).items.find((x) => x.id === 'ollama'); } catch { none += 1; }
      if (i?.can !== false && i) wrong.push(`${name} ${how}, call ${n}: ${JSON.stringify(i)}`);
      if (!fs.existsSync(`${b.root}/calls-${n}`)) break;      // it isn't called that often
    }
    fs.rmSync(b.at(`/bin/${name}`));
  }
  console.log(`${what}: ${looks} looks, ${none} without an answer, ${wrong.length} wrong${wrong.map((w) => `\n   ${w}`).join('')}`);
  assert.equal(wrong.length, 0);
});

// The other way round: a process that has just ended, or a file that has just gone, is no reason to refuse.
test('something has just gone, and nobody uses it: it still goes', only, () => {
  const b = furnish(); assert.equal(b.item('ollama').can, true);
  for (const [name, code, words] of [['grep', 2, 'grep: /proc/4711/environ: No such process'], ['grep', 2, 'grep: /proc/4711/environ: No such file or directory'], ['find', 1, "find: '/proc/4711/fd': No such file or directory"]]) {
    const file = real(name);
    b.tool(name, `rc=0; ${file} "$@" || rc=$?\nif [[ "$*" == */proc/* && $rc -lt 2 ]]; then echo ${JSON.stringify(words)} >&2; exit ${code}; fi\nexit $rc`);
    const i = b.item('ollama'); console.log(`${words} -> can ${i.can} ${i.why ?? ''}`); assert.equal(i.can, true, i.why);
    fs.rmSync(b.at(`/bin/${name}`));
  }
});
