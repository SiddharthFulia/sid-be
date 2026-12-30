// Stands in for GNU du: node fake-du.mjs <script.json> <the arguments of du>
// The script says what to answer: { out: [[bytes, path]…], err: [line…], hang }.
import fs from 'node:fs';

const [file, ...args] = process.argv.slice(2);
const script = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.appendFileSync(`${file}.runs`, `${JSON.stringify({ pid: process.pid, args, env: Object.keys(process.env) })}\n`);
for (const [bytes, name] of script.out || []) process.stdout.write(`${bytes}\t${name}\0`);
for (const line of script.err || []) process.stderr.write(`${line}\n`);
if (script.hang) setInterval(() => {}, 1000); else process.exitCode = script.err ? 1 : 0;
