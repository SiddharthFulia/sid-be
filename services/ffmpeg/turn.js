// Films that have to be computed anew, and videos that are cut, keep both cores busy for minutes. So two of them are made at a time, and a small
// one doesn't wait for a large one. Everything else of a film, its downloads and a join without computing, waits for nobody.
//
// Who is next: whoever has the fewest at work, then who waits longest. So nobody has both places while somebody else waits.
// Who waits here has its line in open_work (services/care/work/long.js), so after a restart it stands here again.

export const PLACES = Math.max(1, parseInt(process.env.FILMS_AT_ONCE ?? '', 10) || 2);

const line = [], atWork = new Map();             // { who, go } in the order they came, and who → how many
const has = (who) => atWork.get(who) ?? 0;
let many = 0;

function next() {
  while (many < PLACES && line.length) {
    const one = line.reduce((best, x) => (has(x.who) < has(best.who) ? x : best));
    line.splice(line.indexOf(one), 1);
    many += 1; atWork.set(one.who, has(one.who) + 1);
    one.go();
  }
}
/** Is there a place right now? */
export const isFree = () => many < PLACES;
/** Does `work` as soon as it is the turn of `who`, and gives the place back however it ends. */
export async function inTurn(who, work) {
  await new Promise((go) => { line.push({ who, go }); next(); });
  try { return await work(); } finally {
    many -= 1;
    if (has(who) > 1) atWork.set(who, has(who) - 1); else atWork.delete(who);
    next();
  }
}
