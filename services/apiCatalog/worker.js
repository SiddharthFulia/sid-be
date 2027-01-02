// The PC with the graphics card: how it gets its work and reports back. Its program is
// worker.py in another repository; routes/gpuWorker/index.js is the other end.
import { WORKER_FLOOR } from '../diskRoom.js';
import { entry } from './entry.js';

const GB = 1024 ** 3;
const done = 'where to find the finished file';
const lane = (part, name, a, { id = 'jobId', url = 'outputUrl!', where = done, says = ['message', 'step:number', 'total:number'] } = {}) => [
  { at: `POST /api/gpu-worker/${name}-progress`, part, body: [`${id}!`, ...says], what: `Says how far ${a} is, for the page that waits for it.` },
  { at: `POST /api/gpu-worker/${name}-complete`, part, body: [`${id}!`, url], what: `Says that ${a} is done and ${where}.` },
  { at: `POST /api/gpu-worker/${name}-failed`, part, body: [`${id}!`, 'error'], what: `Says that ${a} did not work out, and why.` },
];

export default [
  { at: 'POST /api/gpu-worker/register', part: 'lifecycle', body: ['workerId!', 'role', 'worker', 'holds', 'after:number'], what: 'Takes a sign of life from the PC with the graphics card. From it the site knows that the PC is switched on. A program that says what it holds gets back what it has lost.' },
  { at: 'GET /api/gpu-worker/next-job', part: 'lifecycle', query: ['workerId', 'role', 'worker', 'has'], what: 'Gives the PC with the graphics card the next video to make, for when the queue has nothing for it or cannot be reached. One it has already, and does not name in `has`, it gets once more.' },
  { at: 'POST /api/gpu-worker/claim', part: 'lifecycle', body: ['queue!', 'jobId!', 'worker!'], what: 'Asks whether an order out of the queue is still to be done, and gives it to one program only.' },
  { at: 'POST /api/gpu-worker/give-back', part: 'lifecycle', body: ['queue!', 'jobId!', 'worker!', 'attempt!:number'], what: 'Gives an order back that the PC has begun and can not end, so that it goes into its line again.' },

  { at: 'GET /api/gpu-worker/orders', part: 'lifecycle', query: ['after:number=0'], header: ['X-Watcher!', 'X-Role', 'X-Can', 'X-Watch', 'X-Ask:number'], limit: 'one open request; an order is given out once and is void after 60 seconds', what: 'Gives the PC with the graphics card what the owner pressed in the settings: start, stop or restart one of its six programs or the script they run in, and nothing else. It stays open for 25 seconds.' },
  { at: 'POST /api/gpu-worker/state', part: 'lifecycle', limit: '32 KB', header: ['X-Watcher!', 'X-Role', 'X-Can'], body: ['watcher:boolean', 'window', 'began:number', 'startsWithWindows:boolean', 'now:number', 'programs:array', 'card:object', 'log:array'], what: 'Takes what runs on the PC with the graphics card: kinds of work and steps, never what the work is about.' },
  { at: 'POST /api/gpu-worker/logs', part: 'lifecycle', limit: '64 KB, 4 a second, only while the owner looks', header: ['X-Watcher!', 'X-Role', 'X-Can'], body: ['watch!', 'i!:number', 'more:boolean', 'lines!:array', 'skipped:object'], what: 'Takes the lines the programs on the PC print, for the open page of the owner. They are not stored.' },

  ...lane('video', 'job', 'a video', { url: 'videoUrl!', says: ['message', 'step:number', 'totalSteps:number', 'estimatedSeconds:number', 'logLine'], where: `${done}. A language model writes a line about it, and a film goes on to its next shot` }),
  ...lane('image', 'image', 'a picture', { id: 'imageId', says: ['logLine', 'status'] }),
  ...lane('lipsync', 'lipsync', 'a lip sync', { says: ['logLine!'] }),
  ...lane('audio', 'audio', 'a piece of audio', { says: ['logLine!'], url: 'outputUrl', where: `${done}, or what was said in it` }),

  { at: 'GET /api/gpu-worker/mesh-job/:jobId', part: 'mesh', what: 'Gives the PC with the graphics card its order for a 3D model.' },
  ...lane('mesh', 'mesh', 'a 3D model', { url: 'glbUrl!' }),
  { at: 'POST /api/gpu-worker/mesh-complete-binary', part: 'mesh', limit: '512 MB', body: ['jobId!', 'glb!:file', 'elapsedMs:number'], what: 'Takes a finished 3D model itself into the database. The PC with the graphics card does not use it any more, because it puts the models into the picture store.' },

  { at: 'GET /api/gpu-worker/deepfake-job/:jobId', part: 'deepfake', what: 'Gives the PC with the graphics card its order for a swapped face or a copied voice.' },
  ...lane('deepfake', 'deepfake', 'a swapped face or a copied voice'),

  { at: 'GET /api/gpu-worker/yt-job/:jobId', part: 'ytdl', what: 'Gives the PC with the graphics card its order for a download from YouTube.' },
  { at: 'POST /api/gpu-worker/yt-progress', part: 'ytdl', body: ['jobId!', 'percent:number', 'message'], what: 'Says how far a YouTube download is, for the page that waits for it.' },
  { at: 'POST /api/gpu-worker/yt-complete/:jobId', part: 'ytdl', limit: `5 GB, and ${Math.round(WORKER_FLOOR / GB)} GB of the disk stays free`, body: ['file!:file', 'title', 'duration:number'], what: 'Brings a downloaded YouTube file to this server, where the visitor gets it.' },
  { at: 'POST /api/gpu-worker/yt-failed', part: 'ytdl', body: ['jobId!', 'error'], what: 'Says that a YouTube download did not work out, and why.' },

  ...lane('room', 'room', 'the video of a room', { url: 'mp4Url!', says: ['message'] }),
].map(({ part, ...e }) => entry('worker')({ who: 'worker', kind: `gpuWorker/${part}`, ...e }));
