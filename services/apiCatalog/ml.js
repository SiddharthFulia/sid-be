// Machine learning: training on this server and on the PC with the graphics card. What each address takes and
// answers: services/ml/README.md.
import { entry } from './entry.js';
import { CARD, LIMITS, PIECES, SERVER } from '../ml/config.js';

const MB = 1024 * 1024, GB = 1024 * MB, MINUTE = 60_000, both = ({ guest, account }, as = (v) => v.toLocaleString('en')) => `${as(guest)} for a guest, ${as(account)} for an account`;
const PAGES = ['/ml/studio', '/ml/:slug'], CALLS = `${LIMITS.callsPerMinute.guest} a minute`, PACK = `${LIMITS.packBytes / MB} MB and ${LIMITS.rows.toLocaleString('en')} rows at once`;
const RUNS = `${LIMITS.runsPerMinute.guest} a minute; a day ${both(LIMITS.runsPerDay)}, with ${both(LIMITS.serverSeconds, (s) => s / 60)} minutes of work on the server and ${both(LIMITS.gpuSeconds, (s) => s / 60)} on the graphics card`;
const ROOM = `all a browser or an account keeps: ${both(LIMITS.bytes, (b) => `${b / MB} MB`)}`, KEPT = `${both(LIMITS.keepDays)} days after the last use`;

const open = [
  { at: 'GET /api/ml/status', kind: 'ml/status', page: ['/ml', ...PAGES], limit: CALLS,
    what: 'Says whether the server and the graphics card can train something right now, how many runs wait for each, and how much a visitor has left for today.' },
  { at: 'GET /api/ml/sets', kind: 'ml/status', page: PAGES, keep: 3600,
    what: 'Lists the sample data sets that the server can make by itself, with their sizes.' },
  { at: 'GET /api/ml/live', kind: 'ml/status', page: ['/ml', ...PAGES], limit: `${LIMITS.streams.guest} open at once`,
    what: 'Tells live how full the places for training are and how the own runs stand, once a second at most and only what changed.' },
];
const runs = [
  { at: 'POST /api/ml/runs', limit: `${RUNS}; ${PACK}`, body: ['model!=linear-regression', 'where!=server', 'params:object', 'way', 'seed:number', 'data:object'],
    what: 'Orders the training of a model on the server or on the graphics card, with a sample data set, a saved one, rows that come along, or a large file that follows in pieces.' },
  { at: 'GET /api/ml/runs', limit: `${LIMITS.pageMost} on one page`, query: ['model', 'dataset', 'after', 'limit:number=20'],
    what: 'Lists the runs of this browser or account, the newest first.' },
  { at: 'GET /api/ml/runs/compare', limit: `${LIMITS.compare} runs at once`, query: ['ids!'], example: '/api/ml/runs/compare?ids=',
    what: 'Gives up to six runs of this browser or account side by side with their curves and scores.' },
  { at: 'GET /api/ml/runs/:id', limit: CALLS,
    what: 'Gives one run with its settings, curves and scores.' },
  { at: 'PATCH /api/ml/runs/:id', limit: CALLS, body: ['name!'],
    what: 'Gives a run a name.' },
  { at: 'DELETE /api/ml/runs/:id', limit: CALLS,
    what: 'Deletes a run with everything that was kept of it, and ends it first if it still works.' },
  { at: 'GET /api/ml/runs/:id/events', limit: `${LIMITS.streams.guest} open at once`, query: ['after:number=0'],
    what: 'Tells live how a run is going: its place in the line, its curves, its pictures and its end. After a break it goes on where it was.' },
  { at: 'POST /api/ml/runs/:id/stop', limit: CALLS,
    what: 'Ends a run within a second and keeps what was learned up to then.' },
  { at: 'POST /api/ml/runs/:id/pause', limit: `${both(LIMITS.paused)} paused runs; ${PIECES.pausedMs / 86_400_000} days`,
    what: 'Pauses the training on a large file, with everything it has learned.' },
  { at: 'POST /api/ml/runs/:id/resume', limit: CALLS, body: ['print:object'],
    what: 'Puts a paused training back into the line, when the same file is there again.' },
  { at: 'POST /api/ml/runs/:id/move', limit: CALLS, body: ['where!=server'],
    what: 'Takes a run that still waits to the other place, for example to the server when the graphics card is off.' },
  { at: 'PUT /api/ml/runs/:id/pieces/:pass/:part', limit: `${PIECES.bytes / MB} MB for a piece, ${PIECES.windowBytes / MB} MB on the server at once; a day ${both(LIMITS.pieceBytes, (b) => `${b / GB} GB`)}`, header: ['X-Piece-Sum'],
    what: 'Takes one piece of a large file that is being trained on. Each piece is thrown away as soon as it was used.' },
  { at: 'GET /api/ml/runs/:id/model', limit: CALLS,
    what: 'Gives the trained model of a run, so that the page can go on with it.' },
].map((e) => ({ kind: 'ml/runs', ...e }));
const mine = [
  { at: 'GET /api/ml/mine', limit: CALLS,
    what: 'Counts what this browser or account has here: data sets, runs, models and their size.' },
  { at: 'DELETE /api/ml/mine', limit: CALLS, body: ['sure!:boolean'],
    what: 'Deletes all data sets, runs and models of this browser or account at once. Runs that still work are ended first.' },
].map((e) => ({ kind: 'ml/runs', ...e }));
const models = [
  { at: 'GET /api/ml/models', limit: `${both(LIMITS.models)} models`, query: ['model', 'after', 'limit:number=20'],
    what: 'Lists the trained models of this browser or account.' },
  { at: 'GET /api/ml/models/:id', limit: `${LIMITS.stateBytes / MB} MB`,
    what: 'Gives a trained model with the settings and columns it was trained with.' },
  { at: 'PATCH /api/ml/models/:id', limit: CALLS, body: ['name!'],
    what: 'Gives a trained model a name.' },
  { at: 'DELETE /api/ml/models/:id', limit: CALLS,
    what: 'Deletes a trained model. Its run stays.' },
].map((e) => ({ kind: 'ml/models', ...e }));
const datasets = [
  { at: 'POST /api/ml/datasets', limit: `${both(LIMITS.datasets)} data sets, ${PACK}; ${ROOM}; kept ${KEPT}`,
    what: 'Saves a table of numbers of a visitor, for this browser or account alone.' },
  { at: 'GET /api/ml/datasets', limit: `${LIMITS.pageMost} on one page`, query: ['after', 'limit:number=20'],
    what: 'Lists the saved data sets of this browser or account.' },
  { at: 'GET /api/ml/datasets/:id', limit: CALLS,
    what: 'Gives the columns of a saved data set and how it is prepared.' },
  { at: 'GET /api/ml/datasets/:id/rows', limit: CALLS,
    what: 'Gives all rows of a saved data set to the browser or account that saved it.' },
  { at: 'PATCH /api/ml/datasets/:id', limit: CALLS, body: ['name', 'recipe:object'],
    what: 'Changes the name of a saved data set or how it is prepared.' },
  { at: 'DELETE /api/ml/datasets/:id', limit: CALLS,
    what: 'Deletes a saved data set with every run that used it.' },
].map((e) => ({ kind: 'ml/datasets', ...e }));

// The rows of a visitor only go to the PC while their run works there.
const pc = [
  { at: 'POST /api/gpu-worker/ml-beat', body: ['workerId!', 'temperature:number', 'memoryFree:number', 'memoryTotal:number', 'busy', 'waits', 'slots:number', 'running:array', 'models:array'],
    what: 'Takes a sign of life from the training on the PC with the graphics card: temperature, free memory, what it is at work on and what else it is doing.' },
  { at: 'GET /api/gpu-worker/ml-next', query: ['workerId'],
    what: 'Gives the PC with the graphics card the next training, for when the queue has nothing for it or cannot be reached.' },
  { at: 'GET /api/gpu-worker/ml-job/:runId', query: ['workerId'], limit: `${CARD.packBytes / MB} MB`,
    what: 'Gives the PC with the graphics card its order for a training, with the numbers.' },
  { at: 'GET /api/gpu-worker/ml-piece/:runId/:pass/:part', query: ['workerId'], limit: `${PIECES.bytes / MB} MB`,
    what: 'Gives the PC with the graphics card the next piece of a large file, and waits for it up to ten seconds.' },
  { at: 'POST /api/gpu-worker/ml-progress', body: ['runId!', 'step:number', 'of:number', 'points:array', 'views:object', 'temperature:number'],
    what: 'Says how far a training on the graphics card is, and hears whether it should stop or give back its place.' },
  { at: 'POST /api/gpu-worker/ml-keep', body: ['runId!', 'keep!:object', 'release:boolean', 'why'], limit: `${LIMITS.workerJson / MB} MB as JSON, ${LIMITS.keepBytes / MB} MB as bytes`,
    what: 'Keeps what a training on a large file has learned up to now, so that it can go on after a break.' },
  { at: 'POST /api/gpu-worker/ml-complete', body: ['runId!', 'attempt:number', 'result!:object', 'state:object'], limit: `${LIMITS.workerJson / MB} MB as JSON, a model of ${LIMITS.stateBytes / MB} MB as bytes`,
    what: 'Takes the scores and the model of a finished training from the PC with the graphics card.' },
  { at: 'POST /api/gpu-worker/ml-stopped', body: ['runId!', 'result:object', 'state:object'],
    what: 'Takes what a training had learned when it was stopped on the graphics card.' },
  { at: 'POST /api/gpu-worker/ml-failed', body: ['runId!', 'code', 'message'],
    what: 'Says that a training on the graphics card did not work out, and why.' },
].map((e) => ({ kind: 'gpuWorker/ml', who: 'worker', ...e }));

const LIST = 'up to 100 on one page', owner = [
  { at: 'GET /api/admin/ml', query: ['days:number=30'],
    what: 'Counts the trainings of the last days by model and place, with their times, memory and temperature, and says how full the room for them is. Nothing of a single visitor.' },
  { at: 'GET /api/admin/ml/live', limit: '20 pages at once, an hour each',
    what: 'Keeps a line open and says once a second who is training with what on the server and on the graphics card, who waits, how warm the card is and what went wrong last.' },
  { at: 'GET /api/admin/ml/runs', limit: LIST, query: ['status', 'where', 'model', 'person', 'order=new', 'after', 'limit:number=30'],
    what: 'Lists the trainings of all visitors for the owner: name, model, size, time, state and whose it is, without data, settings or results.' },
  { at: 'GET /api/admin/ml/datasets', limit: LIST, query: ['person', 'order=new', 'after', 'limit:number=30'],
    what: 'Lists the saved tables of all visitors for the owner: name, size, time and whose it is, without a row or the name of a column.' },
  { at: 'GET /api/admin/ml/models', limit: LIST, query: ['model', 'person', 'order=new', 'after', 'limit:number=30'],
    what: 'Lists the trained models of all visitors for the owner: name, kind, size, time and whose it is, without what was learned.' },
  { at: 'GET /api/admin/ml/people', limit: LIST, query: ['who', 'order=big', 'after', 'limit:number=30'],
    what: 'Lists who has trained something and how much room that takes: accounts by their name, everybody else as a guest.' },
  { at: 'GET /api/admin/ml/log', limit: 'the last 12',
    what: 'Lists what the owner stopped, deleted or closed in the machine learning section: when, what kind and how many, without names.' },
  { at: 'POST /api/admin/ml/search', limit: LIST, body: ['kind!=runs', 'q', 'ids:array', 'status', 'where', 'model', 'person', 'who', 'order', 'after', 'limit:number'],
    what: 'Finds trainings, saved tables, trained models or people by the beginning of a name, which travels in the body so that no name gets into a log.' },
  { at: 'POST /api/admin/ml/delete', limit: '200 at once', body: ['kind!=runs', 'ids!:array'],
    what: 'Deletes many trainings, saved tables, trained models or everything of many people at once, and says what went with them.' },
  { at: 'POST /api/admin/ml/places/:where', example: '/api/admin/ml/places/gpu', body: ['on!:boolean', 'why'],
    what: 'Closes the server or the graphics card for new trainings, or opens it again. Whoever is training goes on to the end.' },
  { at: 'POST /api/admin/ml/runs/:id/stop',
    what: 'Ends the training of any visitor. What it has learned up to then stays theirs.' },
  { at: 'DELETE /api/admin/ml/runs/:id',
    what: 'Deletes a training of any visitor with its model, and ends it first when it is at work.' },
  { at: 'DELETE /api/admin/ml/datasets/:id',
    what: 'Deletes a saved table of any visitor with every training on it.' },
  { at: 'DELETE /api/admin/ml/models/:id',
    what: 'Deletes a trained model of any visitor. The training it came from stays.' },
  { at: 'DELETE /api/admin/ml/people/:no',
    what: 'Deletes everything one visitor has in the machine learning section. The account itself stays.' },
].map((e) => ({ kind: 'admin/ml', page: '/settings', who: 'vault', ...e }));

export default [
  ...[...open, ...runs, ...mine, ...models, ...datasets].map((e) => entry('ml')({ page: PAGES, header: ['X-Client-Key'], ...e })),
  ...pc.map(entry('worker')),
  ...owner.map(entry('owner')),
];
/** For the section's own text. */
export const ABOUT = `Training a model on the server, one or two at a time, each in a small process of its own with at most ${SERVER.memoryBytes / MB} MB and ${SERVER.runMs / MINUTE} minutes, or on the PC with the graphics card. What a visitor sends and trains belongs to their browser or account alone.`;
