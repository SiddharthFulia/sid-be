// A computer player that thinks for `state.work` ms, or as long as it may, and says how long that was.
export default {
  id: 'test-think',
  bot(state, seat, level, ms) {
    const until = performance.now() + (state.work ?? ms);
    while (performance.now() < until);
    return { ms };
  },
};
