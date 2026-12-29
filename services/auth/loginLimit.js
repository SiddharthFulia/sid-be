// Wrong guesses of the vault password. One address gets ten in 15 minutes. If
// many addresses guess at once, every login waits a little longer, up to 5 s (the
// login form gives up after 8): the owner gets in later, but nobody else can lock
// him out.
//
// In memory: only the API process answers logins, and a restart clears it.

const MIN = 60_000;

export function createLoginLimit({ tries = 10, windowMs = 15 * MIN, quietUntil = 40, maxWaitMs = 5000, maxWaiting = 200, now = Date.now } = {}) {
  const wrong = new Map(); // address -> times of its wrong guesses
  let all = [];            // the same for all addresses together
  let waiting = 0;
  const recent = (times) => times.filter((t) => t > now() - windowMs);

  function sweep() {
    all = recent(all);
    for (const [address, times] of wrong) if (!recent(times).length) wrong.delete(address);
  }

  return {
    /**
     * Counts a guess before it is checked, so that many at the same moment can't
     * slip through. Returns the seconds to wait when the address has used up its tries.
     */
    take(address) {
      sweep();
      const mine = recent(wrong.get(address) || []);
      if (mine.length >= tries) return { ok: false, retrySec: Math.max(1, Math.ceil((mine[0] + windowMs - now()) / 1000)) };
      wrong.set(address, [...mine, now()]); all.push(now());
      return { ok: true };
    },
    /** The password was right: the address starts afresh. */
    clear(address) {
      const mine = wrong.get(address) || []; wrong.delete(address);
      for (const t of mine) { const i = all.indexOf(t); if (i >= 0) all.splice(i, 1); }
    },
    waitMs: () => Math.min(maxWaitMs, Math.max(0, all.length - quietUntil) * 50),
    async pause() {
      const ms = this.waitMs(); if (!ms) return true;
      if (waiting >= maxWaiting) return false;
      waiting += 1;
      try { await new Promise((done) => setTimeout(done, ms)); } finally { waiting -= 1; }
      return true;
    },
    wrongLately: () => { sweep(); return all.length; },
  };
}
