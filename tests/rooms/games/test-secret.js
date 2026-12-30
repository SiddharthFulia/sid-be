// A live game in which every seat sees its own number only.
import base from './test-live.js';

export default {
  ...base,
  id: 'test-secret',
  write(s, w, seat) { w.u16(s.n & 0xffff).u8(seat < 0 ? 0 : 100 + seat).u8(seat < 0 ? 0 : s.points[seat]); },
  read: (r) => ({ n: r.u16(), mine: r.u8(), points: r.u8() }),
};
