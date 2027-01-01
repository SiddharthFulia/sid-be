// What a visitor reads when a recording was not written down. What the service itself said is only in the log.

import { inWords } from '../limits/perVisitor.js';

const OR_ELSE = 'use “My graphics card” on the audio page';
const minutes = (ms) => Math.ceil(ms / 60_000);

export class SpeechError extends Error {
  constructor(status, code, message, retryAfterMs) {
    super(message);
    this.name = 'SpeechError';
    Object.assign(this, { status, code, ...(retryAfterMs && { retryAfterMs }) });
  }
}

export const notSound = () => new SpeechError(400, 'NOT_SOUND', 'No sound could be read from that file. An MP3, WAV, M4A or MP4 works.');
export const tooLong = (seconds) => new SpeechError(400, 'TOO_LONG', `That recording is too long. ${seconds / 60} minutes is the most.`);
export const yourShare = (seconds, ms) => new SpeechError(429, 'RATE_LIMIT', `At most ${Math.round(seconds / 60)} minutes of sound can be written down in a day. Try again in ${inWords(minutes(ms))}.`, ms);

export const usedUp = (ms) => new SpeechError(429, 'USED_UP', `The free minutes for recordings are used up for now. Try again in ${inWords(minutes(ms))}, or ${OR_ELSE}.`, ms);
export const busy = () => new SpeechError(503, 'BUSY', `Recordings can't be written down at this moment. Try again in a minute, or ${OR_ELSE}.`, 60_000);
export const off = () => new SpeechError(503, 'OFF', `Recordings can't be written down here right now. Please ${OR_ELSE}.`);
export const noWords = () => new SpeechError(502, 'NO_WORDS', `No words came back for that recording. Try again, or ${OR_ELSE}.`);
