// The disk is full, not one byte free: the day on which somebody opens the page to clean. Cleaning has to work
// then, and a deploy has to stay away. The home folder lies on a small disk of its own here (machine.sh … small).

import fs from 'node:fs';
import { APP, H, check, freeBytes, healthy, job, look, noSecrets, onlyThis, picture, pids, press, ready, root, run, savedIsWhole, say, sha, sleep, there, user } from './stand.mjs';
import { release } from './versions.mjs';

/** Takes everything the user of the site may take. */
const fill = () => { user("cat /dev/zero > ~/filler 2>/dev/null; for i in 1 2 3; do cat /dev/zero >> ~/filler 2>/dev/null; done; sync"); return freeBytes(); };
const empty = () => { root(`rm -f ${H}/filler; sync`); };
const cache = (mb) => root(`mkdir -p ${H}/.cache/pip/http && head -c ${mb}000000 /dev/urandom > ${H}/.cache/pip/http/more && chown -R ubuntu:ubuntu ${H}/.cache/pip`);

await run([
  ['Full', async () => {
    await ready(); const left = fill(); say(`${left} bytes free`); check(left < 100_000, 'the disk is full', left);
    const now = await look(); check(now.status === 200 && now.data.supported, 'the page still gets its answer', [now.status, now.text.slice(0, 300)]);
    check(await healthy(5000), 'the API answers');
  }],
  ['A deploy stays away', async () => {
    const state = () => user('git -C ~/sid-be status --porcelain').out, was = { sha: sha(), state: state(), pids: pids(), picture: picture() };
    release('B');
    const r = await job('deploy', [], { wants: 'failed', ms: 300_000 }); check(r.code === 'NO_ROOM', 'it says that there is too little room', r.last);
    check(sha() === was.sha && JSON.stringify(pids()) === JSON.stringify(was.pids) && state() === was.state, 'the code is the one before, and nothing was restarted');
    onlyThis('a deploy on a full disk', was.picture, picture(), { may: [new RegExp(`^${APP}/\\.git(/|$)`), new RegExp(`^${H}/filler$`)] });
  }],
  ['Cleaning goes', async () => {
    fill(); const r = await job('clean', ['pip-cache']);
    check(!there(`${H}/.cache/pip/http/a/b/one`), 'the cache is gone', r.words); check(r.freed > 30e6, 'it says what got free', r.last);
    savedIsWhole('on a full disk');
  }],
  ['Several at once, full again', async () => {
    cache(40); fill(); say(`${freeBytes()} bytes free`);
    const r = await job('clean', ['join-uploads', 'site-logs', 'npm-cache', 'pip-cache']);
    check(!there(`${H}/.cache/pip/http/more`) && !there(`${H}/.npm/_cacache/content-v2/made-up`) && !there(`${APP}/data/combine-uploads/old-1.mp4`), 'all of them', r.words);
    check((await look()).data.busy === null, 'no job is left');
  }],
  ['Something from the home folder', async () => {
    fill(); await ready(); const { data } = await (await import('./stand.mjs')).ask('GET', '/admin/care/home', { ms: 90_000 });
    const old = data?.items?.find((i) => i.name === 'old backup.tar'); check(old?.can, 'it is offered', data);
    await job('trash', [old?.key]); const r = await job('empty-trash', []); check(r.freed > 5e6 && !there(`${H}/old backup.tar`), 'away, and its room is free', r.last);
  }],
  ['Restarting', async () => { fill(); await job('restart', ['sid-be']); check(await healthy(), 'the API is there again'); }],
  ['Not one entry more fits into the folder of the jobs', async () => {
    cache(30); empty(); await ready(); const folder = `${APP}/data/care`; root(`chmod 500 ${folder}; chattr +i ${folder} 2>/dev/null`);
    const r = await press('clean', ['pip-cache']); say(r.status, r.text); await sleep(2500);
    check([202, 409, 500, 503].includes(r.status) && await healthy(5000), 'an honest answer, and the API goes on', r.text);
    root(`chattr -i ${folder} 2>/dev/null; chmod 700 ${folder}`);
  }],
  ['With room again', async () => {
    empty(); await sleep(500); await ready(); const r = await job('deploy', [], { ms: 400_000 });
    check(r.end === 'done' && (await healthy())?.json.message === 'B', 'the same deploy goes through', r.last);
    savedIsWhole('with room again'); noSecrets('with room again'); check(fs.statSync(APP).uid === fs.statSync(H).uid, 'the app belongs to its user');
  }],
]);
