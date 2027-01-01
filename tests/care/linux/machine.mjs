// The stand itself, without any of the work it is there to check: does the machine look like the server, do two
// pictures of the same disk agree, would they show a change, and does the old way to deploy run on it?

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { APP, H, OURS, changes, check, environments, healthy, noSecrets, picture, processes, root, run, saved, savedIsWhole, say, sleep, there, unproved, user } from './stand.mjs';
import { deployOfGithub, release } from './versions.mjs';

await run([
  ['Like the server', async () => {
    check(await healthy(), 'the API answers');
    const all = processes(); say(all); check(all.length === 5 && all.every((p) => p.status === 'online' && p.pid), 'five processes run');
    const env = environments(); say(Object.fromEntries(Object.entries(env).map(([n, e]) => [n, e.names]))); check(Object.values(env).every((e) => !e.secret), 'their surroundings hold no secret');
    check(JSON.stringify(saved()) === JSON.stringify([...OURS, 'other-tool'].sort()), 'PM2 has them written down', saved());
    say(root('systemctl status pm2-ubuntu --no-pager | head -8; id ubuntu; which -a node npm; ls -la /home/ubuntu').all);
    const ps = root("ps -o pid,ppid,user,args -u ubuntu | cut -c1-150").out; say(ps);
  }],
  ['What was made up is there', async () => {
    check(root('systemctl is-active ollama').out.trim() === 'active', 'Ollama'); say(root('ss -ltnp | head -20; getent passwd ollama; getent group ollama').out);
    say(root('du -sb /var/log/journal; journalctl --disk-usage; ls -la /var/log /var/log/made-up | head -80').all);
    const snaps = root('snap list --all').all; say(snaps); if (!/care-two\s+1\s+x1.*disabled/.test(snaps) || !/care-off.*disabled/.test(snaps)) unproved('no made-up snaps');
    say(root('cat /proc/swaps; crontab -u ubuntu -l; grep ubuntu /proc/self/mountinfo').all); check(/swap-of-home/.test(root('cat /proc/swaps').out), 'a swap file in the home folder');
  }],
  ['Pictures of the disk', async () => {
    let from = Date.now(); const a = picture(); say(`${a.size} files and folders in ${Date.now() - from} ms`); await sleep(15_000); const b = picture();
    const d = changes(a, b); check(!d.gone.length && !d.changed.length && !d.added.length, 'two pictures a while apart are the same', { gone: d.gone.slice(0, 15), changed: d.changed.slice(0, 15), added: d.added.slice(0, 15) });
    root(`touch -r ${H}/precious/inside/keep.bin /tmp/ref; printf X | dd of=${H}/precious/inside/keep.bin bs=1 seek=7 conv=notrunc 2>/dev/null; touch -r /tmp/ref ${H}/precious/inside/keep.bin; rm /var/log/made-up/notes.10; echo > /usr/share/made-up`);
    const e = changes(b, picture()), twice = [`${H}/holds-a-mount/inner/inside/keep.bin`, `${H}/precious/inside/keep.bin`];       // the same file, a second time through the mount
    check(e.changed.map((l) => l.split(': ')[0]).sort().join() === twice.join() && e.gone.join() === '/var/log/made-up/notes.10' && e.added.join() === '/usr/share/made-up', 'one byte, one file less and one more are all seen, the byte through the mount too', e);
    root('rm /usr/share/made-up');
  }],
  ['The daily service of the man pages', async () => {
    const a = picture(), r = root('systemctl start man-db.service; journalctl -u man-db.service --no-pager -o short-precise | tail -n 8'), d = changes(a, picture()), all = [...d.gone, ...d.changed, ...d.added];
    say(r.all, d.gone.length, 'gone, for example', d.gone.slice(0, 3), d.changed.length, 'changed', d.added.length, 'new');
    check(all.every((p) => p.startsWith('/var/cache/man')), 'what it does stays below /var/cache/man', all.filter((p) => !p.startsWith('/var/cache/man')).slice(0, 10));
  }],
  ['Programs that stay at work', async () => {
    const silent = net.createServer((s) => s.on('error', () => {})).listen(18080, '127.0.0.1'), as = `exec sudo -H -u ubuntu env -i HOME=${H} USER=ubuntu PATH=${H}/.nvm/versions/node/v22.22.2/bin:/usr/bin:/bin`;
    for (const [what, line] of [['pip', `${as} python3 -m pip download --disable-pip-version-check --index-url http://127.0.0.1:18080/simple -d /tmp/none made-up`], ['npm', `${as} npm view made-up --registry http://127.0.0.1:18080`], ['apt', 'exec apt-get -o Acquire::http::Proxy=http://127.0.0.1:18080 -o Acquire::https::Proxy=http://127.0.0.1:18080 -o Acquire::http::Timeout=100 update']]) {
      const mine = spawn('bash', ['-c', line], { stdio: 'ignore', detached: true }); await sleep(4000);
      check(mine.exitCode === null, `${what} is still at it after 4 s`); say(root('ps -eo pid,user,comm,args | grep -E "18080" | grep -v grep').out);
      try { process.kill(-mine.pid, 'SIGKILL'); } catch { /* ended */ }
    }
    silent.close();
  }],
  ['The deploy as it is today', async () => {
    release('B'); const r = await deployOfGithub().ends; say(r.out.slice(-1500)); check(r.code === 0, 'it ends well'); const h = await healthy(); check(h?.json.message === 'B', 'the new version answers', h?.text);
    check(there(`${APP}/data/copies`) && fs.readdirSync(`${APP}/data/copies`).some((n) => n.endsWith('.db')), 'with a copy of the database before it');
  }],
  ['After a start of the machine', async () => {
    root('systemctl restart pm2-ubuntu'); check(await healthy(), 'the API is there again'); await sleep(2000); check(processes().length === 5 && processes().every((p) => p.status === 'online'), 'and the others', processes());
  }],
  ['Without a network', async () => {
    root('iptables -I OUTPUT -m owner --uid-owner ubuntu ! -o lo -j REJECT; ip6tables -I OUTPUT -m owner --uid-owner ubuntu ! -o lo -j REJECT');
    check(user('curl -sS -m 5 https://registry.npmjs.org/ >/dev/null').code !== 0 && await healthy(3000), 'the user of the site gets nowhere but to this machine'); root('iptables -D OUTPUT 1; ip6tables -D OUTPUT 1');
  }],
  ['At the end', async () => { savedIsWhole('at the end'); noSecrets('at the end'); }],
]);
