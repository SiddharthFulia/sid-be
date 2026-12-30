// Chess in the rooms: the rules, every kind of draw, whose time runs out, the computer.
import '../ownFolder.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess } from 'chess.js';
import chess, { canMate, chessOf } from '../../services/rooms/shared/games/chess.js';
import { RUBBISH, computersPlay, playMany } from './tables-play.mjs';

const start = (first = 0) => chess.create({ options: {}, seed: 1, first });
const from = (fen, first = 0) => ({ ...start(first), base: fen, fen });
const all = (s, moves) => { for (const m of moves.split(' ')) assert.equal(chess.move(s, chess.turn(s), m), null, m); return s; };
const places = (s) => chess.over(s).places.map((p) => p.place);
const nameOf = (i) => 'abcdefgh'[i & 15] + (8 - (i >> 4));
const movesOf = (s) => (s.end ? [] : new Chess(s.fen)._moves().map((m) => nameOf(m.from) + nameOf(m.to) + (m.promotion ?? '')));

test('checkmate, castling, en passant, the choice of a promotion', () => {
  const fool = all(start(1), 'f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual([fool.sans, fool.end, fool.check, chess.turn(fool)], [['f3', 'e5', 'g4', 'Qh4#'], 'mate', true, -1]);
  assert.deepEqual(chess.over(fool), { places: [{ seat: 0, place: 1, score: 1 }, { seat: 1, place: 2, score: 0 }], note: 'Checkmate.' }, 'seat 1 began, so seat 0 had Black');

  const s = all(start(), 'e2e4 e7e6 e4e5 d7d5 e5d6 f8d6 g1f3 g8f6 f1e2 e8g8 e1g1');
  assert.deepEqual([s.sans[4], s.sans.slice(-2)], ['exd6', ['O-O', 'O-O']]);
  assert.equal(s.since.length, 5, 'only the moves after the last capture or pawn move are kept');

  const pawn = from('8/P6k/8/8/8/8/8/K7 w - - 0 1');
  assert.equal(chess.move(pawn, 0, 'a7a8'), 'That move is not possible.', 'without a piece');
  assert.equal(chess.move(pawn, 0, 'a1a2q'), 'That move is not possible.', 'a king becomes nothing');
  assert.equal(chess.move(pawn, 0, 'a7a8n'), null);
  assert.deepEqual([pawn.sans, pawn.end], [['a8=N'], 'material']);
});

test('refused moves', () => {
  const s = start(), before = JSON.stringify(s);
  for (const m of [...RUBBISH, 'e2e5', 'e7e5', 'e2e4k', 'E2E4', 'e2-e4', 'O-O', 'e1g1', 'a1a9', 'i1i2', ['e2e4'], 'e2e4 ']) {
    assert.equal(typeof chess.move(s, 0, m), 'string', String(m)?.slice(0, 20));
  }
  assert.equal(chess.move(s, 1, 'e7e5'), 'It is not your turn.');
  assert.equal(JSON.stringify(s), before);
  // The king may not stay in check, a pinned piece may not go.
  assert.equal(chess.move(from('4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1'), 0, 'e2c3'), 'That move is not possible.');
});

test('draws: stalemate, too few pieces, three times the same, fifty moves', () => {
  const stale = all(from('7k/5Q2/8/8/8/8/8/K7 w - - 0 1'), 'f7g6');
  assert.deepEqual([stale.end, places(stale)], ['stalemate', [1, 1]]);
  assert.equal(all(from('7k/8/8/8/8/8/1p6/K6B w - - 0 1'), 'a1b2').end, 'material');

  // Three times: the start counts, and a restart of the server in the middle forgets nothing.
  let s = all(start(), 'g1f3 g8f6 f3g1 f6g8 g1f3');
  s = JSON.parse(JSON.stringify(s));
  all(s, 'g8f6 f3g1');
  assert.equal(s.end, '');
  all(s, 'f6g8');
  assert.deepEqual([s.end, places(s)], ['repetition', [1, 1]]);
  // The same pieces on the same squares, but White may no longer castle: not the same position.
  const k = all(from('4k2r/8/8/8/8/8/8/4K2R w Kk - 0 1'), 'e1e2 e8e7 e2e1 e7e8 e1e2 e8e7 e2e1 e7e8');
  assert.equal(k.end, '');
  assert.equal(all(k, 'e1e2').end, '');
  assert.equal(all(k, 'e8e7').end, 'repetition');

  const quiet = from('4k3/8/8/8/8/8/8/R3K3 w - - 98 80');
  all(quiet, 'a1a2');
  assert.equal(quiet.end, '');
  assert.equal(all(quiet, 'e8d8').end, 'fifty');
  const late = all(from('4k3/8/4K3/8/8/8/8/7R w - - 99 90'), 'h1h8');
  assert.equal(late.end, 'mate', 'a mate with the hundredth move counts');
});

test('time runs out: who has too few pieces does not win', () => {
  const could = [
    ['4k3/8/8/8/8/8/8/4K3', false], ['4k3/8/8/8/8/8/8/4KQ2', true], ['4k3/8/8/8/8/8/4P3/4K3', true], ['4k3/8/8/8/8/8/8/4KR2', true],
    ['4k3/8/8/8/8/8/8/4KN2', false], ['4k3/8/8/8/8/8/8/4KNN1', true], ['4k3/8/8/8/8/8/8/4KNB1', true], ['4k3/4p3/8/8/8/8/8/4KN2', true], ['3qk3/8/8/8/8/8/8/4KN2', false],
    ['4k3/8/8/8/8/8/8/4KB2', false], ['4k3/4p3/8/8/8/8/8/4KB2', true], ['3rk3/8/8/8/8/8/8/4KB2', false], ['4kb2/8/8/8/8/8/8/4KB2', true], ['2b1k3/8/8/8/8/8/8/4KB2', false],
    ['4k3/8/8/8/8/8/8/2B1KB2', true], ['4k3/8/8/8/8/8/6B1/4KB2', false],
  ];
  for (const [placed, yes] of could) {
    assert.equal(canMate(`${placed} b - - 0 1`, 'w'), yes, placed);
    // The same with the colours changed and the board turned.
    const other = placed.split('/').reverse().join('/').replace(/[a-z]/gi, (c) => (c < 'a' ? c.toLowerCase() : c.toUpperCase()));
    assert.equal(canMate(`${other} w - - 0 1`, 'b'), yes, other);
    const s = from(`${placed} b - - 0 1`);
    assert.deepEqual(chess.flag(s, 1).places.map((p) => p.place), yes ? [1, 2] : [1, 1], `Black is out of time: ${placed}`);
  }
  assert.deepEqual(chess.flag(start(), 0).places.map((p) => [p.place, p.score]), [[2, 0], [1, 1]]);
});

// All 500 take a minute or two: LONG=1 node --test tests/rooms/tables-chess.test.mjs
test('whole games by chance', (t) => {
  let took = 0, moves = 0, most = 0, size = 0;
  const timed = { ...chess, move(s, seat, m) { const at = performance.now(), no = chess.move(s, seat, m), ms = performance.now() - at; took += ms; moves++; most = Math.max(most, ms); return no; } };
  const { ends, longest } = playMany(timed, movesOf, { many: process.env.LONG ? 500 : 40, most: 6000, check(s, n) {
    size = Math.max(size, JSON.stringify(s).length);
    if (n % 40 === 0) assert.equal(chessOf(s).fen(), s.fen);
  } });
  t.diagnostic(`the longest ${longest} moves, a state of ${size} characters at most; a move takes ${(took / moves).toFixed(2)} ms, ${most.toFixed(0)} at most: ${JSON.stringify(ends)}`);
});

test('the computer: in time, allowed, takes what is free, mates in one and with a queen', (t) => {
  const longest = computersPlay(chess, { games: 1, plies: 40 });
  assert.ok(longest < 700, `${longest} ms`);
  for (const level of [1, 2, 3]) {
    assert.equal(chess.bot(from('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1'), 0, level), 'a1a8', `mate in one, level ${level}`);
    assert.equal(chess.bot(from('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1'), 0, level), 'c3d5', `the queen for nothing, level ${level}`);
  }
  // Black must not stalemate or run out of moves with a queen more.
  const s = from('8/8/8/3k4/8/8/8/K6q b - - 0 1');
  for (let n = 0; n < 100 && !s.end; n++) { const seat = chess.turn(s); assert.equal(chess.move(s, seat, chess.bot(s, seat, seat ? 3 : 1)), null); }
  assert.equal(s.end, 'mate');
  t.diagnostic(`the longest thought took ${Math.round(longest)} ms, mate with the queen after ${s.sans.length} moves`);
});
