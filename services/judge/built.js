// What the compiler made for a Run starts again for the Submit of the same program, so nobody waits for it twice. Only in
// the memory of the judge, only for the visitor it was made for, and for a while. What is kept is made before any program
// of a visitor runs in that room, and the room takes it only together with the text, the version and the setup it was made
// with (room/README.md).

import { KEEP } from './config.js';

export class Built {
  #kept = new Map();                                   // name → { bytes, id, at }
  #size = 0;
  #alive; #most; #ms;
  /** alive(id): is the run that made it still there? It goes with its visitor. */
  constructor({ alive, most = KEEP.builtBytes, ms = KEEP.builtMs }) { this.#alive = alive; this.#most = most; this.#ms = ms; }

  #drop(key) { const at = this.#kept.get(key); if (at) { this.#kept.delete(key); this.#size -= at.bytes.length; } }
  #good({ id, at }, now) { return now - at < this.#ms && this.#alive(id); }
  /** What is too old, or of somebody who has deleted what they had here. only: what this run made. */
  tidy(only = null, now = Date.now()) { for (const [key, at] of this.#kept) if ((!only || at.id === only) && !this.#good(at, now)) this.#drop(key); }
  get size() { return this.#size; }

  /** The same for one press: get, keep and drop by the files of its program. null when nothing can be kept for it. */
  of({ id, owner, lang, version }, builtKey) {
    if (!owner || !builtKey) return null;
    const nameOf = (files) => builtKey({ lang, version, files, who: owner });
    return {
      get: (files, now = Date.now()) => {
        const key = nameOf(files), at = key && this.#kept.get(key);
        if (!at) return null;
        if (this.#good(at, now)) return at.bytes;
        this.#drop(key);
        return null;
      },
      keep: (files, bytes, now = Date.now()) => {
        const key = nameOf(files);
        if (!key || !bytes || bytes.length > this.#most) return;
        this.#drop(key);
        this.#kept.set(key, { bytes, id, at: now });
        this.#size += bytes.length;
        for (const oldest of this.#kept.keys()) { if (this.#size <= this.#most) break; this.#drop(oldest); }
      },
      drop: (files) => this.#drop(nameOf(files)),
    };
  }
}
