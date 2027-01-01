// A hundred people may press at the same moment. Between two presses everybody else who wants something of this server has
// their turn, and whoever only wants to read here doesn't stand behind the presses.

const reads = [], presses = [];
let going = false;
function next() {
  const what = reads.shift() ?? presses.shift();
  going = Boolean(what);
  if (!what) return;
  setImmediate(next);
  what();
}
export function inTurn(what, { press = false } = {}) {
  (press ? presses : reads).push(what);
  if (!going) { going = true; setImmediate(next); }
}
