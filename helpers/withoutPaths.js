// Nobody outside needs to know where files lie on this server, and the name of an
// uploaded one is its key: with it, anybody could put it into a film of their own.

import os from 'node:os';

const plain = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DISK = [process.cwd(), os.tmpdir()].flatMap((dir) => [dir, dir.replaceAll('\\', '/')]).map(plain).join('|');
const PATHS = new RegExp(`(?<![\\w.-])(?:${DISK})[\\\\/][^\\s'":]*`, 'gi');

export const withoutPaths = (text) => String(text).replace(PATHS, 'a clip');
