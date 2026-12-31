// Nobody outside needs to know where files lie on this server, and the name of an
// uploaded one is its key: with it, anybody could put it into a film of their own.

import os from 'node:os';

const plain = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DISK = [process.cwd(), os.tmpdir()].flatMap((dir) => [dir, dir.replaceAll('\\', '/')]).map(plain).join('|');
const PATHS = new RegExp(`(?<![\\w.-])(?:${DISK})[\\\\/][^\\s'":]*`, 'gi');

export const withoutPaths = (text) => String(text).replace(PATHS, 'a clip');

/** A line of a job: nor the name of the PC that does it, nor the address of the photo it starts from. */
export const openLine = (text) => withoutPaths(text).replace(/(picked up by worker) .*/i, '$1').replace(/(i2v source:) http\S*/i, '$1 your picture');
