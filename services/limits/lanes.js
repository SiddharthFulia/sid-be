// What a visitor orders here costs somebody something: time on the PC with the graphics card,
// a free allowance of another service, work or room of this server. So each address may order
// so many in a while. `all` is for everybody together, and only for what the PC and other services
// do: somebody with many addresses could shut the others out with it. The owner has no limit.
//
// The numbers are far above what one person does on the pages. They are for whoever sends
// orders without a page. What the AI helpers and the hosted pictures share: rateLimit.js in services/swarm.

import { HOUR, perVisitor } from './perVisitor.js';

const n = (number) => number.toLocaleString('en-US');

export const LANES = {
  // Made by the PC, one after the other. /ai-video/generate also wakes it with a message to the owner.
  video:        { most: 20, all: 120, minutes: HOUR, what: 'videos can be ordered' },
  picture:      { most: 40, all: 300, minutes: HOUR, what: 'pictures can be ordered' },
  lipsync:      { most: 15, all: 90,  minutes: HOUR, what: 'lip syncs can be ordered' },
  audio:        { most: 30, all: 200, minutes: HOUR, what: 'pieces of audio can be ordered' },
  model:        { most: 15, all: 90,  minutes: HOUR, what: '3D models can be ordered' },
  room:         { most: 10, all: 60,  minutes: HOUR, what: 'rooms can be looked at' },
  film:         { most: 20, all: 120, minutes: HOUR, what: 'films can be started' },
  download:     { most: 30, all: 150, minutes: HOUR, what: 'downloads can be ordered' },
  camera:       { most: 20, all: 120, minutes: HOUR, what: 'sessions can be opened' },
  cameraStart:  { most: 20, all: 120, minutes: HOUR, what: 'sessions can be started' },

  // Free allowances of others. Speech has 10 a minute and 50,000 characters a day for everybody (services/huggingface.js).
  speech:       { most: 20, minutes: 10, perDay: 60, what: 'texts can be spoken' },
  // In front of the 4 a minute and 20 a day of services/imageGen, which count only once the photo is read.
  photo:        { most: 40, all: 300, minutes: 10, what: 'photos can be changed' },
  listen:       { most: 60, all: 300, minutes: HOUR, what: 'recordings can be written down' },
  music:        { most: 10, all: 60,  minutes: HOUR, what: 'pieces of music can be made' },
  startPicture: { most: 40, all: 300, minutes: HOUR, what: 'pictures can be sent in' },

  // Work and room of this server: the free disk and one job at a time protect it (services/diskRoom.js), so there is no `all`.
  joinUpload:   { most: 40, minutes: HOUR, what: 'videos can be sent in' },
  join:         { most: 20, minutes: HOUR, what: 'films can be joined' },
  editUpload:   { most: 20, minutes: HOUR, what: 'videos can be added to the library' },
  edit:         { most: 20, minutes: HOUR, what: 'videos can be cut' },
  keep:         { most: 20, minutes: HOUR, what: 'videos can be added to the library' },
  tattoo:       { most: 5,  all: 12,  minutes: 1,    what: 'pictures can be read' },
  // The camera on /ai/vision sends up to ten pictures a second to find faces, and 150 a minute to name things.
  faces:        { most: 1200, all: 3000, minutes: 1, what: 'pictures can be read' },
  things:       { most: 300, all: 900, minutes: 1,   what: 'pictures can be read' },
  qr:           { most: 30, minutes: 10, what: 'links to QR codes can be made' },
  score:        { most: 60, minutes: 10, what: 'results can be sent in' },
};

/** The step of a route that counts. Behind maybeVault, or the owner is counted too. */
export function limitLane(lane) {
  const { most, all, minutes, perDay, what } = LANES[lane], say = (many) => `At most ${n(many)} ${what}`;
  const step = perVisitor({ name: `lane:${lane}`, most, all, minutes, what: say(most), ...(perDay && { perDay: { most: perDay, what: say(perDay) } }) });
  return Object.assign(step, { lane });
}

const TIMES = { 1: 'a minute', 10: 'in ten minutes', [HOUR]: 'an hour' };
/** The same in words, for the guide of the API. */
export const laneLimit = (lane) => {
  const { most, all, minutes, perDay } = LANES[lane];
  return `${n(most)} ${TIMES[minutes]}${perDay ? ` and ${n(perDay)} a day` : ''} for one address${all ? `, ${n(all)} for everybody together` : ''}; no limit for the owner`;
};
