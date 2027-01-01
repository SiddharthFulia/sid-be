// What arrives little by little, in pieces of 1 MB, each in a buffer of its own: so a thread can take them over without a
// copy. To put 40 MB together in one go is a long moment in which nobody else is answered; the thread can do that.
const PIECE = 1024 * 1024;

export class Pieces {
  /** `first`: the size of the first one, when it is known how much comes. */
  constructor(first = PIECE) { Object.assign(this, { next: first, piece: null, at: 0, done: [], size: 0 }); }

  add(chunk) {
    this.size += chunk.length;
    for (let i = 0; i < chunk.length;) {
      if (!this.piece) { this.piece = new Uint8Array(this.next); this.at = 0; }
      const n = Math.min(chunk.length - i, this.piece.length - this.at);
      this.piece.set(chunk.subarray(i, i + n), this.at);
      this.at += n; i += n;
      if (this.at === this.piece.length) { this.done.push(this.piece); this.piece = null; this.next = PIECE; }
    }
  }
  /** All of it: the list, and what run() of helpers/side.js gets as `give`. */
  end() {
    if (this.piece) { this.done.push(this.piece.subarray(0, this.at)); this.piece = null; }
    return { pieces: this.done, give: this.done.map((p) => p.buffer) };
  }
}

/** For multer: the file stays in memory, in pieces (`req.file.pieces`), and not in one. */
export const inPieces = {
  _handleFile(_req, file, done) {
    const all = new Pieces();
    file.stream.on('data', (chunk) => all.add(chunk));
    file.stream.once('error', done);
    file.stream.once('end', () => done(null, { ...all.end(), size: all.size }));
  },
  _removeFile(_req, file, done) { file.pieces = []; file.give = []; done(null); },
};
