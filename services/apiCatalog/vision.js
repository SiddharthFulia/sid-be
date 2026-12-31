// Faces, objects, words and tattoos in a picture, and the live camera (services/sentinel).
import { laneLimit } from '../limits/lanes.js';
import { PER_MINUTE } from '../../controllers/vision/index.js';
import { ASSIST, PAGES_WITH_PC } from './said.js';
import { entry } from './entry.js';

const VISION = '/ai/vision', CAMERA = '/ai/vision/sentinel', QR = '/qr';
const MAKER = 'Only the browser that made the session may do it, and the owner.';   // services/auth/madeBy.js
const PYTHON = 'The Python service on this server';
const image = ['image!:file'];
const most = ({ most: mine, all }) => `${mine} a minute for one visitor, ${all} for everybody together; 8 MB`;

const pictures = [
  { at: 'POST /api/gemini/vision', kind: 'ai/gemini', page: VISION, service: 'Groq. Gemini only if it is switched on for this server', limit: ASSIST, body: ['image!', 'prompt', 'model'], what: 'Answers a question about a picture.' },
  { at: 'POST /api/face-analyze', kind: 'face/analyze', page: VISION, service: `${PYTHON}, MediaPipe`, limit: laneLimit('faces'), body: ['image!'], what: 'Finds the faces in a picture and says for each one its mood, how open the eyes are and where it looks.' },
  { at: 'POST /api/detect-objects', kind: 'face/detect', page: VISION, service: `${PYTHON}, YOLO`, limit: laneLimit('things'), body: ['image!', 'threshold:number'], what: 'Names the things in a picture and says where each one is.' },
  { at: 'GET /api/face-health', kind: 'face/meta', page: VISION, service: PYTHON, what: 'Says whether the service that reads faces and objects in pictures is running.' },

  { at: 'POST /api/vision/deep-analyze', kind: 'vision/analyze', page: QR, service: PYTHON, limit: most(PER_MINUTE.deep), body: image, what: 'Describes a picture in full: a sentence about it, key words, faces, things, text in it, depth and colours.' },
  { at: 'POST /api/vision/extract-subject', kind: 'vision/extract', page: QR, service: PYTHON, limit: most(PER_MINUTE.extract), body: [...image, 'mode=auto'], what: 'Cuts the main thing out of a picture and gives it back without its background.' },
  { at: 'GET /api/vision/health', kind: 'vision/meta', service: PYTHON, what: 'Says whether the service that describes pictures and cuts things out of them is running. No page calls it.' },

  { at: 'POST /api/tattoo/analyze', kind: 'tattoo/analyze', page: QR, service: `${PYTHON}. Gemini only if that service fails and Gemini is switched on`, limit: `${laneLimit('tattoo')}; 8 MB`, body: image, what: 'Looks at a picture of a tattoo or a drawing, to make a QR code in its style. The same picture is answered from memory for a day.' },
  { at: 'GET /api/tattoo/health', kind: 'tattoo/meta', page: QR, what: 'Says which ways of reading a tattoo work right now.' },
];

const camera = [
  { at: 'POST /api/sentinel/sessions', page: CAMERA, limit: `${laneLimit('camera')}; live only for the owner, an uploaded video for everybody`, body: ['mode!=upload', 'preset=auto', 'budgetMs:number', 'detect:json'], what: 'Opens a session of the live camera, for a camera or for an uploaded video, and gives it an ID.' },
  { at: 'POST /api/sentinel/sessions/:id/upload-chunk', page: CAMERA, limit: '64 MB a piece, 2 GB a video', header: ['x-chunk-index!:number', 'x-total-chunks!:number', 'x-filename'], body: ['chunk!:file'], what: `Takes one piece of a video that is being uploaded for the live camera to watch. ${MAKER}` },
  { at: 'POST /api/sentinel/sessions/:id/start', page: CAMERA, service: 'The PC with the graphics card', limit: `${laneLimit('cameraStart')}; live only for the owner`, what: `Starts a session of the live camera. An uploaded video goes into the queue of the PC with the graphics card, a live one needs that PC to be switched on. Known faces are only looked for in sessions of the owner. ${MAKER}` },
  { at: 'POST /api/sentinel/sessions/:id/stop', page: CAMERA, what: `Ends a session of the live camera. ${MAKER}` },
  { at: 'GET /api/sentinel/sessions/:id', what: 'Says how a session of the live camera stands. No page calls it, only the PC with the graphics card, so that it does not hand in the same recording twice.' },
  { at: 'GET /api/sentinel/sessions/:id/video', what: 'Sends the video that was uploaded for the live camera. No page calls it, only the PC with the graphics card, which watches the video.' },
  { at: 'DELETE /api/sentinel/sessions/:id', what: `Removes a session of the live camera with its video and its recordings. No page calls it. ${MAKER}` },
  { at: 'GET /api/sentinel/recordings', page: CAMERA, query: ['limit:number=20', 'offset:number=0'], what: 'Lists the finished recordings of the live camera, the newest first. A browser gets the ones it made itself, the owner gets all of them.' },
  { at: 'GET /api/sentinel/recordings/:id', page: `${CAMERA}/r/:id`, what: 'Gives one recording of the live camera with everything that was seen in it. It opens for everybody who has its link, and says whether this browser made it.' },
  { at: 'DELETE /api/sentinel/recordings/:id', page: CAMERA, what: `Deletes a recording of the live camera. ${MAKER}` },
  { at: 'POST /api/sentinel/faces', page: CAMERA, who: 'vault', limit: '3 photos of 20 MB', body: ['name!', 'photos!:file'], what: 'Teaches the live camera a face, with a name and one to three photos.' },
  { at: 'GET /api/sentinel/faces', page: CAMERA, who: 'vault', what: 'Lists the faces that the live camera knows.' },
  { at: 'GET /api/sentinel/faces/photo/:file', page: CAMERA, keep: 86_400, what: 'Sends the photo of a face that the live camera knows, to the page and to the PC with the graphics card.' },
  { at: 'DELETE /api/sentinel/faces/:id', page: CAMERA, who: 'vault', what: 'Makes the live camera forget a face.' },
  { at: 'GET /api/sentinel/status', page: PAGES_WITH_PC, what: 'Says whether the PC with the graphics card is ready for the live camera.' },
  { at: 'PATCH /api/sentinel/worker/sessions/:id', who: 'worker', what: 'Takes from the PC with the graphics card how far a session of the live camera is, what was seen and where to find the recording.' },

  { at: 'SOCKET /ws/live-worker', who: 'worker', limit: 'one PC at a time', what: 'The open line between the live camera and the PC with the graphics card. Pictures go to the PC, and pictures with names and frames come back.' },
  { at: 'SOCKET /ws/live-client/:sid', page: CAMERA, limit: 'pictures are left out while 4 MB wait', what: 'The open line on which a page watches the live camera. Everybody who knows the ID of the session can look, but only the browser that made it and the owner can send commands.' },
  { at: 'SOCKET /ws/live-camera/:sid', page: CAMERA, who: 'vault', limit: 'pictures are left out while 4 MB wait', what: "The open line on which the owner's camera sends its pictures. The server only passes them on to the PC with the graphics card." },
].map((e) => ({ kind: e.at.startsWith('SOCKET') ? 'sentinel/line' : `sentinel/${/sentinel\/(?:worker\/)?(\w+)/.exec(e.at)[1]}`, ...e }));

export default [...pictures, ...camera].map(entry('vision'));
