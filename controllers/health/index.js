import { success } from '../../helpers/res_helper.js';
import { roomsFigures } from '../../services/rooms/handover.js';

export const getHealth = (req, res) => {
  success(res, { uptime: process.uptime(), timestamp: new Date().toISOString() }, 'OK');
};

export const getStats = (req, res) => {
  const mem = process.memoryUsage();
  // What the process of /play said last, null while it is not there. Everybody may read this, so it does
  // not say whether visitors can be told apart by their address; the owner's page does.
  const { addresses, ...rooms } = roomsFigures() || {};
  success(res, {
    uptime: Math.floor(process.uptime()),
    memory: {
      rss: `${(mem.rss / 1024 / 1024).toFixed(1)} MB`,
      heap: `${(mem.heapUsed / 1024 / 1024).toFixed(1)} MB`,
    },
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    rooms: roomsFigures() && rooms,
  });
};
