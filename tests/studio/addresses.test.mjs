// An address a visitor writes down is opened later by the graphics card at home. It has to
// lead out into the web, and never to a machine beside it.
import { ask, make, vault, PHOTO, SOUND } from './stand.mjs';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import { getInflightJob } from '../../services/aiVideo/storage.js';
import { getImage } from '../../services/aiVideo/enhancedImageStore.js';
import { getLipsyncJob } from '../../services/aiVideo/lipsyncStore.js';
import { getMeshJob } from '../../services/aiVideo/meshStore.js';
import { getCinemaProject } from '../../services/aiVideo/cinemaStore.js';

// The names of the web, as this test knows them. A router's name is found by nobody outside.
const NAMES = { 'photos.example.com': '93.184.216.34', localhost: '127.0.0.1', 'inside.example.com': '192.168.1.1', 'half.example.com': ['93.184.216.34', '10.0.0.7'] };
let asked = [];
mock.method(dns, 'lookup', (name, options, done) => {
  asked.push(name);
  const found = NAMES[name];
  if (!found) return done(Object.assign(new Error(`getaddrinfo ENOTFOUND ${name}`), { code: 'ENOTFOUND' }));
  const all = [found].flat().map((address) => ({ address, family: 4 }));
  return options.all ? done(null, all) : done(null, all[0].address, 4);
});

const OUR = 'https://res.cloudinary.com/test/image/upload/v1/photo.jpg', WEB = 'https://photos.example.com/cat.jpg';
const HOME = ['http://192.168.1.1/', 'http://10.0.0.7/a.jpg', 'http://127.0.0.1/a.jpg', 'http://[::1]/a.jpg', 'http://[::ffff:192.168.1.1]/a.jpg', 'http://169.254.169.254/latest/meta-data', 'http://2130706433/', 'http://0x7f.1/',
  'http://localhost/a.jpg', 'http://inside.example.com/a.jpg', 'http://half.example.com/a.jpg', 'http://router.home/a.jpg', 'http://photos.example.com:8080/a.jpg', 'http://me:pass@photos.example.com/a.jpg', 'file:///etc/passwd', 'photo.jpg', ['http://192.168.1.1/'], { url: WEB }];

const project = () => make('/cinema', { masterPrompt: 'a walk home in the rain', shotCount: 2 });
const LANES = {
  video: { url: '/ai-video/generate', body: (imageUrl) => ({ prompt: 'a cat walks', provider: 'local', silentWake: true, imageUrl }), kept: async (d) => (await getInflightJob(d.jobId || d.videoId)).imageUrl },
  picture: { url: '/image-enhance', body: (imageUrl) => ({ prompt: 'a cat walks', engine: 'atelier', workflow: 'sdxl-polish', imageUrl }), kept: (d) => getImage(d.imageId).sourceUrl },
  portrait: { url: '/lipsync', body: (portraitUrl) => ({ audioDataUrl: SOUND, portraitUrl }), kept: (d) => getLipsyncJob(d.jobId).portraitUrl },
  voice: { url: '/lipsync', body: (audioUrl) => ({ audioUrl, portraitDataUrl: PHOTO }), kept: (d) => getLipsyncJob(d.jobId).audioUrl },
  model: { url: '/mesh/generate', body: (imageUrl) => ({ prompt: 'a cat', model: 'trellis', imageUrl }), kept: (d) => getMeshJob(d.jobId).imageUrl },
};

for (const [name, lane] of Object.entries(LANES)) test(`${name}: nothing inside a home network, uploads and pictures of the web as before`, async () => {
  for (const address of HOME) {
    if (name === 'model' && typeof address !== 'string') continue;   // left out there, as it always was
    const r = await ask('POST', lane.url, {}, lane.body(address));
    assert.equal(r.http, 400, `${name} takes ${JSON.stringify(address)}`); assert.match(r.message, /address|web|http|ports/i);
    assert.equal((await ask('POST', lane.url, vault, lane.body(address))).http, 400, 'nor from the owner');
  }
  assert.equal(await lane.kept(await make(lane.url, lane.body(WEB))), WEB);
  asked = [];
  assert.equal(await lane.kept(await make(lane.url, lane.body(` ${OUR} `))), OUR);
  assert.deepEqual(asked, [], 'what was uploaded is not looked up');
});

test('the first picture of a film: the same, and an empty one takes it away', async () => {
  const { projectId } = await project();
  const change = (heroImageUrl) => ask('PATCH', `/cinema/${projectId}`, {}, { heroImageUrl });
  assert.equal((await change(OUR)).http, 200); assert.equal(getCinemaProject(projectId).heroImageUrl, OUR);
  for (const address of HOME.filter((a) => typeof a === 'string')) assert.equal((await change(address)).http, 400, address);
  assert.equal(getCinemaProject(projectId).heroImageUrl, OUR, 'what was there stays');
  assert.equal((await change('')).http, 200); assert.equal(getCinemaProject(projectId).heroImageUrl, null);
});

test('without any address everything is made as before, in development and in production', async () => {
  const was = process.env.NODE_ENV;
  for (const mode of ['development', 'production']) {
    process.env.NODE_ENV = mode;
    await make('/image-enhance', { dataUrl: PHOTO, prompt: 'a cat walks', engine: 'atelier', workflow: 'sdxl-polish' });
    await make('/image-enhance', { prompt: 'a cat walks', engine: 'atelier', workflow: 'flux-schnell' });
    await make('/lipsync', { audioDataUrl: SOUND, portraitDataUrl: PHOTO });
    await make('/ai-video/generate', { prompt: 'a cat walks', provider: 'local', silentWake: true, imageUrl: '' });
    await make('/mesh/generate', { prompt: 'a cat', model: 'shap-e' });
  }
  process.env.NODE_ENV = was;
});
