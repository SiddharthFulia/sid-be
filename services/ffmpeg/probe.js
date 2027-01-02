// What a video file contains: its size as shown on screen, and whether it has sound.
// Null when ffprobe can't tell.

import { spawn } from 'child_process';
import { apart } from '../../helpers/apart.js';

export async function probeClip(file) {
  await apart();                                         // a film is made of up to twenty clips
  return new Promise((resolve) => {
    const proc = spawn('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    proc.stdout.on('data', (c) => { out += c; });
    proc.on('error', () => resolve(null));
    proc.on('close', () => {
      try {
        const { streams } = JSON.parse(out);
        const video = streams.find((s) => s.codec_type === 'video');
        // Phones store upright video sideways with a rotation flag.
        const turn = Number(video?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? video?.tags?.rotate ?? 0);
        const sideways = Math.abs(turn) % 180 === 90;
        resolve({
          width: sideways ? video?.height : video?.width, height: sideways ? video?.width : video?.height,
          hasAudio: streams.some((s) => s.codec_type === 'audio'),
        });
      } catch { resolve(null); }
    });
  });
}
