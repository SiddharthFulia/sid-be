// Programs that ask Ollama only now and then, and that no unit, cron line or web server names.
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { furnish } = await import(`${at}/care/furnished.mjs`);

const dump = (b, more) => { const f = `${b.home}/.pm2/dump.pm2`; const old = b.sh('cat "$R/home/ubuntu/.pm2/dump.pm2" 2>/dev/null || echo "[]"'); b.put(f, JSON.stringify([...JSON.parse(old), more])); };
const bot = (env = {}) => ({ name: 'bot', pm_exec_path: '/home/ubuntu/bot/index.js', pm_cwd: '/home/ubuntu/bot', status: 'online', env });
const CASES = {
  'a program of PM2 has its address in its settings': (b) => { b.process(70, ['node', '/home/ubuntu/bot/index.js']); dump(b, bot({ OLLAMA_BASE_URL: 'http://127.0.0.1:11434' })); },
  'a program of PM2 that is stopped has its address in its settings': (b) => dump(b, { ...bot({ OLLAMA_BASE_URL: 'http://127.0.0.1:11434' }), status: 'stopped' }),
  'the code of a program of PM2 names it': (b) => { b.process(70, ['node', '/home/ubuntu/bot/index.js']); dump(b, bot()); b.put(`${b.home}/bot/index.js`, "setInterval(() => fetch('http://127.0.0.1:11434/api/generate'), 3600e3)\n"); },
  'the settings file beside a program of PM2 names it': (b) => { b.process(70, ['node', '/home/ubuntu/bot/index.js']); dump(b, bot()); b.put(`${b.home}/bot/index.js`, "require('dotenv').config()\n"); b.put(`${b.home}/bot/.env`, 'LLM_URL=http://localhost:11434\n'); },
  'a running program got it as an argument': (b) => b.process(71, ['/opt/litellm/run', '--api-base', 'http://127.0.0.1:11434']),
  'the settings of the site name it': (b) => b.sh('printf "\\nOLLAMA_URL=http://127.0.0.1:11434\\n" >>"$R/home/ubuntu/sid-be/.env"'),
  'a cron line calls a program by its bare name': (b) => { b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu sum-up >/dev/null\n'); b.put('/usr/local/bin/sum-up', '#!/bin/sh\ncurl -s localhost:11434/api/generate\n'); },
  'a script that a script of cron starts': (b) => { b.put('/etc/cron.d/nightly', '5 3 * * * ubuntu /home/ubuntu/bin/a.sh\n'); b.put(`${b.home}/bin/a.sh`, '#!/bin/sh\n/home/ubuntu/bin/b.sh\n'); b.put(`${b.home}/bin/b.sh`, '#!/bin/sh\nollama run llama3 x\n'); },
};
for (const [what, plant] of Object.entries(CASES)) test(`comes back: ${what}`, () => {
  const b = furnish(); plant(b);
  // A line name in a .env is only a sign (agreed on 2 January): the owner may still press, but it is never recommended.
  const sign = /settings file beside|settings of the site/.test(what), { out, err } = sign ? b.care(['advice']) : { out: '' };
  const i = sign ? (() => { try { return JSON.parse(out).items.find((x) => x.id === 'ollama'); } catch { throw new Error(`${out}\n${err}`); } })() : b.item('ollama'); console.log(`${what}:`, JSON.stringify(i));
  if (sign) assert.ok(['look', 'keep'].includes(i.advice.verdict)); else assert.equal(i.can, false);
});
