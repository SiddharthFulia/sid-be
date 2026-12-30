// Writes the hashes of services/rooms/shared and copies the folder into the website.
//   node scripts/share-rooms.mjs [folder of the website]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHARED = fileURLToPath(new URL('../services/rooms/shared/', import.meta.url));
const filesIn = (dir, under = '') => fs.readdirSync(path.join(dir, under), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? filesIn(dir, `${under}${e.name}/`) : e.name.endsWith('.js') ? [`${under}${e.name}`] : [])).sort();
const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')).digest('hex').slice(0, 16);
export const hashes = (dir) => Object.fromEntries(filesIn(dir).map((f) => [f, hash(path.join(dir, f))]));

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  fs.writeFileSync(path.join(SHARED, 'shared.json'), `${JSON.stringify(hashes(SHARED), null, 1)}\n`);
  const site = process.argv[2];
  if (site) {
    const to = path.join(site, 'src/components/play/shared');
    if (!fs.existsSync(path.join(site, 'src'))) throw new Error(`${site} is not the website`);
    fs.rmSync(to, { recursive: true, force: true });
    fs.cpSync(SHARED, to, { recursive: true });
    console.log(`copied to ${to}`);
  }
}
