// Uploads that multer writes to the disk, as long as the disk has room for them.
//
//   const upload = multer({ storage: roomStorage({ destination, filename }), limits });
//   router.post('/x', withRoom(upload.single('file'), { maxBytes }), handler);
//   filename: (req, file, cb) => cb(null, `${randomUUID()}${endingOf(file.originalname, '.mp4')}`)

import fs from 'fs';
import path from 'path';
import { callbackify } from 'util';
import logger from '../helpers/logger.js';
import { halfOf } from '../helpers/half.js';
import { drain, refuse } from '../helpers/refuse.js';
import { NoRoom, assertRoom, holdRoom } from '../services/diskRoom.js';

const MB = 1024 * 1024;

/** The ending of a visitor's file, for the name that it gets here. Anything can stand in a name, so only a plain ending is taken over. */
export const endingOf = (name, or = '') => { const ending = path.extname(String(name ?? '')).toLowerCase(); return /^\.[a-z0-9]{1,8}$/.test(ending) ? ending : or; };

/** For `cb` of multer, when a file is of a kind that isn't taken. The visitor reads these words (errorHandler.js). */
export const wrongKind = (words) => Object.assign(new Error(words), { status: 415, friendly: true });

const save = callbackify(async (stream, target, room) => {
  // Under a name of its own until it is complete, so a file that is there already stays whole.
  const draft = halfOf(target);
  const file = await fs.promises.open(draft, 'wx');
  try {
    let size = 0;
    // Left open when this stops early: multer reads the rest of the request itself.
    for await (const part of stream.iterator({ destroyOnReturn: false })) {
      room?.wrote(part.length);
      await file.appendFile(part);
      size += part.length;
    }
    await file.close();
    await fs.promises.rename(draft, target);
    return size;
  } catch (err) {
    await file.close().catch(() => {});
    await fs.promises.rm(draft, { force: true });
    throw err;
  }
});

/** Like multer.diskStorage, but it stops when the room runs out, and what is refused or cut off is removed. */
export const roomStorage = ({ destination, filename }) => ({
  _handleFile(req, file, done) {
    destination(req, file, (noFolder, folder) => (noFolder ? done(noFolder) : filename(req, file, (noName, name) => {
      if (noName) return done(noName);
      const target = path.join(folder, name);
      save(file.stream, target, req.room, (err, size) => (err ? done(err) : done(null, { destination: folder, filename: name, path: target, size })));
    })));
  },
  _removeFile: (_req, file, done) => fs.unlink(file.path, done),
});

/**
 * Lets an upload in when there is room for what it announces, and holds that room
 * until the answer is out. `copies`: how often the files will lie on the disk.
 * `refused` hears of a file that found no room. The answer waits for what it does, so that what it removes is gone by then.
 */
export const withRoom = (receive, { maxBytes = Infinity, copies = 1, floor, message, refused } = {}) => (req, res, next) => {
  const no = async (status, code, words) => {
    logger.warn(`[uploads] ${req.method} ${req.originalUrl} refused: ${code}`);
    await drain(req);
    refuse(res, status, code, words);
  };
  const stop = async (err) => {
    if (err?.code === 'ENOSPC') err = new NoRoom(message);
    if (err instanceof NoRoom) {
      try { await refused?.(req, err); } catch (e) { logger.warn(`[uploads] after a refused file: ${e.message}`); }
      return no(err.status, err.code, err.message);
    }
    if (err?.code === 'LIMIT_FILE_SIZE' && maxBytes < Infinity) return no(413, 'TOO_LARGE', `That file is too large. The limit is ${Math.round(maxBytes / MB)} MB.`);
    return next(err);
  };
  const announced = Number(req.headers['content-length']) || 0;
  if (announced > maxBytes + MB) return stop({ code: 'LIMIT_FILE_SIZE' });   // the form around the file takes a little too
  try { req.room = holdRoom(announced * copies, { floor, message }); } catch (err) { return stop(err); }
  res.once('close', req.room.release);
  receive(req, res, stop);
};

/** For a request that only makes a file later: no new one while the disk is full. */
export const needsRoom = ({ floor, message } = {}) => (req, res, next) => {
  try { assertRoom(0, { floor, message }); } catch (err) { return err instanceof NoRoom ? refuse(res, err.status, err.code, err.message) : next(err); }
  next();
};
