// Asks services/care of a worktree how things are on a made-up server, as the page would: until the look is over.
// Started by advice.test.mjs in the folder of the app:  node ask.mjs <worktree> <answer file> [home]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const [, , un, out, more] = process.argv, began = Date.now(), { view, home } = await import(pathToFileURL(`${un}/services/care/index.js`));
const seen = []; let care;
for (;;) {
  care = await view(null); const a = care.advice;                                       // eslint-disable-line no-await-in-loop
  seen.push([Date.now() - began, a === undefined ? 'none' : `${a?.looking} ${a?.lookedAt}`]);
  if (!a || (!a.looking && (a.lookedAt || seen.length > 2)) || Date.now() - began > 560_000) break;
  await new Promise((r) => { setTimeout(r, 3000); });                                    // eslint-disable-line no-await-in-loop
}
fs.writeFileSync(out, JSON.stringify({ care, home: more ? await home() : null, seen, ms: Date.now() - began })); process.exit(0);
