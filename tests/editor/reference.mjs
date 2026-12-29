// The right answer for one pixel of an export, worked out from spec.js alone,
// step by step in the order its header lists. The test pictures are formulas too
// (chart), so nothing here goes through ffmpeg.

/** Test picture: red grows to the right, green downwards, blue counts frames. n < 0: a photo. */
export const chart = (u, v, n = -1) => [0.15 + 0.7 * u, 0.15 + 0.7 * v, n < 0 ? 0.5 : 0.2 + 0.6 * (((n * 7) % 30) / 29)];
