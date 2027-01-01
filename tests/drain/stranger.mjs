// The stress test ends processes all the time. This shows that it never ends one that isn't its own, even when a number
// it has written down belongs to somebody else by now, and that nothing of its own is left behind.
//
//   node tests/drain/stranger.mjs          PORT=4182, about half a minute. Red or green at the end.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Without the real PM2 and broker: this is about the stand-in for PM2, which is also what runs on a PC.
process.env.STRESS_PM2 = 'no'; delete process.env.RABBITMQ_REAL;
const { startStand } = await import('./stand.mjs');

const say = (text) => console.log(text), sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
let red = 0;
const check = (good, text) => { if (!good) red += 1; say(`${good ? 'ok     ' : 'not ok '} ${text}`); };

// Strangers, as far as the server is concerned. They are children of this test, so there is a handle to end them.
const strangers = Array.from({ length: 6 }, () => spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true }));
const S = await startStand({ port: Number(process.env.PORT ?? 4182), name: 'stranger', say });
const plant = () => strangers.forEach((p, i) => fs.writeFileSync(path.join(S.run, 'pids', String(p.pid)), `${['sid-be', 'sid-be-consumer', 'sid-be-editor'][i % 3]} ${i < 3 ? 'tool' : 'node'}`));
try {
  const first = ['sid-be', 'sid-be-consumer', 'sid-be-editor'].map((n) => S.hands.pid(n));
  let before = first;
  for (const how of ['normal', 'plain', 'force', 'crash']) {
    plant();
    await S.restart(how, { hold: 5000 });
    await sleep(500);
    const now = ['sid-be', 'sid-be-consumer', 'sid-be-editor'].map((n) => S.hands.pid(n));
    check(now.every((pid, i) => pid && pid !== before[i]), `${how}: all three were started anew`);
    check(strangers.every((p) => p.exitCode === null && !p.signalCode), `${how}: nobody else was ended`);
    before = now;
  }
  plant();
} finally {
  const mains = [...S.hands.apps?.values() ?? []].map((a) => a.child).filter(Boolean);
  await S.close();
  check(mains.length === 3 && mains.every((p) => p.exitCode !== null || p.signalCode), 'at the end all three of its own are gone');
  check(strangers.every((p) => p.exitCode === null && !p.signalCode), 'at the end nobody else was ended');
  for (const p of strangers) p.kill();
}
say(red ? `RED: ${red}` : 'GREEN');
process.exit(red ? 1 : 0);
