// How exports are encoded: one place for quality, bitrate caps and codecs.

const BT709 = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
// The coder has to be named: ffmpeg 4.4 takes the fast one by itself, and that
// one makes loud pure tones up to 2.5 dB quieter and rougher.
const AAC = ['-c:a', 'aac', '-aac_coder', 'twoloop'];
const CRF = { mp4: { small: 28, good: 23, best: 19 }, webm: { small: 40, good: 34, best: 28 } };
const SPEED = { small: 'veryfast', good: 'veryfast', best: 'faster' };

/** The most bits per second an export may use. Real files are usually far smaller. */
export function bitrateOf(format, quality, { width, height } = {}, fps = 30) {
  if (format === 'mp3') return { small: 128_000, good: 192_000, best: 320_000 }[quality];
  if (format === 'gif') return 24_000_000;
  const full = { small: 4_000_000, good: 10_000_000, best: 18_000_000 }[quality];      // for 1080p30
  return Math.round(full * ((width * height) / (1920 * 1080)) ** 0.75 * (fps > 30 ? 1.5 : 1)) + 192_000;
}

/** Output options for a piece of the picture. All pieces use the same, so they join without re-encoding. */
export function videoArgs(format, quality, size, fps, threads) {
  const max = bitrateOf(format, quality, size, fps) - 192_000;
  if (format === 'webm') {
    return ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', quality === 'best' ? '5' : '7', '-row-mt', '1', '-tile-columns', '1', '-crf', String(CRF.webm[quality]), '-b:v', String(max), '-g', String(fps * 2), '-threads', String(threads), '-pix_fmt', 'yuv420p', ...BT709];
  }
  // A GIF is made from a clean H.264 in between.
  const crf = format === 'gif' ? 14 : CRF.mp4[quality];
  return ['-c:v', 'libx264', '-preset', SPEED[quality], '-crf', String(crf), '-maxrate', String(max), '-bufsize', String(max * 2), '-profile:v', 'high', '-g', String(fps * 2), '-threads', String(threads), '-pix_fmt', 'yuv420p', ...BT709];
}
export const pieceExt = (format) => (format === 'webm' ? 'webm' : 'mp4');
export function audioArgs(format, quality) {
  if (format === 'webm') return ['-c:a', 'libopus', '-b:a', quality === 'small' ? '96k' : '160k'];
  if (format === 'mp3') return ['-c:a', 'libmp3lame', '-b:a', `${bitrateOf('mp3', quality) / 1000}k`];
  return [...AAC, '-b:a', quality === 'small' ? '128k' : '192k'];
}
export { BT709, AAC };
