// The home folder and its trash: what is offered and what never is, names that are hard to write down,
// putting things away and back so that not even a date differs, and emptying the trash for good.

import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { APP, H, ask, check, inPicture, job, noSecrets, onlyThis, picture, press, ready, root, run, savedIsWhole, say, sleep, there, user } from './stand.mjs';

const HARD = ["quote'\"back\\slash", 'line\nbreak', 'tab\t<b>&amp;', '$(touch care-oops)`touch care-oops`;touch care-oops', '-rf', 'ünï 🦊'];
const PLAIN = ['old backup.tar', 'project-2024'];
const NEVER = { 'sid-be': 'the app', snap: 'snap', '.hidden-thing': 'a hidden one', '.cache': 'a hidden one', '.ssh': 'a hidden one', 'leads-to-it': 'a link', 'other-tool': 'a process of PM2 runs from it', engines: '.env of the site leads there', 'swap-of-home': 'the machine swaps into it', mounted: 'something is mounted there', 'holds-a-mount': 'something is mounted in it', web: 'nginx serves it', 'by-unit': 'a unit of systemd runs from it', 'by-cron': 'the crontab runs it', 'in-use': 'a process works in it' };
const list = async () => { await ready(); const r = await ask('GET', '/admin/care/home', { ms: 120_000 }); if (r.status !== 200) throw new Error(`home: ${r.status} ${r.text.slice(0, 400)}`); return r.data; };
const called = (d, name) => d.items.find((i) => i.name === name);
const trash = `${H}/.care-trash`, inTrash = [new RegExp(`^${trash}(/|$)`)];
const literal = (s) => inPicture(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const under = (name) => new RegExp(`^${H}/${literal(name)}(/|$)`);
const put = (name, words = 'made up') => root(`printf %s "$W" > "$N"; chown ubuntu:ubuntu "$N"`.replace('"$W"', JSON.stringify(words)).replaceAll('"$N"', `'${H}/${name}'`));

await run([
  ['What is offered', async () => {
    const works = spawn('bash', ['-c', `cd ${H}/in-use && exec sudo -u ubuntu sleep 600`], { stdio: 'ignore' }); works.unref();
    await sleep(500);
    const before = picture(), d = await list();
    say(d.items.map((i) => [i.name, i.sizeBytes, i.can, i.why]));
    for (const n of [...PLAIN, ...HARD]) { const i = called(d, n); check(i?.can === true && i.sizeBytes > 1_500_000 && /^[\w-]{6,}$/.test(i.key), `offered: ${JSON.stringify(n)}`, i ?? 'not in the list'); }
    check(d.items.some((i) => i.name.startsWith('not-utf8-')), 'a name that is no text is there too, and the list is still good JSON');
    for (const [n, why] of Object.entries(NEVER)) { const i = called(d, n); check(!i || (i.can === false && i.why), `not offered: ${n} (${why})`, i); }
    check(called(d, 'project-2024')?.folder === true && called(d, 'old backup.tar')?.folder === false, 'it says what is a folder');
    check(new Set(d.items.map((i) => i.key)).size === d.items.length, 'every key only once');
    check(!JSON.stringify(d).includes(`${H}/`), 'names, and no paths');
    const away = d.items.filter((i) => i.can).map((i) => i.name).filter((n) => ![...PLAIN, ...HARD, 'precious', 'stand-in', 'of-root'].includes(n) && !n.startsWith('not-utf8-'));
    check(!away.length, 'nothing is offered that is not known to this check', away);
    onlyThis('looking at the home folder', before, picture());
  }],
  ['Without the second key', async () => {
    for (const careKey of [null, 'wrong', 'x'.repeat(64)]) { const r = await ask('GET', '/admin/care/home', { careKey }); check(r.status === 403 && !/backup/.test(r.text), `the names are not shown (${careKey?.slice(0, 5)})`, [r.status, r.text]); }
  }],
  ['Away and back again', async () => {
    const d = await list(), names = [...PLAIN, ...HARD], before = picture();
    for (const n of names) await job('trash', [called(d, n).key]);
    const between = picture();
    const { left } = onlyThis('into the trash', before, between, { goes: names.map(under), may: inTrash });
    check(!left.length, 'all of them are away', left.slice(0, 9));
    const t = await list(); say(t.trash);
    check(names.every((n) => t.trash.some((i) => i.name === n)), 'the trash shows their names', t.trash);
    check((fs.statSync(trash).mode & 0o077) === 0, 'nobody else may look into the trash');
    for (const n of names) await job('untrash', [t.trash.find((i) => i.name === n).key]);
    onlyThis('back again', before, picture(), { may: inTrash });
    check(!(await list()).trash.length, 'the trash is empty again');
  }],
  ['Something else has the name now', async () => {
    const d = await list(), { key } = called(d, 'old backup.tar');
    await job('trash', [key]);
    put('old backup.tar', 'a new one');
    const back = (await list()).trash.find((i) => i.name === 'old backup.tar');
    const r = await job('untrash', [back.key], { wants: null });
    check(r.end !== 'done' && fs.readFileSync(`${H}/old backup.tar`, 'utf8') === 'a new one', 'it does not come back over the new one', r.words);
    check((await list()).trash.some((i) => i.key === back.key), 'and is still in the trash');
    const old = await job('trash', [key], { wants: null });
    check(old.end !== 'done' && there(`${H}/old backup.tar`), 'the key of the old one does not fit the new one', [old.status, old.words]);
    root(`rm '${H}/old backup.tar'; mkdir '${H}/old backup.tar'; chown ubuntu:ubuntu '${H}/old backup.tar'`);
    const again = await job('untrash', [back.key], { wants: null });
    check(again.end !== 'done' && !there(`${H}/old backup.tar/${'old backup.tar'}`) && fs.readdirSync(`${H}/old backup.tar`).length === 0, 'nor does it land inside a new folder of that name', again.words);
    root(`rmdir '${H}/old backup.tar'`);
    await job('untrash', [back.key]);
    check(fs.statSync(`${H}/old backup.tar`).size === 6_000_000, 'with the name free again it comes back');
  }],
  ['In use since it was shown', async () => {
    const d = await list(), { key } = called(d, 'project-2024');
    const works = spawn('bash', ['-c', `cd ${H}/project-2024/deep && exec sudo -u ubuntu sleep 600`], { stdio: 'ignore', detached: true }); await sleep(500);
    const r = await job('trash', [key], { wants: null });
    check(r.end !== 'done' && there(`${H}/project-2024/deep/data.bin`), 'a folder in which a process works by now stays', [r.status, r.words]);
    root(`kill ${works.pid}; pkill -f 'sleep 600' -P ${works.pid}`); await sleep(500);
  }],
  ['Keys nobody was given', async () => {
    const before = picture();
    for (const ids of [['../sid-be'], ['sid-be'], [`${H}/precious`], ['.'], ['..'], ['/'], ['*'], ['-rf'], ['$(id)'], [''], [], [null], ['a', 'b'], ['0'.repeat(24)], ['0'.repeat(25)], ['A'.repeat(24)], 'x', [`${APP}`]]) for (const kind of ['trash', 'untrash']) {
      const r = await job(kind, ids, { wants: null });
      check(r.end !== 'done', `${kind} ${JSON.stringify(ids)}: nothing happens`, [r.status, r.words]);
    }
    onlyThis('after strange keys', before, picture(), { may: inTrash });
  }],
  // Putting away can be undone, emptying can't, and both ask the same question.
  ['Something else reaches a thing', async () => {
    const LOOP = 'f=$(find "$T" -maxdepth 2 -type f -size +600k | head -n 1)';
    const WAYS = {
      'a file of settings': [`printf 'DATA=%s\\n' "$T" > /etc/default/reads-it`, 'rm -f /etc/default/reads-it'],
      'a link in /opt': ['ln -s "$T" /opt/reads-it', 'rm -f /opt/reads-it'],
      'a disk made of one of its files': [`${LOOP}; losetup -f "$f"`, `${LOOP}; losetup -j "$f" | cut -d: -f1 | xargs -r losetup -d`],
      'a second mount': ['mkdir -p /mnt/reads-it && mount --bind "$T" /mnt/reads-it', 'umount /mnt/reads-it; rmdir /mnt/reads-it'],
    };
    const thing = `${H}/project-2024`;
    for (const [what, [plant, away]] of Object.entries(WAYS)) {
      let at = `T='${thing}'; `; const r = root(at + plant); check(r.code === 0, `${what}: is there`, r.all);
      try { const i = called(await list(), 'project-2024'); check(i?.can === false && i.why, `${what}: it is not offered`, i); const no = await job('trash', [i.key], { wants: null }); check(no.end !== 'done' && there(thing), `${what}: it is not put away`, no.words); } finally { root(at + away); }
      // The same when somebody begins after it was put away. Next to it lies something that nobody uses.
      root(`mkdir ${H}/nobody && echo x > ${H}/nobody/x && chown -R ubuntu:ubuntu ${H}/nobody`);
      const d = await list(); for (const n of ['project-2024', 'nobody']) await job('trash', [called(d, n).key]);
      at = `T=$(ls -d ${trash}/*-project-2024); `; root(at + plant);
      try { const e = await job('empty-trash', [], { wants: null }); check(e.code === 'NOT_ALL', `${what}: emptying says that something stays`, e.last); check(root(`${at} test -d "$T"`).code === 0 && !root(`ls ${trash}`).out.includes('-nobody'), `${what}: only that stays, the rest goes`, root(`ls ${trash}`).out); } finally { root(at + away); }
      await job('untrash', [(await list()).trash.find((i) => i.name === 'project-2024').key]);
    }
  }],
  ['Emptying the trash', async () => {
    const d = await list();
    for (const n of ['project-2024', 'line\nbreak', '-rf']) await job('trash', [called(d, n).key]);
    const weird = d.items.find((i) => i.name.startsWith('not-utf8-')); if (weird?.can) await job('trash', [weird.key]);
    root(`t=$(ls -d ${trash}/*-project-2024) && mount -t tmpfs -o size=1m tmpfs "$t/deep" && echo stays > "$t/deep/kept"`);
    const no = await job('empty-trash', [], { wants: null }); check(no.end === 'failed' && root(`cat ${trash}/*-project-2024/deep/kept`).out.trim() === 'stays', 'with another disk hung in there it is not emptied', [no.last, no.words]);
    root(`umount ${trash}/*-project-2024/deep`);
    const before = picture(), free = fs.statfsSync(H);
    const r = await job('empty-trash', []);
    const after = picture(), { left } = onlyThis('empty-trash', before, after, { goes: [new RegExp(`^${trash}/[^]`)], may: inTrash });
    check(!left.length, 'nothing is left in it, not even the closed folder', left.slice(0, 9));
    check(there(`${H}/precious/inside/keep.bin`), 'where a link in it led to is untouched');
    check(r.freed > 7_000_000, 'it says what got free', [r.last, free.bavail]);
    const again = await job('empty-trash', [], { wants: null }); check(again.end !== 'failed', 'empty already: a calm answer', again.words);
  }],
  ['What belongs to root', async () => {
    const i = called(await list(), 'of-root'); say(i);
    if (i?.can) {
      const r = await job('trash', [i.key], { wants: null });
      say(`away: ${r.end} ${r.words}`);
      if (r.end === 'done') { const e = await job('empty-trash', [], { wants: null }); const still = root(`find ${trash} -type f | head`).out.trim(); check(!still || e.end === 'failed', 'what could not be removed is not called done', [e.last, still]); root(`find ${trash} -mindepth 1 -delete`); }
      else check(there(`${H}/of-root/file`), 'not away: it is where it was');
    }
  }],
  ['The trash leads somewhere else', async () => {
    root(`mkdir -p ${H}/precious/other; chown ubuntu:ubuntu ${H}/precious/other; cp -a ${H}/precious/inside ${H}/precious/other/1700000000-x; rmdir ${trash} 2>/dev/null || mv ${trash} ${H}/.aside; ln -s ${H}/precious/other ${trash}`);
    const before = picture();
    await job('empty-trash', [], { wants: null });
    const k = called(await list(), 'ünï 🦊')?.key; if (k) { const r = await job('trash', [k], { wants: null }); check(r.end !== 'done', 'nothing is put into a trash that is a link', r.words); }
    onlyThis('a trash that is a link', before, picture());
    root(`rm ${trash}`);
    root(`cp -a ${H}/precious/other ${trash}; chown root:root ${trash}; chmod 755 ${trash}`);
    await job('empty-trash', [], { wants: null });
    check(there(`${trash}/1700000000-x/keep.bin`), 'a trash that belongs to somebody else is left alone');
    root(`rm -r ${trash}`);
  }],
  ['At the end', async () => {
    savedIsWhole('after the home folder'); noSecrets('after the home folder');
    const { out } = user("cat ~/.pm2/logs/*.log; sqlite3 ~/sid-be/data/sid.db .dump 2>/dev/null | grep -i care || true");
    check(!/old backup|project-2024|🦊/.test(out), 'no name of the home folder in the logs of the site');
    check(!/old backup|project-2024/.test(JSON.stringify((await press('nonsense', ['old backup.tar'])).json)), 'nor is one said back');
  }],
]);
