// Stands in for ffmpeg and ffprobe (around.mjs): says what was asked, takes as long as the test wants,
// and writes its result little by little, so that one who is stopped leaves half a file.

import fs from 'node:fs';
import path from 'node:path';
import { endWhenAsked } from '../endItself.mjs';

const [name, ...args] = process.argv.slice(2), home = process.env.DRAIN_HOME;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
if (/probe/.test(name)) { process.stdout.write('10.0\n'); process.exit(0); }

endWhenAsked(home);
const out = args.at(-1), lists = args.flatMap((a, i) => (args[i - 1] === '-i' ? [a] : []));
fs.appendFileSync(path.join(home, 'out.jsonl'), `${JSON.stringify({ what: 'ffmpeg', pid: process.pid, out: path.basename(out), from: lists.length })}\n`);
if (/%\d*d/.test(out)) { for (let i = 1; i <= 6; i += 1) fs.writeFileSync(out.replace(/%\d*d/, String(i).padStart(2, '0')), 'a picture'); } else fs.writeFileSync(out, 'first half, ');
process.stderr.write('frame=1 time=00:00:05.00 x\n');
while (fs.existsSync(path.join(home, 'hold', 'ffmpeg'))) await wait(30);
if (!/%\d*d/.test(out)) fs.appendFileSync(out, 'second half');
