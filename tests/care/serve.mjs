// The real API and the real script on a made-up server, to try the page on any computer:
//
//   node tests/care/serve.mjs [port]        4245 unless another is given
//
// It makes a folder in the folder for temporary files and removes it at the end. Everything in it is
// invented; the programs of the system are stand-ins (box.mjs). The password of the vault is `care`.

process.env.VAULT_PASSWORD = 'care';
process.env.VAULT_JWT_SECRET = 'only-for-trying-the-page';
process.env.ROOMS = 'off';
await import('../ownFolder.mjs');
const { default: fs } = await import('node:fs');
const { default: http } = await import('node:http');
const { BASH } = await import('./box.mjs');
const { furnish } = await import('./furnished.mjs');

const port = Number(process.argv[2]) || 4245;
const b = furnish();
b.git().push({ 'hello.txt': 'hello' }, 'A newer version, to try the deploy');
await b.api();
b.put(`${b.home}/old things/film.mp4`, 300_000);
b.put(`${b.home}/notes.txt`, 'hello');
Object.assign(process.env, b.env, { CARE_BASH: BASH });
fs.rmSync(b.at(`${b.app}/data/sid.db`), { force: true });
process.chdir(b.at(b.app));
const { default: app } = await import('../../app.js');
const { closeStreams } = await import('../../services/care/jobs.js');
const server = http.createServer(app);
server.listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/api/admin/care, password "care", folder ${b.root}`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { closeStreams(); server.close(); server.closeAllConnections(); process.exit(0); });
