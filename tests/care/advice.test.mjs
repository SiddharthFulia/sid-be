// What the page gets to hear about things nobody uses: who asks never waits for the long look, there is one look at
// a time, and what is so right now counts for more than what the last look found. The script is a made-up one here.
import '../ownFolder.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BASH, MB, sleep } from './box.mjs';

const APP = `${process.cwd()}/made-up/home/ubuntu/sid-be`;
fs.mkdirSync(`${APP}/scripts`, { recursive: true }); fs.mkdirSync(`${APP}/data/care`, { recursive: true });
fs.writeFileSync('made-up/.care-test', '');
process.chdir(APP); process.env.CARE_BASH = BASH;
const IDLE = JSON.stringify({ busy: null });
fs.writeFileSync('scripts/care.sh', `echo "$1" >>asked
case $1 in
  advice) while [[ -f hold ]]; do sleep 0.1; done; [[ ! -f broken ]] || exit 1; cat advice.json ;;
  state) cat state.json ;;
  home) cat home.json ;;
  *) echo '{"newest":null,"hidden":null}' ;;
esac
`);
const { advise, adviseHome, changed, startOver } = await import('../../services/care/advice.js');
const { home, view } = await import('../../services/care/index.js');
const { follow } = await import('../../services/care/jobs.js');
const { ITEMS } = await import('../../services/care/items.js');

const NO_RIGHTS = 'This needs administrator rights, and the server does not give them to the site.', NOT_YET = 'It was not looked at yet.', DAY = 86_400_000;
const says = (verdict, more) => ({ verdict, why: `Because of ${verdict}.`, usedBy: [], lastUsedAt: null, regrows: verdict === 'fine', ...more });
const thing = (id, more) => ({ id, label: id, sizeBytes: 5 * MB, can: true, why: null, command: null, ...more });
const found = (items, things = []) => fs.writeFileSync('advice.json', JSON.stringify({ rights: 'all', items: Object.entries(items).map(([id, advice]) => ({ id, bytes: 7 * MB, can: advice?.verdict !== 'keep', why: advice?.verdict === 'keep' ? advice.why : null, advice })), home: things }));
const asked = () => (fs.existsSync('asked') ? fs.readFileSync('asked', 'utf8').split('\n').filter((l) => l === 'advice').length : 0);
/** Asks again until no look is under way. */
async function ended(items = []) { for (let i = 0; i < 1000; i += 1) { const said = advise(items); if (!said.advice.looking) return said; await sleep(50); } throw new Error('it looks again and again'); }      // eslint-disable-line no-await-in-loop

beforeEach(async () => { for (const f of ['hold', 'broken', 'asked']) fs.rmSync(f, { force: true }); fs.writeFileSync('state.json', IDLE); await startOver(); });

test('nobody waits for the look, and ten who ask share one', async () => {
  found({ ollama: says('remove'), 'pip-cache': says('fine'), 'join-uploads': says('look') });
  fs.writeFileSync('hold', '');
  const all = [thing('ollama'), thing('pip-cache', { sizeBytes: MB }), thing('join-uploads')], from = Date.now();
  const first = advise(all);
  for (let i = 0; i < 9; i += 1) advise(all);
  assert.ok(Date.now() - from < 500);
  assert.deepEqual(first.items.map((i) => i.advice), [null, null, null]);
  assert.deepEqual(first.advice, { ids: [], bytes: 0, locked: { ids: [], bytes: 0 }, lookedAt: null, looking: true });
  fs.rmSync('hold');
  const then = await ended(all);
  assert.equal(asked(), 1);
  assert.deepEqual(then.items.map((i) => i.advice.verdict), ['remove', 'fine', 'look']);
  // one megabyte is not worth a word, and what only the owner can tell is not recommended
  assert.deepEqual([then.advice.ids, then.advice.bytes], [['ollama'], 5 * MB]);
  assert.ok(Date.parse(then.advice.lookedAt) >= from);
  await sleep(300);
  for (let i = 0; i < 5; i += 1) assert.equal(advise(all).advice.looking, false);
  assert.equal(asked(), 1);      // it is fresh for ten minutes
});

test('what is so right now counts for more than the last look', async () => {
  found({ ollama: says('remove', { lastUsedAt: '2026-09-02T00:00:00.000Z' }), 'old-logs': says('fine'), journal: says('fine'), 'apt-cache': says('keep', { usedBy: ['apt-get'] }) });
  await ended();
  const now = (more, id = 'ollama') => { const { items: [i], advice } = advise([thing(id, more)]); return { ...i.advice, ids: advice.ids }; };
  assert.deepEqual([now({}).verdict, now({}).ids], ['remove', ['ollama']]);
  const used = now({ can: false, why: 'node is connected to it right now.' });
  assert.deepEqual([used.verdict, used.why, used.ids], ['keep', 'node is connected to it right now.', []]);
  const unseen = now({ can: false, why: 'Who uses this could not be looked at, so it stays.' });
  assert.deepEqual([unseen.verdict, unseen.ids], ['look', []]);
  assert.equal(now({ sizeBytes: 0 }, 'old-logs').verdict, undefined);      // nothing is there
  assert.equal(now({}, 'apt-cache').verdict, undefined);      // it is free again, and nobody has looked since
  assert.equal(now({}, 'site-logs').verdict, undefined);      // the look said nothing about it
});

test('five things are known to the long look alone, and so is the size of large caches', async () => {
  found({ 'old-node': says('remove'), 'docker-unused': says('keep'), 'pip-cache': says('fine') });
  const all = [thing('old-node', { sizeBytes: null, can: false, why: NOT_YET }), thing('docker-unused', { sizeBytes: null, can: false, why: NOT_YET }), thing('pip-cache', { sizeBytes: null })];
  assert.deepEqual(advise(all).items.map((i) => [i.sizeBytes, i.can, i.advice]), [[null, false, null], [null, false, null], [null, true, null]]);
  const { items, advice } = await ended(all);
  assert.deepEqual(items.map((i) => [i.sizeBytes, i.can, i.why, i.advice.verdict]), [[7 * MB, true, null, 'remove'], [7 * MB, false, 'Because of keep.', 'keep'], [7 * MB, true, null, 'fine']]);
  assert.deepEqual([advice.ids, advice.bytes], [['old-node', 'pip-cache'], 14 * MB]);
});

test('without administrator rights it is said apart, and never offered', async () => {
  found({ ollama: says('remove'), 'pip-cache': says('fine'), 'old-snaps': says('keep') });
  const { items, advice } = await ended([thing('ollama', { can: false, why: NO_RIGHTS }), thing('pip-cache'), thing('old-snaps', { can: false, why: NO_RIGHTS })]);
  assert.deepEqual([advice.ids, advice.locked], [['pip-cache'], { ids: ['ollama'], bytes: 5 * MB }]);
  assert.deepEqual(items.map((i) => i.advice?.verdict), ['remove', 'fine', undefined]);
});

test('after a job what went is not recommended, and a look from before it does not count', async () => {
  found({ ollama: says('remove'), 'pip-cache': says('fine') });
  const all = [thing('ollama'), thing('pip-cache')];
  await ended(all);
  fs.writeFileSync('hold', ''); changed(['ollama']);
  const during = advise(all);
  assert.deepEqual([during.advice.ids, during.advice.looking, during.items[0].advice], [['pip-cache'], true, null]);
  changed(['pip-cache']);      // a second job ends while the look is under way
  fs.rmSync('hold');
  for (let n = 0; n < 200 && asked() < 3; n += 1) { const { advice } = advise(all); assert.deepEqual(advice.ids.filter((i) => asked() < 3 && i), []); await sleep(50); }      // eslint-disable-line no-await-in-loop
  assert.equal(asked(), 3);
  assert.deepEqual((await ended(all)).advice.ids, ['ollama', 'pip-cache']);      // that look saw them again
});

test('no look was ever possible: it is said, and it is for the owner alone', async () => {
  fs.writeFileSync('broken', '');
  assert.equal(advise([thing('ollama')]).items[0].advice, null);      // the first one is under way
  const { items, advice } = await ended([thing('ollama')]);
  assert.deepEqual([items[0].advice.verdict, items[0].advice.why, advice.ids, advice.lookedAt], ['look', 'What uses it could not be looked at.', [], null]);
});

test('a look that fails leaves the last one, and is not tried again at once', async () => {
  found({ 'pip-cache': says('fine') });
  await ended([thing('pip-cache')]);
  fs.writeFileSync('broken', ''); changed();
  for (let i = 0; i < 4; i += 1) { assert.deepEqual((await ended([thing('pip-cache')])).advice.ids, ['pip-cache']); await sleep(100); }      // eslint-disable-line no-await-in-loop
  assert.equal(asked(), 2);
});

test('nothing of the home folder is ever recommended', async () => {
  const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
  found({}, [{ key: 'a', lastUsedAt: ago(200) }, { key: 'b', lastUsedAt: ago(2) }, { key: 'd', lastUsedAt: ago(200) }]);
  await ended();
  const { items, trash } = adviseHome({ trash: [], items: [{ key: 'a', can: true, why: null }, { key: 'b', can: true, why: null }, { key: 'c', can: true, why: null }, { key: 'd', can: false, why: 'node uses it right now.' }, { key: 'e', can: false, why: 'A program that runs names it.' }, { key: 'f', can: false, why: 'Another disk or folder is hung in there.' }, { key: 'g', can: false, why: 'The settings of the server name it, so something may need it.' }, { key: 'h', can: false, why: 'Who uses it could not be looked at, so it stays.' }] });
  assert.deepEqual(items.map((i) => i.advice.verdict), ['look', 'look', 'look', 'keep', 'keep', 'keep', 'look', 'look']);
  assert.match(items[0].advice.why, /^Nothing on the server uses it\. The last sign of use is from \d+ \w+ 20\d\d\.$/);
  assert.match(items[1].advice.why, /but it was opened or changed on/);
  assert.deepEqual([items[2].advice.lastUsedAt, items[3].advice.usedBy, trash], [null, ['node'], []]);
  // A press on one of them was refused, because somebody has used it: the time from before is no longer shown, or the next press would be refused for the same reason.
  fs.writeFileSync('hold', ''); changed(['a']);
  assert.deepEqual(adviseHome({ items: [{ key: 'a', can: true, why: null }, { key: 'b', can: true, why: null }] }).items.map((i) => !!i.advice.lastUsedAt), [false, true]);
  fs.rmSync('hold');
});

test('the whole answer has the rights, and the same fields as ever beside the new ones', async () => {
  const ids = ITEMS.map((i) => i.id);
  const state = (root) => fs.writeFileSync('state.json', JSON.stringify({ busy: null, root, bootsByItself: true, missing: [], processes: [], version: null, items: ids.map((id) => ({ id, can: true, why: null, bytes: 2 * MB })) }));
  state(false); found(Object.fromEntries(ids.map((id) => [id, says('fine')])));
  fs.writeFileSync('home.json', JSON.stringify({ items: [{ key: 'a', name: 'old', can: true, why: null }], trash: [] }));
  const first = await view(null);
  assert.deepEqual([first.supported, first.root, first.rights, first.advice.looking], [true, false, 'own', true]);
  assert.deepEqual(Object.keys(first.items[0]).sort(), ['advice', 'can', 'command', 'id', 'label', 'sizeBytes', 'why']);
  await ended();
  const then = await view(null);
  assert.deepEqual([then.advice.ids, then.advice.bytes], [ids, ids.length * 2 * MB]);
  assert.equal((await home()).items[0].advice.verdict, 'look');
});

test('whoever sees the end of a job gets nothing any more that was looked at before it', async () => {
  const line = (l) => `${JSON.stringify({ at: new Date().toISOString(), ...l })}\n`;
  const state = (busy, bytes) => fs.writeFileSync('state.json', JSON.stringify({ busy, root: true, bootsByItself: true, missing: [], processes: [], version: null, items: ITEMS.map((i) => ({ id: i.id, can: true, why: null, bytes })) }));
  const logs = async () => (await view(null)).items.find((i) => i.id === 'old-logs').sizeBytes;
  /** A page reads the lines of a cleaning, and somebody asks `meanwhile`. */
  async function cleaning(id, meanwhile) {
    const page = { said: '', writeHead() {}, once() {}, on() {}, end() { this.over = true; }, write(words) { this.said += words; } }, file = `data/care/${id}.jsonl`;
    state({ id }, 7 * MB);
    fs.writeFileSync(file, line({ step: 'start', say: 'Cleaning begins.', kind: 'clean', ids: ['old-logs'], by: 'script' }));
    const read = follow(id, 0, page);
    await sleep(600);
    await meanwhile();
    fs.appendFileSync(file, line({ end: 'done', freedBytes: 7 * MB, code: null, say: '7 MB got free.' }));
    await read;
    for (let i = 0; !page.over && i < 200; i += 1) await sleep(50);      // eslint-disable-line no-await-in-loop
    assert.match(page.said, /7 MB got free/);
  }
  found({});
  await cleaning('20270102T030405678Z-clean-0123abcd', () => {});      // so that nothing of the tests before is kept
  await cleaning('20270102T030406678Z-clean-0123abcd', async () => {
    assert.equal(await logs(), 7 * MB);
    state(null, 0);
    assert.equal(await logs(), 7 * MB);                     // kept: nobody knows yet that it has ended
  });
  assert.equal(await logs(), 0);
});
