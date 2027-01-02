// Somebody uses a thing after the page has shown it, and then the button is pressed. Nobody has said yes to that.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const UN = process.env.UN.replace(/\\/g, '/'), at = `file:///${UN}/tests`, PRESS = fileURLToPath(new URL('./press.mjs', import.meta.url));
await import(`${at}/ownFolder.mjs`);
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { MB, BASH } = await import(`${at}/care/box.mjs`);
const { furnish } = await import(`${at}/care/furnished.mjs`);
const DAY = 86_400_000, ago = (d) => new Date(Date.now() - d * DAY), ID = (c) => `sha256:${c.repeat(64)}`;
const old = (b, p, days, what = 10_000) => { b.put(p, what); fs.utimesSync(b.at(p), ago(days), ago(days)); };
const disk = (b) => { b.put('/proc/self/mountinfo', '22 1 8:1 / / rw,relatime - ext4 x rw\n23 22 0:5 / /proc rw - proc proc rw\n'); if (process.platform === 'win32') b.put('/bin/find', '#!/usr/bin/env bash\nexec /usr/bin/find "${@//%A@/%T@}"\n', { mode: 0o755 }); };
const BLOB = '/usr/share/ollama/.ollama/models/blobs/sha256-1', CORE = Buffer.concat([Buffer.from('7f454c46020101000000000000000000', 'hex'), Buffer.from('0400', 'hex'), Buffer.alloc(2 * MB)]);
const node = (b) => `${b.home}/.nvm/versions/node/v18.19.0/bin/node`, model = (b) => `${b.home}/.cache/huggingface/hub/models--org--forgotten-model/blobs/1`;
function server(look) {
  const b = furnish(); b.pm2(); disk(b);
  for (const p of [BLOB, '/usr/share/ollama/.bashrc', '/usr/local/lib/ollama/libggml.so', '/usr/local/bin/ollama', `${b.home}/.ollama/history`]) fs.utimesSync(b.at(p), ago(200), ago(200));
  for (const v of ['v22.22.2', 'v18.19.0']) { old(b, `${b.home}/.nvm/versions/node/${v}/bin/node`, 90, 2 * MB); old(b, `${b.home}/.nvm/versions/node/${v}/lib/node_modules/npm/index.js`, 90); }
  b.put(`${b.home}/.nvm/alias/default`, 'v22.22.2\n');
  const real = fs.readFileSync(b.at('/bin/node'), 'utf8'); for (const v of ['v22.22.2', 'v18.19.0']) { b.put(`${b.home}/.nvm/versions/node/${v}/bin/node`, `${real}# ${'x'.repeat(MB)}\n`, { mode: 0o755 }); fs.utimesSync(b.at(`${b.home}/.nvm/versions/node/${v}/bin/node`), ago(90), ago(90)); }      // the script itself needs one that works
  old(b, model(b), 60, 2 * MB); old(b, '/var/crash/_usr_bin_x.1000.crash', look ? 3 : 60, 2 * MB); old(b, '/usr/bin/oldtool', 90);
  b.put('/dpkg/oldtool', '/.\n/usr\n/usr/bin/oldtool\n'); b.put('/packages', 'oldtool\n'); b.tool('uname', 'echo 5.15.0-1047-oracle'); b.put('/boot/vmlinuz-5.15.0-1047-oracle', 'x');
  b.tool('dpkg', `case $1 in -L) cat "${b.R}/dpkg/$2" ;; esac`); b.tool('dpkg-query', `shift 2; for p in "$@"; do if grep -qx -- "$p" "${b.R}/packages"; then echo "installed 2048"; fi; done`);
  b.tool('apt-get', `sim=; [[ $1 == -s ]] && { sim=yes; shift 3; }\nwhile [[ $1 == -* ]]; do shift; done\ncase $1 in\n  autoremove) sed 's/^/Remv /; s/$/ [1.0]/' "${b.R}/packages" ;;\n  remove) shift; for p in "$@"; do if [[ -n $sim ]]; then echo "Remv $p [1.0]"; else sed -i "/^$p\\$/d" "${b.R}/packages"; fi; done ;;\nesac`);
  old(b, `${b.home}/notes/plan.txt`, 90, 2 * MB); old(b, `${b.home}/.trash-of-the-page`, 1, 'x'); fs.rmSync(b.at(`${b.home}/.trash-of-the-page`));
  if (look) { b.put(`${b.home}/tools/sum.sh`, '#!/bin/sh\ncurl -s http://127.0.0.1:11434/api/tags\n'); b.put(`${b.home}/tools/run.sh`, 'nvm use 18\n'); }
  return b;
}
function press(b, plan) {
  const file = path.resolve(`${path.basename(b.root)}-plan.json`), out = path.resolve(`${path.basename(b.root)}-said.json`);
  fs.writeFileSync(file, JSON.stringify({ ...plan, touch: (plan.touch ?? []).map((p) => b.at(p)), put: Object.fromEntries(Object.entries(plan.put ?? {}).map(([p, t]) => [b.at(p), t])) }));
  const r = spawnSync(process.execPath, ['--max-old-space-size=300', PRESS, UN, out, file], { cwd: b.at(b.app), env: { ...process.env, ...b.env, CARE_BASH: BASH, ROOMS: 'off', VAULT_PASSWORD: 'care', VAULT_JWT_SECRET: 'x' }, encoding: 'utf8', timeout: 1_500_000 });
  if (!fs.existsSync(out)) throw new Error(`no answer: ${r.error ?? ''} ${r.stdout.slice(-600)} ${r.stderr.slice(-1500)}`);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}
const IDS = ['ollama', 'old-node', 'old-models', 'old-packages', 'crash-dumps'];
const HOW = { atonce: 'the press comes at once', again: 'the server has looked again meanwhile, the page has not', anew: 'the server was restarted meanwhile' };
const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
for (const look of [false, true]) for (const [how, words] of Object.entries(HOW)) {
  if (only.length && !only.includes(`${look ? 'look' : 'remove'}-${how}`)) continue;
  test(`${look ? 'only to look at' : 'recommended'}, used since it was shown, and ${words}`, () => {
    const b = server(look), there = { ollama: BLOB, 'old-node': node(b), 'old-models': model(b), 'crash-dumps': '/var/crash/_usr_bin_x.1000.crash' };
    const said = press(b, { how, touch: [BLOB, node(b), model(b), '/usr/bin/oldtool'], put: { '/var/crash/two.crash': 'x'.repeat(2 * MB) }, orders: [{ kind: 'clean', ids: IDS }] });
    const wrong = [];
    for (const id of IDS) {
      const was = said.shown.items.find((i) => i.id === id), then = said.between?.items.find((i) => i.id === id), stays = id === 'old-packages' ? fs.readFileSync(b.at('/packages'), 'utf8').includes('oldtool') : b.there(id === 'crash-dumps' ? '/var/crash/two.crash' : there[id]);
      const line = said.done[0].lines.filter((l) => l.step === id).at(-1);
      console.log(`${look ? 'look' : 'remove'} ${how} | ${id}: shown as ${was?.advice?.verdict} (can ${was?.can})${then ? `, then ${then.advice?.verdict}` : ''} -> ${stays ? 'stays' : 'GONE'} | ${line?.say ?? line?.line ?? JSON.stringify(line)}`);
      if (was?.can && !stays) wrong.push(id);
    }
    assert.deepEqual(wrong, []);
  });
}
test('the home folder and its trash: used since it was shown', () => {
  const b = server(false); old(b, `${b.home}/second/a`, 90, MB);
  const first = press(b, { orders: [{ kind: 'trash', name: 'notes' }, { kind: 'trash', name: 'second' }] });
  console.log('into the trash:', first.done.map((d) => [d.last.end, d.last.say]));
  const lying = (n) => b.sh('cd "$R/home/ubuntu" && find . -path ./.nvm -prune -o -name "*-$1" -print -quit 2>/dev/null; true', { args: [n] });
  const files = b.all().filter?.((l) => /plan\.txt/.test(l)) ?? b.all().split('\n').filter((l) => /plan\.txt/.test(l)); console.log(files, lying.length);
  const p = files[0].replace(/^\S+ \S+ \.?\/?/, '/').replace(/\0.*/, '');
  const said = press(b, { touch: [p], orders: [{ kind: 'empty-trash' }] });
  console.log('emptied:', said.done[0].last.end, said.done[0].last.say, '| of the trash the page showed', JSON.stringify(said.home.trash?.[0]), '|', b.there(p) ? 'stays' : 'GONE');
  assert.ok(b.there(p), 'read since it was shown, and the trash took it');
});
