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
  'a program that has a model open': (b) => b.process(70, ['python3', '/opt/x.py'], { open: [`${b.R}/usr/share/ollama/.ollama/models/blobs/sha256-1`] }),
  'the variables of a program': (b) => b.process(70, ['python3', '/opt/x.py'], { environ: { LLM: 'http://localhost:11434' } }),
  'the code of the site': (b) => b.put(`${b.app}/services/llm.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"),
  'the code of a program of PM2': (b) => { b.put(`${b.home}/.pm2/dump.pm2`, JSON.stringify([{ name: 'bot', status: 'stopped', pm_exec_path: '/home/ubuntu/bot/index.js', pm_cwd: '/home/ubuntu/bot' }])); b.put(`${b.home}/bot/index.js`, "fetch('http://127.0.0.1:11434/api/generate')\n"); },
};
for (const [what, plant] of Object.entries(USED)) test(`a helper is killed, and ${what} uses it`, only, () => {
  const b = furnish(); plant(b);
  assert.equal(b.item('ollama').can, false, 'seen when nothing is killed');
  const wrong = []; let looks = 0, none = 0;
  for (const name of PROGRAMS) {
    const file = real(name); if (!file) continue;
    // Counts its calls by folders, since several run at once.
    b.tool(name, `i=1; until mkdir "${b.R}/calls-$i" 2>/dev/null; do i=$((i + 1)); done\nread -r n <"${b.R}/nth"; if (( i == n )); then exit 137; fi\nexec ${file} "$@"`);
    for (let n = 1; n < 120; n += 1) {
      for (const f of fs.readdirSync(b.root)) if (f.startsWith('calls-')) fs.rmdirSync(`${b.root}/${f}`);
      b.put('/nth', `${n}\n`); looks += 1;
      let i = null; try { i = JSON.parse(b.care(['state']).out).items.find((x) => x.id === 'ollama'); } catch { none += 1; }
      if (i?.can !== false && i) wrong.push(`${name}, call ${n}: ${JSON.stringify(i)}`);
      if (!fs.existsSync(`${b.root}/calls-${n}`)) break;      // it isn't called that often
    }
    fs.rmSync(b.at(`/bin/${name}`));
  }
  console.log(`${what}: ${looks} looks, ${none} without an answer, ${wrong.length} wrong${wrong.map((w) => `\n   ${w}`).join('')}`);
  assert.equal(wrong.length, 0);
});
