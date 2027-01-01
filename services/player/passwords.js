// Passwords and restore codes. A password is only kept as a scrypt hash, and the
// cost stands beside it, so that it can be raised one day without locking anybody
// out. A code has 99 random bits, so nobody can guess it and a fast hash is enough.
//
// Nothing in here may be logged.

import crypto from 'crypto';
import { promisify } from 'util';
import { roomsFigures } from '../rooms/handover.js';
import { bare } from '../rooms/shared/names.js';
import { busy, hungUp, invalid } from './errors.js';
import { customerOf, oneHash } from './limits.js';

const scrypt = promisify(crypto.scrypt);
const COST = { N: 2 ** 15, r: 8, p: 3 };
const BYTES = 32, SALT = 16;
const [LEAST, MOST] = [8, 128];

// ── What a password may be ──────────────────────────────────────

const WELL_KNOWN = new Set(`12345678 123456789 1234567890 0123456789 87654321 987654321 0987654321 123123123 12341234 1234qwer 1q2w3e4r 1q2w3e4r5t 1qaz2wsx
  1qazxsw2 qwertyui qwertyuiop qwerty12 qwerty123 qwerty1234 qwertz123 azerty123 azertyuiop asdfghjk asdfghjkl zxcvbnm1 zaq12wsx q1w2e3r4 abcdefgh abcd1234
  abc12345 a1b2c3d4 aa123456 password password1 password12 password123 passw0rd p@ssw0rd p@ssword pa55word mypassword passwort passwort1 password! changeme
  letmein1 letmein123 welcome1 welcome123 iloveyou iloveyou1 sunshine princess princess1 football football1 baseball basketball superman batman123 starwars
  pokemon1 minecraft dragon123 monkey123 master123 shadow123 michael1 jennifer computer internet trustno1 whatever admin123 administrator india123 krishna1 1111111a`.split(/\s+/));

/** Any characters; the same letters typed on another keyboard are the same password. */
const tidy = (password) => password.normalize('NFC');
const lengthOf = (password) => [...password].length;

export function checkPassword(password, { handle, name }, field = 'password') {
  if (typeof password !== 'string' || password.length > MOST * 4) throw invalid(field, `A password has ${LEAST} to ${MOST} characters.`);
  const text = tidy(password), n = lengthOf(text), small = text.toLowerCase();
  if (n < LEAST || n > MOST) throw invalid(field, `A password has ${LEAST} to ${MOST} characters.`);
  if (small === handle) throw invalid(field, 'Your ID can\'t be your password.');
  if (name !== undefined && bare(text) === bare(name)) throw invalid(field, 'Your name can\'t be your password.');
  if (WELL_KNOWN.has(small) || /^(.)\1+$/su.test(small)) throw invalid(field, 'Too many people use this password. Please take another one.');
}

// ── Hashing ─────────────────────────────────────────────────────

// Each hash keeps a processor busy for a good part of a second and takes 32 MB, so
// only two run at once. With a full line, and all the large files that may arrive at the
// same moment (services/limits/atOnce.js), the server took 720 MB; PM2 restarts it at 1 GB. While a match of a live game runs it is one: the server has two
// processors, and the matches, which come behind the API, need one of them on time. A
// room where people still wait for each other needs none.
// One address gets four places in the line, and the turns go round the addresses, so
// nobody waits longer because somebody else has asked four times. When all places are
// taken, an address with fewer of them gets one from the address with the most. So a few
// addresses can make it slower for the others, but they can't shut them out. Whoever
// finds no place, or loses it, is asked to try again. Who hangs up leaves the line.
// `who` is a visitor (limits.js).
const IN_LINE = 20, OF_ONE = 4;
const atOnce = () => (roomsFigures()?.playing > 0 ? 1 : 2);
let running = 0;
const line = new Map();      // address -> those from there who wait. The addresses stand in the order of their turns
const inLine = () => [...line.values()].reduce((sum, some) => sum + some.length, 0);
function leave(one) {
  const some = line.get(one.of) ?? [], at = some.indexOf(one);
  if (at < 0) return false;
  some.splice(at, 1);
  if (!some.length) line.delete(one.of);
  return true;
}
/** The first one of the address whose turn it is. After that it is the last in the round. */
function next() {
  const [of, some] = line.entries().next().value, one = some.shift();
  line.delete(of);
  if (some.length) line.set(of, some);
  return one;
}
/** Who has to go for somebody with `mine` others in a full line: the last one of the address with the most. Nobody, unless it is fairer afterwards. */
function tooMany(mine) {
  const most = [...line.values()].reduce((a, b) => (b.length >= a.length ? b : a));
  if (most.length <= mine + 1) throw busy();
  return most.at(-1);
}
const stand = (who, of, giveBack) => new Promise((go, no) => {
  const one = { of, go, no, giveBack };         // whoever ends lets the next one go
  if (line.has(of)) line.get(of).push(one); else line.set(of, [one]);
  who.onGone(() => { if (leave(one)) no(hungUp()); });
});
async function inTurn(work, who) {
  const of = customerOf(who), mine = line.get(of)?.length ?? 0, wait = line.size > 0 || running >= atOnce();
  if (wait && mine >= OF_ONE) throw busy();
  const last = wait && inLine() >= IN_LINE ? tooMany(mine) : null;
  const giveBack = oneHash(who);      // after that: to be told to come back costs nothing
  if (last) { leave(last); last.giveBack(); last.no(busy()); }
  if (wait) await stand(who, of, giveBack); else running += 1;
  try {
    const done = await work();
    // Nothing is changed for somebody who will never hear of it: no account whose
    // restore code nobody has seen, no code that is used up for nothing.
    if (who.isGone()) throw hungUp();
    return done;
  } finally {
    running -= 1;
    while (line.size && running < atOnce()) { running += 1; next().go(); }
  }
}

const write = ({ N, r, p }) => `scrypt:${N}:${r}:${p}`;
const read = (cost) => { const [, N, r, p] = cost.split(':').map(Number); return { N, r, p }; };
const hash = (password, salt, cost, who) => inTurn(() => scrypt(tidy(password), salt, BYTES, { ...cost, maxmem: 256 * cost.N * cost.r }), who);

/** What is kept of a new password. */
export async function hashPassword(password, who) {
  const passSalt = crypto.randomBytes(SALT);
  return { passHash: await hash(password, passSalt, COST, who), passSalt, passCost: write(COST) };
}

// Checked when there is nobody of that ID: it takes as long and is never right.
const NOBODY = { passHash: crypto.randomBytes(BYTES), passSalt: crypto.randomBytes(SALT), passCost: write(COST) };
export async function isPassword(password, account, who) {
  const { passHash, passSalt, passCost } = account ?? NOBODY;
  const text = typeof password === 'string' && password.length <= MOST * 4 ? password : '';
  const same = crypto.timingSafeEqual(await hash(text, passSalt, read(passCost), who), passHash);
  return same && account !== undefined;
}

// ── Restore codes ───────────────────────────────────────────────

const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';     // no 0 and O, no 1, I and L
const CODE = new RegExp(`^[${LETTERS}]{20}$`);
const hashOf = (code) => crypto.createHash('sha256').update(`player-code:${code}`).digest();

/** { code: 'ABCD-EFGH-…' for the player, codeHash for the table }. */
export function newCode() {
  const code = Array.from({ length: 20 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
  return { code: code.match(/.{4}/g).join('-'), codeHash: hashOf(code) };
}
export function isCode(code, account) {
  const plain = typeof code === 'string' && code.length <= 60 ? code.replace(/[\s-]/g, '').toUpperCase() : '';
  const same = crypto.timingSafeEqual(hashOf(plain), account?.codeHash ?? NOBODY.passHash);
  return same && account !== undefined && CODE.test(plain);
}

// ── The key in the cookie ───────────────────────────────────────

export const newToken = () => crypto.randomBytes(32).toString('base64url');
export const tokenHash = (token) => crypto.createHash('sha256').update(`player-session:${token}`).digest();
