// Nobody outside needs to know where files lie on this server, and the name of an
// uploaded one is its key: with it, anybody could put it into a film of their own.

import os from 'node:os';
import { plainError } from './plainError.js';

const plain = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DISK = [process.cwd(), os.tmpdir()].flatMap((dir) => [dir, dir.replaceAll('\\', '/')]).map(plain).join('|');
const PATHS = new RegExp(`(?<![\\w.-])(?:${DISK})[\\\\/][^\\s'":]*`, 'gi');

// A PC with Windows names its own files with a letter in front (C:\...).
const DRIVE = /(?<!\w)[a-z]:\\[^\s'":]*/gi;

export const withoutPaths = (text) => String(text).replace(PATHS, 'a clip').replace(DRIVE, 'a file');

/** A line of a job: nor the name of the PC that does it, nor the address of the photo it starts from. */
export const openLine = (text) => withoutPaths(text).replace(/(picked up by worker) .*/i, '$1').replace(/(i2v source:) http\S*/i, '$1 your picture');

/** A row for anybody who may see it: not which PC did it, and what went wrong in plain words. Old rows still hold both. */
export const openRow = (row) => ({
  ...row,
  ...('workerId' in row && { workerId: null }),
  ...(row.error && { error: openLine(plainError(row.error)) }),
});
