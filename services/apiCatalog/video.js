// Videos made by AI, lip sync, short films, joining clips, and the libraries of finished ones.
import { laneLimit } from '../limits/lanes.js';
import { ASSIST, FFMPEG, GROQ, LIST_OF_OWNER, PAGES_WITH_PC, PC_AND_STORE, PRIVATE, PRIVATE_ONE, STORE, UPLOADS } from './said.js';
import { entry } from './entry.js';

const VIDEO = '/ai/video', FILM = '/ai/video/cinema/:id', RENDER = '/ai/video/cinema/render/:renderId';
const REAL = '/ai/video/realism', REAL_JOB = '/ai/video/realism/job/:jobId', REAL_LIB = '/ai/video/realism/library';
const LIPS = '/ai/video/lipsync', LIBRARY = '/ai/video/edit/library', FAKE = '/deepfake';
const lib = { page: VIDEO, who: 'vault' };
const MAKER = 'Only the browser that planned the film may do it, and the owner.';   // services/auth/madeBy.js

const videos = [
  { at: 'POST /api/ai-video/generate', kind: 'aiVideo/generate', page: [VIDEO, REAL, RENDER], service: 'The PC with the graphics card, or a cloud service for videos (ZSky); the picture store (Cloudinary) keeps the files', limit: `${laneLimit('video')}; adult descriptions only for the owner`,
    body: ['prompt!', 'provider=zsky', 'model', 'duration:number=5', 'resolution=720p', 'aspectRatio=9:16', 'steps:number', 'style', 'audio:boolean', 'imageUrl', 'withMusic:boolean', 'musicPrompt', 'seed:number', 'negativePrompt'],
    what: 'Orders a video. A cloud service makes it while the page waits, or it goes into the queue of the PC with the graphics card. If that PC is off, the owner gets a message to switch it on.' },
  { at: 'GET /api/ai-video/status/:jobId', kind: 'aiVideo/status', page: [VIDEO, '/ai/video/:id', RENDER, REAL, REAL_JOB, REAL_LIB], what: `Says how far a video is, and where to find the finished one. The picture it starts from is only told to the owner. ${PRIVATE_ONE} The PC with the graphics card reads its orders here too.` },
  { at: 'GET /api/ai-video/today', kind: 'aiVideo/list', page: VIDEO, what: 'Gives the newest finished video, for the top of the video page.' },
  { at: 'GET /api/ai-video/list', kind: 'aiVideo/list', page: VIDEO, limit: '50 in one answer', query: ['page:number=1', 'limit:number=12', 'provider', 'inflight'], example: '/api/ai-video/list?limit=12', what: `Lists the finished videos of all visitors, the newest first. ${PRIVATE}` },
  { at: 'GET /api/ai-video/jobs', kind: 'aiVideo/queue', page: VIDEO, limit: '100 in one answer', query: ['status', 'page:number=1', 'limit:number=24'], example: '/api/ai-video/jobs?limit=24', what: `Lists the orders for videos that wait, run, are done or have failed, and counts them. ${PRIVATE}` },
  { at: 'GET /api/ai-video/providers', kind: 'aiVideo/meta',
    page: PAGES_WITH_PC,
    what: 'Says which ways of making videos work right now and whether the PC with the graphics card is there. The pages with work for that PC show it.' },
  { at: 'POST /api/ai-video/upload-image', kind: 'aiVideo/upload', page: [VIDEO, '/ai/3d', REAL], service: STORE, limit: laneLimit('startPicture'), body: ['dataUrl!'], what: 'Takes the picture that a video or a 3D model starts from, and gives its address.' },
  { at: 'DELETE /api/ai-video/:videoId', kind: 'aiVideo/library', ...lib, what: 'Deletes one video made by AI.' },
  { at: 'POST /api/ai-video/bulk', kind: 'aiVideo/bulk', ...lib, limit: '100 at once', body: ['action!=make-public', 'ids!:array'], what: 'Deletes the picked videos made by AI, makes them private or shows them to everybody.' },
];

const lips = [
  { at: 'POST /api/lipsync', page: LIPS, service: PC_AND_STORE, limit: laneLimit('lipsync'), body: ['audioDataUrl', 'audioUrl', 'portraitDataUrl', 'portraitUrl', 'model=latentsync'], what: 'Orders a video in which a face speaks a recording. It needs a recording and a portrait, each sent along or as an address.' },
  { at: 'GET /api/lipsync/status/:jobId', page: [LIPS, `${LIPS}/:id`], what: `Says how far a lip sync is, and where to find the finished video. ${UPLOADS} The PC with the graphics card reads its orders here too.` },
  { at: 'GET /api/lipsync/list', page: LIPS, limit: '100 in one answer', query: ['status', 'page:number=1', 'limit:number=24'], example: '/api/lipsync/list?limit=24', what: `Lists the lip syncs of all visitors, the newest first. ${LIST_OF_OWNER}` },
  { at: 'DELETE /api/lipsync/:jobId', who: 'vault', what: 'Deletes one lip sync. No page calls it, because the lip sync page deletes several at once.' },
  { at: 'POST /api/lipsync/bulk', page: LIPS, who: 'vault', limit: '100 at once', body: ['action!=delete', 'ids!:array'], what: 'Deletes the picked lip syncs.' },
].map((e) => ({ kind: 'studio/lipsync', ...e }));

const films = [
  { at: 'POST /api/cinema', page: VIDEO, service: GROQ, limit: `${ASSIST}; 2 to 12 shots`, body: ['masterPrompt!', 'shotCount:number=4', 'durationPerShot:number=5', 'aspectRatio', 'resolution'], what: 'Plans a short film: turns an idea into shots, each with its own description. Nothing is filmed yet.' },
  { at: 'GET /api/cinema/status/:projectId', page: [VIDEO, FILM], what: `Gives one planned film with its shots, and says whether this browser may change it. ${PRIVATE_ONE}` },
  { at: 'GET /api/cinema/list', page: VIDEO, query: ['page:number=1', 'limit:number=24'], example: '/api/cinema/list?limit=24', limit: '100 in one answer', what: `Lists the planned films of all visitors, the newest first. ${LIST_OF_OWNER}` },
  { at: 'PATCH /api/cinema/:projectId', page: VIDEO, body: ['shotPrompts:array', 'shotModels:array', 'shotMusic:array', 'heroImageUrl', 'continuityBible:json', 'lockedSeed:number', 'motionStrength:number'], what: `Saves the changed shots and settings of a planned film. ${MAKER}` },
  { at: 'DELETE /api/cinema/:projectId', who: 'vault', what: 'Deletes a planned film. No page calls it, because the video page deletes several at once.' },
  { at: 'POST /api/cinema/bulk', page: VIDEO, who: 'vault', limit: '100 at once', body: ['action!=delete', 'ids!:array'], what: 'Deletes the picked planned films.' },
  { at: 'POST /api/cinema/:projectId/shots/:shotIndex/review', page: VIDEO, service: GROQ, limit: ASSIST, body: ['currentPrompt', 'engine=groq', 'model'], what: 'Has a language model judge the description of one shot of a film and suggest a better one.' },
  { at: 'POST /api/cinema/:projectId/shots/:shotIndex/fix-action', page: VIDEO, service: GROQ, limit: ASSIST, body: ['engine=groq', 'model'], what: 'Has a language model rewrite what happens in one shot of a film, so that it can be filmed in one go.' },
  { at: 'POST /api/cinema/:projectId/render', page: VIDEO, limit: laneLimit('film'), body: ['provider', 'optimizedMode', 'beastModel'], what: `Begins to make a planned film. From here on the shots are made one after the other and joined at the end. ${MAKER}` },
  { at: 'GET /api/cinema/renders', page: [VIDEO, FILM], query: ['projectId', 'status', 'page:number=1', 'pageSize:number=24'], example: '/api/cinema/renders?pageSize=24', what: 'Lists the films that are being made, are done or have failed. Whoever has the ID of a planned film sees what was made from it; the list of all films is only for the owner and empty for everybody else.' },
  { at: 'GET /api/cinema/render/:renderId', page: RENDER, what: `Says how far a film is, shot by shot, and where the finished one is. Whoever has the ID, from a link for example, sees and loads the film. ${PRIVATE_ONE}` },
  { at: 'GET /api/cinema/render/:renderId/logs', page: [FILM, RENDER], query: ['since:number', 'limit:number'], what: 'Gives the notes the server writes while it makes a film, or only the newest ones. Those of a private film only open for the owner.' },
  { at: 'PATCH /api/cinema/render/:renderId', page: RENDER, body: ['status', 'phase', 'currentShotIndex:number', 'shotJobIds:array', 'combineJobId', 'finalDownloadHref', 'error'], what: `Notes how far a film is. The page does it when it orders the first shot. ${MAKER}` },
  { at: 'POST /api/cinema/render/:renderId/resume', page: RENDER, limit: laneLimit('film'), what: `Goes on with a film that stopped, after the last shot that was finished. ${MAKER}` },
  { at: 'POST /api/cinema/render/:renderId/cancel', page: [VIDEO, RENDER], what: `Stops a film that is being made: the shot in work still finishes, and no new one is ordered. ${MAKER}` },
  { at: 'DELETE /api/cinema/render/:renderId', page: VIDEO, who: 'vault', what: 'Deletes a film.' },
  { at: 'GET /api/cinema/disk-stats', page: VIDEO, what: 'Says how much room the finished films take on the server. Only the owner gets the figures, everybody else gets zero.' },
].map((e) => ({ kind: 'studio/cinema', ...e }));

const joined = [
  { at: 'POST /api/combine', kind: 'combine/concat', page: VIDEO, service: FFMPEG, limit: `${laneLimit('join')}; 2 to 12 videos`, body: ['sources!:array', 'title'], what: 'Joins several videos into one. The answer gives the ID that opens it.' },
  { at: 'POST /api/combine/upload', kind: 'combine/upload', page: VIDEO, limit: `${laneLimit('joinUpload')}; 500 MB`, body: ['file!:file'], what: 'Takes a video of your own that will be joined with others.' },
  { at: 'POST /api/combine/:id/again', kind: 'combine/concat', page: VIDEO, service: FFMPEG, limit: laneLimit('join'), what: 'Joins the videos of a film once more that did not work out, under the same ID.' },
  { at: 'GET /api/combine/list', kind: 'combine/list', page: VIDEO, query: ['visibility', 'status', 'page:number=1', 'pageSize:number=20'], what: `Lists the joined videos. ${LIST_OF_OWNER}` },
  { at: 'GET /api/combine/status/:id', kind: 'combine/status', page: RENDER, what: `Says how far the joining of several videos is. ${PRIVATE_ONE}` },
  { at: 'GET /api/combine/file/:id', kind: 'combine/stream', page: [VIDEO, RENDER], what: `Sends a joined video, for playing and for saving. ${PRIVATE_ONE}` },
  { at: 'DELETE /api/combine/:id', kind: 'combine/library', ...lib, what: 'Deletes a joined video.' },
];

const faces = [
  { at: 'POST /api/deepfake/generate', kind: 'deepfake/generate', service: PC_AND_STORE, limit: '2,000 letters', body: ['kind!=face-swap', 'sourceFaceDataUrl', 'targetImageDataUrl', 'referenceAudioDataUrl', 'melodyAudioDataUrl', 'prompt', 'language'], what: 'Orders a swapped face or a copied voice.' },
  { at: 'GET /api/deepfake/status/:jobId', kind: 'deepfake/status', what: 'Says how far a swapped face or a copied voice is, and where to find the finished file.' },
  { at: 'GET /api/deepfake/list', kind: 'deepfake/list', what: 'Lists the orders for swapped faces and copied voices.' },
].map((e) => ({ page: FAKE, who: 'vault', ...e }));

const jobs = [
  { at: 'GET /api/job-logs/:lane/:jobId', kind: 'tools/logs', page: [VIDEO, RENDER, '/ai/image', '/ai/3d', FAKE], limit: '500 lines in one answer', query: ['since:number', 'limit:number=80'], example: '/api/job-logs/video/abc',
    what: 'Gives the notes a job writes while it works, for videos, pictures, lip sync, audio, 3D models and joined videos. Notes on a picture are only for the browser that ordered it and for the owner; those of private things and of swapped faces and voices only for the owner.' },
];

const library = [
  { at: 'POST /api/edit/upload', kind: 'edit/upload', limit: `${laneLimit('editUpload')}; 500 MB; MP4, WebM, MOV or MKV`, body: ['video!:file', 'title'], what: 'Puts a video of your own into the video library. It is private if the owner sends it.' },
  { at: 'POST /api/edit/process', kind: 'edit/process', page: null, service: FFMPEG, limit: `${laneLimit('edit')}; 20 clips`, body: ['clips!:file', 'music:file', 'segments:json', 'title', 'aspectRatio', 'quality', 'fps', 'musicVolume:number'], what: 'Cuts, crops and mixes clips and music into one video. No page calls it any more, because the video editor has its own way.' },
  { at: 'GET /api/edit/list', kind: 'edit/list', what: `Lists the videos of the video library. ${LIST_OF_OWNER}` },
  { at: 'GET /api/edit/file/:name', kind: 'edit/stream', what: `Sends one video of the video library. ${PRIVATE_ONE}` },
  { at: 'GET /api/edit/poster/:name', kind: 'edit/stream', service: FFMPEG, what: `Gives a still picture of a video in the video library, made when somebody asks for it the first time. ${PRIVATE_ONE}` },
  { at: 'DELETE /api/edit/:id', kind: 'edit/library', who: 'vault', what: 'Deletes one video of the video library.' },
  { at: 'POST /api/edit/bulk-delete', kind: 'edit/bulk', who: 'vault', body: ['ids!:array'], what: 'Deletes the picked videos of the video library.' },
].map((e) => ({ page: LIBRARY, ...e }));

const real = [
  { at: 'POST /api/realism/enrich-prompt', kind: 'realism/enrich', page: REAL, service: GROQ, limit: `${ASSIST}; the first 5,000 characters count`, body: ['base!', 'lens', 'lighting', 'grain', 'tone', 'motion'], what: 'Adds lens, light and movement to a description, so that the video looks filmed. If the language model is away, the server puts the words together itself.' },
  { at: 'GET /api/realism/presets', kind: 'realism/meta', page: REAL, what: 'Gives the lists of lenses, lights and looks to choose from.' },
  { at: 'POST /api/realism/save-from-url', kind: 'realism/save', page: REAL, limit: `${laneLimit('keep')}; 300 MB`, body: ['url!', 'title', 'model'], what: 'Fetches a finished realistic video onto this server, so that it stays.' },
  { at: 'GET /api/realism/list', kind: 'realism/list', page: REAL_LIB, what: `Lists the saved realistic videos. ${LIST_OF_OWNER}` },
  { at: 'GET /api/realism/file/:name', kind: 'realism/stream', page: REAL_LIB, what: `Sends one saved realistic video. ${PRIVATE_ONE}` },
  { at: 'GET /api/realism/poster/:name', kind: 'realism/stream', page: REAL_LIB, service: FFMPEG, what: `Gives a still picture of a saved realistic video, made when somebody asks for it the first time. ${PRIVATE_ONE}` },
  { at: 'DELETE /api/realism/:id', kind: 'realism/library', page: REAL_LIB, who: 'vault', what: 'Deletes one saved realistic video.' },
];

export default [...videos, ...lips, ...films, ...joined, ...faces, ...jobs, ...library, ...real].map(entry('video'));
