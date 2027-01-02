// Some things hold up everybody for a moment and can't be handed to a thread: to start a program costs the process about
// 2 ms for every 100 MB it has in memory, to open a connection almost 1 ms. One of them nobody notices. Of twenty at once the
// others notice the sum. So whoever may have several waits here, and one goes on in each turn of the event loop.

let last = Promise.resolve();

/** Resolves when it is this one's turn. What it does right after that is in a turn of its own. */
export function apart() {
  last = last.then(() => new Promise((go) => { setImmediate(go); }));
  return last;
}
