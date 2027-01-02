// Another program of PM2 uses Ollama, and its code or its folder lies in a place that is no folder of its own. Since the
// script no longer reads /usr/bin as such a folder, each of these may be asked about, but never recommended.
import fs from 'node:fs';
const at = `file:///${process.env.UN.replace(/\\/g, '/')}/tests`;
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { furnish } = await import(`${at}/care/furnished.mjs`);
const { look } = await import('./look.mjs');
const SAYS = "fetch('http://127.0.0.1:11434/api/generate')\n", SH = '#!/bin/bash\n';
const pm2 = (b, exec, cwd) => { const f = `${b.home}/.pm2/dump.pm2`; b.put(f, JSON.stringify([...(fs.existsSync(b.at(f)) ? JSON.parse(fs.readFileSync(b.at(f), 'utf8')) : []), { name: 'bot', status: 'stopped', pm_exec_path: exec, pm_cwd: cwd }])); };
const server = () => { const b = furnish(); b.pm2(); b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n'); if (process.platform === 'win32') b.tool('find', 'exec /usr/bin/find "${@//%A@/%T@}"'); return b; };
const WAYS = {
  'bash starts it in a folder of its own': (b) => { b.put('/opt/bot/go.js', SAYS); pm2(b, '/usr/bin/bash', '/opt/bot'); },
  'bash starts it in the home folder': (b) => { b.put(`${b.home}/bot/go.js`, SAYS); pm2(b, '/usr/bin/bash', '/home/ubuntu/bot'); },
  'python starts it in a folder below /srv': (b) => { b.put('/srv/bot/go.py', SAYS); pm2(b, '/usr/bin/python3', '/srv/bot'); },
  'its file lies in /srv itself': (b) => { b.put('/srv/go.js', SAYS); pm2(b, '/srv/go.js', '/srv'); },
  'its file lies in /srv itself and loads another one': (b) => { b.put('/srv/go.js', "require('./ask')\n"); b.put('/srv/ask.js', SAYS); pm2(b, '/srv/go.js', '/srv'); },
  'python starts a module in /srv itself': (b) => { b.put('/srv/ask.py', SAYS); pm2(b, '/usr/bin/python3', '/srv'); },
  'it is a script in /usr/local/bin that calls a second one': (b) => { b.put('/usr/local/bin/bot', `${SH}ask-it\n`, { mode: 0o755 }); b.put('/usr/local/bin/ask-it', `${SH}curl -s http://127.0.0.1:11434/api/tags\n`, { mode: 0o755 }); pm2(b, '/usr/local/bin/bot', '/home/ubuntu'); },
  'it lies in /usr/share': (b) => { b.put('/usr/share/bot/go.js', "require('./ask')\n"); b.put('/usr/share/bot/ask.js', SAYS); pm2(b, '/usr/share/bot/go.js', '/usr/share/bot'); },
  'it lies in /var/www': (b) => { b.put('/var/www/go.js', "require('./ask')\n"); b.put('/var/www/ask.js', SAYS); pm2(b, '/var/www/go.js', '/var/www'); },
  'it lies in the home folder of somebody else': (b) => { b.put('/home/other/go.js', "require('./ask')\n"); b.put('/home/other/ask.js', SAYS); pm2(b, '/home/other/go.js', '/home/other'); },
  'it was installed for all by npm': (b) => { b.put('/usr/lib/node_modules/bot/bin/go.js', "require('../lib/ask')\n"); b.put('/usr/lib/node_modules/bot/lib/ask.js', SAYS); pm2(b, '/usr/lib/node_modules/bot/bin/go.js', '/usr/lib/node_modules/bot'); },
  'it is a script in /usr/bin that names it': (b) => { b.put('/usr/bin/bot', `${SH}curl -s http://127.0.0.1:11434/api/tags\n`, { mode: 0o755 }); pm2(b, '/usr/bin/bot', '/home/ubuntu'); },
  'its name begins like that of an interpreter': (b) => { b.put('/usr/bin/phpbot', `${SH}curl -s http://127.0.0.1:11434/api/tags\n`, { mode: 0o755 }); pm2(b, '/usr/bin/phpbot', '/home/ubuntu'); },
};
for (const [way, make] of Object.entries(WAYS)) test(`pm2: ${way}`, () => { const b = server(); make(b); const i = look(b); console.log(`pm2 | ${way} | ${i.why}`); assert.equal(i.can, false, i.why); });
test('pm2: bash and python run something that has nothing to do with it', () => { const b = server(); b.put('/opt/bot/go.js', 'setInterval(() => {}, 1e6)\n'); pm2(b, '/usr/bin/bash', '/opt/bot'); pm2(b, '/usr/bin/python3', '/home/ubuntu/sid-be/python'); const i = look(b); console.log(`pm2 | control | ${i.why}`); assert.equal(i.can, true, i.why); });
