// Writes into two tables at once, as often as it can, like another process of the server.
import Database from 'better-sqlite3';

const db = new Database('data/sid.db'); db.pragma('journal_mode = WAL'); db.pragma('synchronous = NORMAL');
const [a, b] = ['a', 'b'].map((t) => db.prepare(`INSERT INTO ${t} (x) VALUES (?)`));
const both = db.transaction((x) => { a.run(x); b.run(x); });
let written = 0;
const say = setInterval(() => process.send({ written }), 20);
const go = setInterval(() => { both.immediate(`${process.pid} ${written}`); written += 1; }, 1);
process.on('message', () => { clearInterval(go); clearInterval(say); db.close(); process.send({ written }, () => process.exit(0)); });
