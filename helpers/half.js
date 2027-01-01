// The name of a file while it is being written. Until it is whole it must not lie under its own name, and what
// a killed process leaves behind has to be told from the files of visitors: those keep their endings and some their
// titles, so nothing can be read from an ending. No file of a visitor begins with a dot.

import { randomBytes } from 'node:crypto';
import path from 'node:path';

/** Beside the file, so that it only has to be renamed. `.mp4` stays, ffmpeg goes by it. */
export const halfOf = (file) => path.join(path.dirname(file), `.half-${randomBytes(8).toString('hex')}${path.extname(file) === '.mp4' ? '.mp4' : ''}`);
export const isHalf = (name) => /^\.half-[0-9a-f]{16}(\.mp4)?$/.test(name);
